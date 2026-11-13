import type { Table } from 'dexie';
import { dedupeRemote, mergeRecords, type RemoteRow } from '../domain/merge';
import type { Syncable } from '../domain/types';
import type { FinanzasDB } from '../data/db';
import { generateRecurringExpenses } from '../data/repo';
import { ApiError, AuthError, NetworkError, type SheetsClient } from './client';
import { AuthRequiredError } from './auth';
import { type Cell, SCHEMAS, SCHEMA_VERSION, type TableName, TABLES } from './sheetSchema';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'needsAuth' | 'error';

export interface SyncState {
  status: SyncStatus;
  pending: number;
  lastSyncAt: string | null;
  error: string | null;
}

const META = {
  spreadsheetId: 'spreadsheetId',
  accountId: 'accountId',
  accountEmail: 'accountEmail',
} as const;

/** Qué hay que escribir en la hoja para subir los cambios pendientes de una tabla. Función pura. */
export function planPush(
  table: TableName,
  records: Syncable[],
  rowIndex: ReadonlyMap<string, number>,
): { updates: { table: TableName; row: number; values: Cell[] }[]; appends: Syncable[] } {
  const schema = SCHEMAS[table];
  const updates: { table: TableName; row: number; values: Cell[] }[] = [];
  const appends: Syncable[] = [];
  for (const r of records) {
    const row = rowIndex.get(r.id);
    if (row !== undefined) updates.push({ table, row, values: schema.toRow(r) });
    else appends.push(r);
  }
  return { updates, appends };
}

/** Aunque la hoja no haya cambiado, se descarga entera al menos cada 15 minutos por seguridad. */
export const FULL_PULL_INTERVAL_MS = 15 * 60 * 1000;

export interface SyncEngineOptions {
  isOnline?: () => boolean;
  now?: () => number;
  today?: () => string;
  onAuthError?: () => void;
  onAccount?: (email: string) => void;
}

/**
 * Sincroniza IndexedDB con la Google Sheet del usuario:
 *   1. Localiza (o crea) la hoja y comprueba sus pestañas.
 *   2. Descarga todas las tablas, quita duplicados y fusiona por id ("gana el último cambio").
 *   3. Genera los cobros recurrentes que falten.
 *   4. Sube la cola de pendientes: filas nuevas con append, cambios sobre su fila exacta.
 * Nunca reescribe la hoja entera. Es seguro reintentar en cualquier punto: los ids son estables.
 */
export class SyncEngine {
  private state: SyncState = { status: 'idle', pending: 0, lastSyncAt: null, error: null };
  private listeners = new Set<() => void>();
  private running: Promise<void> | null = null;
  private again = false;
  private prepared = false;
  /** Versión de la hoja justo antes de la última descarga completa sin subidas posteriores. */
  private cleanRevision: string | null = null;
  private lastFullPullAt = 0;

  constructor(
    private readonly db: FinanzasDB,
    private readonly client: SheetsClient,
    private readonly options: SyncEngineOptions = {},
  ) {}

  // ---- Estado observable (para useSyncExternalStore) ----

