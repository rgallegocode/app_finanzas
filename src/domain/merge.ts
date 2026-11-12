import type { Syncable } from './types';

/** Una fila leída de la hoja junto con su número de fila (1 = cabecera). */
export interface RemoteRow<T> {
  row: number;
  record: T;
}

/**
 * Si dos dispositivos añaden a la vez la misma fila (p. ej. el mismo cobro recurrente con id
 * determinista), la hoja puede tener ids repetidos. Nos quedamos con la versión más reciente
 * (a igualdad, la de la primera fila) y devolvemos las filas sobrantes para vaciarlas.
 */
export function dedupeRemote<T extends Syncable>(
  rows: RemoteRow<T>[],
): { winners: Map<string, RemoteRow<T>>; duplicateRows: number[] } {
  const winners = new Map<string, RemoteRow<T>>();
  const duplicateRows: number[] = [];
  for (const r of rows) {
    const current = winners.get(r.record.id);
    if (!current) winners.set(r.record.id, r);
    else if (r.record.updatedAt > current.record.updatedAt) {
      duplicateRows.push(current.row);
      winners.set(r.record.id, r);
    } else duplicateRows.push(r.row);
  }
  return { winners, duplicateRows };
}

export interface MergeResult<T> {
  /** Registros a guardar en local (vienen de la hoja y son más recientes o nuevos). */
  put: T[];
  /** Ids a eliminar de local: estaban sincronizados y alguien borró su fila de la hoja a mano. */
  remove: string[];
  /** Ids cuyo cambio pendiente ya no hace falta subir (la hoja ya lo tiene o tiene algo más nuevo). */
  clearPending: string[];
  /** Ids que hay que subir aunque no estuvieran en la cola (local más reciente que la hoja). */
  enqueue: string[];
}

/**
 * Fusión por id con la regla "gana el último cambio" (updatedAt). Función pura.
 *
 * - Solo en la hoja           -> se descarga.
 * - Solo en local, pendiente  -> se mantiene (se subirá).
 * - Solo en local, sin pendiente -> la fila se borró de la hoja a mano: se elimina en local.
 * - En los dos: gana el updatedAt mayor. A igualdad, se consideran el mismo cambio.
 */
export function mergeRecords<T extends Syncable>(
  local: T[],
  remote: Map<string, T>,
  pending: Set<string>,
): MergeResult<T> {
  const result: MergeResult<T> = { put: [], remove: [], clearPending: [], enqueue: [] };
  const localById = new Map(local.map((r) => [r.id, r]));

  for (const [id, r] of remote) {
    const l = localById.get(id);
    if (!l) {
      result.put.push(r);
      if (pending.has(id)) result.clearPending.push(id);
    } else if (r.updatedAt > l.updatedAt) {
      result.put.push(r);
      if (pending.has(id)) result.clearPending.push(id);
    } else if (r.updatedAt < l.updatedAt) {
      if (!pending.has(id)) result.enqueue.push(id);
    } else if (pending.has(id)) {
      // Misma versión en ambos lados: ya se subió, solo faltaba limpiar la cola.
      result.clearPending.push(id);
    }
  }

  for (const l of local) {
    if (remote.has(l.id)) continue;
    if (!pending.has(l.id)) result.remove.push(l.id);
  }
  return result;
}
