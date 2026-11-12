import { describe, expect, it } from 'vitest';
import { dedupeRemote, mergeRecords } from './merge';
import type { Syncable } from './types';

interface Item extends Syncable {
  v: string;
}
const item = (id: string, updatedAt: string, v = id, deleted = false): Item => ({
  id,
  updatedAt,
  deleted,
  v,
});
const T1 = '2026-11-10T10:00:00.000Z';
const T2 = '2026-11-11T10:00:00.000Z';
const T3 = '2026-11-12T10:00:00.000Z';

describe('mergeRecords', () => {
  it('descarga lo que solo está en la hoja', () => {
    const r = mergeRecords([], new Map([['a', item('a', T1)]]), new Set());
    expect(r.put.map((x) => x.id)).toEqual(['a']);
  });

  it('gana la versión más reciente de la hoja aunque haya un cambio local pendiente más antiguo', () => {
    const r = mergeRecords(
      [item('a', T1, 'local')],
      new Map([['a', item('a', T2, 'remoto')]]),
      new Set(['a']),
    );
    expect(r.put).toEqual([item('a', T2, 'remoto')]);
    expect(r.clearPending).toEqual(['a']);
  });

  it('mantiene el cambio local más reciente y no descarga la versión antigua', () => {
    const r = mergeRecords(
      [item('a', T3, 'local')],
      new Map([['a', item('a', T2, 'remoto')]]),
      new Set(['a']),
    );
    expect(r.put).toEqual([]);
    expect(r.clearPending).toEqual([]);
  });

  it('vuelve a encolar un cambio local más reciente que se había perdido de la cola', () => {
    const r = mergeRecords([item('a', T3)], new Map([['a', item('a', T2)]]), new Set());
    expect(r.enqueue).toEqual(['a']);
  });

  it('un borrado más reciente en otro dispositivo gana a una edición antigua', () => {
    const r = mergeRecords(
      [item('a', T1, 'editado')],
      new Map([['a', item('a', T2, 'editado', true)]]),
      new Set(['a']),
    );
    expect(r.put[0]?.deleted).toBe(true);
  });

  it('una edición más reciente gana a un borrado antiguo', () => {
    const r = mergeRecords(
      [item('a', T3, 'nuevo')],
      new Map([['a', item('a', T2, 'viejo', true)]]),
      new Set(['a']),
    );
    expect(r.put).toEqual([]);
  });

  it('con la misma versión en los dos lados limpia la cola', () => {
    const r = mergeRecords([item('a', T2)], new Map([['a', item('a', T2)]]), new Set(['a']));
    expect(r).toMatchObject({ put: [], clearPending: ['a'], remove: [] });
  });

  it('mantiene lo local pendiente que aún no está en la hoja', () => {
    const r = mergeRecords([item('a', T1)], new Map(), new Set(['a']));
    expect(r.remove).toEqual([]);
  });

  it('elimina en local lo sincronizado cuya fila se borró de la hoja a mano', () => {
    const r = mergeRecords([item('a', T1)], new Map(), new Set());
    expect(r.remove).toEqual(['a']);
  });
});

describe('dedupeRemote', () => {
  it('se queda con la fila más reciente y marca las demás para vaciar', () => {
    const { winners, duplicateRows } = dedupeRemote([
      { row: 2, record: item('a', T1) },
      { row: 3, record: item('b', T1) },
      { row: 4, record: item('a', T2) },
      { row: 5, record: item('a', T2) },
    ]);
    expect(winners.get('a')?.row).toBe(4);
    expect(duplicateRows.sort()).toEqual([2, 5]);
  });
});