  getState = (): SyncState => this.state;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  private setState(patch: Partial<SyncState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  async refreshPending(): Promise<void> {
    const pending = await this.db.outbox.count();
    if (pending !== this.state.pending) this.setState({ pending });
  }

  async spreadsheetId(): Promise<string | null> {
    return ((await this.db.meta.get(META.spreadsheetId))?.value as string | undefined) ?? null;
  }

  // ---- Ciclo de sincronización ----

  /** Lanza una sincronización; si ya hay una en curso, se repite al terminar. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      try {
        do {
          this.again = false;
          await this.runOnce();
        } while (this.again);
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }

  private async runOnce(): Promise<void> {
    await this.refreshPending();
    if (this.options.isOnline && !this.options.isOnline()) {
      this.setState({ status: 'offline' });
      return;
    }
    this.setState({ status: 'syncing', error: null });
    try {
      const id = await this.ensureSpreadsheet();
      if (!(await this.canSkip(id))) {
        // La versión se lee ANTES de descargar: si alguien escribe durante la descarga, la
        // versión cambia y la próxima vez se vuelve a descargar.
        const revision = await this.client.revision(id);
        const rowIndex = await this.pull(id);
        await generateRecurringExpenses(this.db, this.options.today?.());
        const pushed = await this.push(id, rowIndex);
        this.lastFullPullAt = this.now();
        // Si hemos subido algo, la versión ya no es la leída: la próxima vez se descarga.
        this.cleanRevision = pushed ? null : revision;
      }
      await this.refreshPending();
      this.setState({ status: 'synced', lastSyncAt: new Date().toISOString() });
    } catch (err) {
      await this.refreshPending();
      if (err instanceof NetworkError) this.setState({ status: 'offline' });
      else if (err instanceof AuthError || err instanceof AuthRequiredError) {
        this.options.onAuthError?.();
        this.setState({ status: 'needsAuth' });
      } else {
        console.error('[sync]', err);
        this.setState({ status: 'error', error: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  /**
   * Evita descargar todas las pestañas si no hay nada que subir y la hoja no ha cambiado desde la
   * última descarga: basta una petición de unos bytes a Drive en vez de leer todo el historial.
   */
  private async canSkip(id: string): Promise<boolean> {
    if (this.cleanRevision === null) return false;
    if (this.now() - this.lastFullPullAt > FULL_PULL_INTERVAL_MS) return false;
    if ((await this.db.outbox.count()) > 0) return false;
    return (await this.client.revision(id)) === this.cleanRevision;
  }

  /** Comprueba la cuenta, localiza o crea la hoja y la deja lista. Devuelve su id. */
  private async ensureSpreadsheet(): Promise<string> {
    if (!this.prepared) {
      const account = await this.client.account();
      const previous = (await this.db.meta.get(META.accountId))?.value;
      if (previous && previous !== account.id) {
        // Otra cuenta de Google en este dispositivo: sus datos no deben mezclarse con los nuevos.
        await this.resetLocalData();
      }
      await this.db.meta.bulkPut([
        { key: META.accountId, value: account.id },
        { key: META.accountEmail, value: account.email },
      ]);
      this.options.onAccount?.(account.email);
    }

    let id = await this.spreadsheetId();
    if (!id) id = await this.locateOrCreate();

    if (!this.prepared) {
      let version: number;
      try {
        version = await this.client.prepare(id);
      } catch (err) {
        if (!(err instanceof ApiError && (err.status === 404 || err.status === 403))) throw err;
        // La hoja ya no existe (se borró en Drive): buscamos otra o la recreamos con los datos locales.
        await this.db.meta.delete(META.spreadsheetId);
        id = await this.locateOrCreate();
        version = await this.client.prepare(id);
      }
      if (version > SCHEMA_VERSION) {
        throw new Error('La hoja usa una versión más nueva de la app. Recarga para actualizar.');
      }
      this.prepared = true;
    }
    return id;
  }

  private async locateOrCreate(): Promise<string> {
    let id = await this.client.findSpreadsheet();
    if (!id) {
      id = await this.client.createSpreadsheet();
      // Hoja nueva y vacía: todo lo que haya en local debe subir.
      await this.enqueueEverything();
    }
    await this.db.meta.put({ key: META.spreadsheetId, value: id });
    return id;
  }

  private async enqueueEverything(): Promise<void> {
    await this.db.transaction(
      'rw',
      [...TABLES.map((t) => this.db.table(t)), this.db.outbox],
      async () => {
        for (const table of TABLES) {
          const keys = (await this.db.table(table).toCollection().primaryKeys()) as string[];
          await this.db.outbox.bulkPut(keys.map((key) => ({ id: `${table}|${key}`, table, key })));
        }
      },
    );
  }

  private async resetLocalData(): Promise<void> {
    await this.db.transaction(
      'rw',
      [...TABLES.map((t) => this.db.table(t)), this.db.outbox, this.db.meta],
      async () => {
        for (const t of TABLES) await this.db.table(t).clear();
        await this.db.outbox.clear();
        await this.db.meta.clear();
      },
    );
  }

  /** Descarga y fusiona. Devuelve, por tabla, el número de fila de cada id en la hoja. */
  private async pull(id: string): Promise<Map<TableName, Map<string, number>>> {
    const raw = await this.client.readTables(id, TABLES);
    const index = new Map<TableName, Map<string, number>>();
    const toClear: { table: TableName; row: number }[] = [];

    for (const table of TABLES) {
      const schema = SCHEMAS[table];
      const rows: RemoteRow<Syncable>[] = [];
      (raw[table] ?? []).forEach((cells, i) => {
        const record = schema.fromRow(cells) as Syncable | null;
        if (record) rows.push({ row: i + 2, record });
      });
      const { winners, duplicateRows } = dedupeRemote(rows);
      toClear.push(...duplicateRows.map((row) => ({ table, row })));
      index.set(table, new Map([...winners].map(([key, r]) => [key, r.row])));
      const remote = new Map([...winners].map(([key, r]) => [key, r.record]));

      const tbl = this.db.table(table) as Table<Syncable, string>;
      await this.db.transaction('rw', [tbl, this.db.outbox], async () => {
        const local = await tbl.toArray();
        const pendingKeys = (await this.db.outbox.where('table').equals(table).toArray()).map(
          (o) => o.key,
        );
        const result = mergeRecords(local, remote, new Set(pendingKeys));
        if (result.put.length) await tbl.bulkPut(result.put);
        if (result.remove.length) await tbl.bulkDelete(result.remove);
        if (result.clearPending.length)
          await this.db.outbox.bulkDelete(result.clearPending.map((k) => `${table}|${k}`));
        if (result.enqueue.length)
          await this.db.outbox.bulkPut(
            result.enqueue.map((key) => ({ id: `${table}|${key}`, table, key })),
          );
      });
    }

    await this.client.clearRows(id, toClear);
    return index;
  }

  /** Sube la cola de pendientes. Devuelve si se escribió algo en la hoja. */
  private async push(id: string, index: Map<TableName, Map<string, number>>): Promise<boolean> {
    const entries = await this.db.outbox.toArray();
    if (entries.length === 0) return false;

    const sent: { table: TableName; record: Syncable }[] = [];
    const allUpdates: { table: TableName; row: number; values: Cell[] }[] = [];

    for (const table of TABLES) {
      const keys = entries.filter((e) => e.table === table).map((e) => e.key);
      if (keys.length === 0) continue;
      const records = (await this.db.table(table).bulkGet(keys)).filter((r): r is Syncable => !!r);
      // Entradas huérfanas (la fila ya no existe en local): se descartan.
      const missing = keys.filter((k) => !records.some((r) => r.id === k));
      if (missing.length) await this.db.outbox.bulkDelete(missing.map((k) => `${table}|${k}`));

      const rowIndex = index.get(table) ?? new Map<string, number>();
      const { updates, appends } = planPush(table, records, rowIndex);
      allUpdates.push(...updates);
      if (appends.length > 0) {
        const first = await this.client.appendRows(
          id,
          table,
          appends.map((r) => SCHEMAS[table].toRow(r)),
        );
        appends.forEach((r, i) => rowIndex.set(r.id, first + i));
      }
      sent.push(...records.map((record) => ({ table, record })));
    }

    await this.client.updateRows(id, allUpdates);

    // Solo se limpia de la cola lo que no ha vuelto a cambiar mientras subíamos.
    await this.db.transaction(
      'rw',
      [...TABLES.map((t) => this.db.table(t)), this.db.outbox],
      async () => {
        for (const { table, record } of sent) {
          const current = (await this.db.table(table).get(record.id)) as Syncable | undefined;
          if (!current || current.updatedAt === record.updatedAt)
            await this.db.outbox.delete(`${table}|${record.id}`);
        }
      },
    );
    return true;
  }

  /** Para el botón "Volver a conectar": tras obtener un token nuevo, reintentar. */
  reset(): void {
    this.prepared = false;
    this.cleanRevision = null;
  }
}
