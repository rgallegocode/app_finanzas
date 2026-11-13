import { ApiError, NetworkError, type SheetsClient } from './client';
import { type Cell, SCHEMA_VERSION, type TableName, TABLES } from './sheetSchema';

/** Hoja de Google simulada en memoria, compartida por varios "dispositivos" en los tests. */
export class FakeSpreadsheetStore {
  spreadsheets = new Map<string, Record<TableName, Cell[][]>>();
  /** Fallos programados: el siguiente append escribe pero la respuesta se pierde. */
  loseNextAppendResponse = false;
  /** Versión de cada hoja: sube con cada escritura, como `version` en Drive. */
  versions = new Map<string, number>();
  calls: string[] = [];

  rows(table: TableName, id = this.onlyId()): Cell[][] {
    return this.spreadsheets.get(id)![table];
  }

  onlyId(): string {
    const [id] = [...this.spreadsheets.keys()];
    if (!id) throw new Error('no hay hoja');
    return id;
  }

  client(
    account = { id: 'cuenta-1', email: 'ana@example.com' },
    opts: { offline?: () => boolean } = {},
  ): SheetsClient {
    const check = (name: string) => {
      if (opts.offline?.()) throw new NetworkError();
      this.calls.push(name);
    };
    const sheet = (id: string) => {
      const s = this.spreadsheets.get(id);
      if (!s) throw new ApiError(404, 'not found');
      return s;
    };
    const bump = (id: string) => this.versions.set(id, (this.versions.get(id) ?? 0) + 1);
    return {
      account: async () => {
        check('account');
        return account;
      },
      findSpreadsheet: async () => {
        check('find');
        return [...this.spreadsheets.keys()].find((k) => k.startsWith(account.id)) ?? null;
      },
      createSpreadsheet: async () => {
        check('create');
        const id = `${account.id}-sheet-${this.spreadsheets.size + 1}`;
        this.spreadsheets.set(
          id,
          Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Record<TableName, Cell[][]>,
        );
        return id;
      },
      revision: async (id) => {
        check('revision');
        sheet(id);
        return String(this.versions.get(id) ?? 0);
      },
      prepare: async (id) => {
        check('prepare');
        sheet(id);
        return SCHEMA_VERSION;
      },
      readTables: async (id, tables) => {
        check('read');
        const s = sheet(id);
        return Object.fromEntries(tables.map((t) => [t, structuredClone(s[t])])) as Record<
          TableName,
          Cell[][]
        >;
      },
      appendRows: async (id, table, rows) => {
        check('append');
        const s = sheet(id);
        // Como Sheets: se escribe tras la última fila con datos.
        let last = s[table].length;
        while (last > 0 && s[table][last - 1]!.length === 0) last--;
        s[table].splice(last, s[table].length - last, ...structuredClone(rows));
        bump(id);
        if (this.loseNextAppendResponse) {
          this.loseNextAppendResponse = false;
          throw new NetworkError();
        }
        return last + 2;
      },
      updateRows: async (id, updates) => {
        check('update');
        const s = sheet(id);
        for (const u of updates) s[u.table][u.row - 2] = structuredClone(u.values);
        if (updates.length) bump(id);
      },
      clearRows: async (id, rows) => {
        if (rows.length === 0) return;
        check('clear');
        const s = sheet(id);
        for (const r of rows) s[r.table][r.row - 2] = [];
        bump(id);
      },
    };
  }
}
