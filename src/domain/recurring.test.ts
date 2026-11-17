import { describe, expect, it } from 'vitest';
import { mergeRecords } from './merge';
import { generateDueExpenses, generateDueIncomes, periodStart } from './recurring';
import type { Expense, Recurring } from './types';

const alquiler: Recurring = {
  kind: 'expense',
  id: 'alquiler',
  name: 'Alquiler',
  amount: 75000,
  categoryId: 'vivienda',
  frequency: 'monthly',
  chargeDay: 1,
  interval: 1,
  endDate: '',
  startDate: '2026-01-01',
  generateFrom: '2026-09-01',
  active: true,
  updatedAt: '2026-09-05T10:00:00.000Z',
  deleted: false,
};

const ids = (xs: Expense[]) => xs.map((x) => x.id);

describe('generateDueExpenses', () => {
  it('genera todos los meses que no se abrió la app, hasta hoy incluido', () => {
    const out = generateDueExpenses([alquiler], new Set(), '2026-11-12');
    expect(ids(out)).toEqual(['alquiler-2026-09', 'alquiler-2026-10', 'alquiler-2026-11']);
    expect(out[2]).toMatchObject({
      date: '2026-11-01',
      amount: 75000,
      recurringId: 'alquiler',
      note: 'Alquiler',
    });
  });

  it('se detiene en la fecha de fin y respeta el intervalo', () => {
    expect(
      ids(generateDueExpenses([{ ...alquiler, endDate: '2026-10-15' }], new Set(), '2026-11-12')),
    ).toEqual(['alquiler-2026-09', 'alquiler-2026-10']);
    expect(
      ids(
        generateDueExpenses(
          [{ ...alquiler, interval: 2, generateFrom: '2026-01-01' }],
          new Set(),
          '2026-06-12',
        ),
      ),
    ).toEqual(['alquiler-2026-01', 'alquiler-2026-03', 'alquiler-2026-05']);
  });

  it('no genera cobros futuros', () => {
    const out = generateDueExpenses([{ ...alquiler, chargeDay: 20 }], new Set(), '2026-11-12');
    expect(ids(out)).toEqual(['alquiler-2026-09', 'alquiler-2026-10']);
  });

  it('no duplica lo que ya existe, ni lo que el usuario borró (lápidas)', () => {
    const out = generateDueExpenses(
      [alquiler],
      new Set(['alquiler-2026-09', 'alquiler-2026-10']),
      '2026-11-12',
    );
    expect(ids(out)).toEqual(['alquiler-2026-11']);
  });

  it('ignora los pausados y los eliminados', () => {
    expect(generateDueExpenses([{ ...alquiler, active: false }], new Set(), '2026-11-12')).toEqual(
      [],
    );
    expect(generateDueExpenses([{ ...alquiler, deleted: true }], new Set(), '2026-11-12')).toEqual(
      [],
    );
  });

  it('respeta la fecha de inicio si es posterior', () => {
    const out = generateDueExpenses(
      [{ ...alquiler, startDate: '2026-11-05' }],
      new Set(),
      '2026-12-10',
    );
    expect(ids(out)).toEqual(['alquiler-2026-12']);
  });

  it('anuales y semanales', () => {
    const anual: Recurring = {
      ...alquiler,
      id: 'prime',
      frequency: 'yearly',
      chargeDay: 15,
      interval: 1,
      endDate: '',
      startDate: '2024-03-15',
      generateFrom: '2024-03-01',
    };
    expect(ids(generateDueExpenses([anual], new Set(), '2026-11-12'))).toEqual([
      'prime-2024',
      'prime-2025',
      'prime-2026',
    ]);
    const semanal: Recurring = {
      ...alquiler,
      id: 'gym',
      frequency: 'weekly',
      chargeDay: 1,
      interval: 1,
      endDate: '',
      generateFrom: '2026-11-02',
    };
    expect(ids(generateDueExpenses([semanal], new Set(), '2026-11-12'))).toEqual([
      'gym-2026-W45',
      'gym-2026-W46',
    ]);
  });

  describe('varios dispositivos', () => {
    it('dos dispositivos generan exactamente las mismas filas', () => {
      const a = generateDueExpenses([alquiler], new Set(), '2026-11-12');
      const b = generateDueExpenses([alquiler], new Set(), '2026-11-12');
      expect(b).toEqual(a);
    });

    it('al fusionar, la fila generada en otro dispositivo no crea duplicados', () => {
      const local = generateDueExpenses([alquiler], new Set(), '2026-11-12');
      const remote = new Map(
        generateDueExpenses([alquiler], new Set(), '2026-11-12').map((e) => [e.id, e]),
      );
      const r = mergeRecords(local, remote, new Set(ids(local)));
      expect(r.put).toEqual([]);
      expect(r.clearPending.sort()).toEqual(ids(local).sort());
    });

    it('un borrado en otro dispositivo gana a la regeneración en este (aunque se genere después)', () => {
      // Dispositivo A borró el cobro de noviembre; el B, sin haber sincronizado, lo vuelve a generar.
      const borrado: Expense = {
        ...generateDueExpenses([alquiler], new Set(), '2026-11-12')[2]!,
        deleted: true,
        updatedAt: '2026-11-03T09:00:00.000Z',
      };
      const regenerado = generateDueExpenses([alquiler], new Set(), '2026-11-12');
      const r = mergeRecords(
        regenerado,
        new Map([[borrado.id, borrado]]),
        new Set(ids(regenerado)),
      );
      expect(r.put).toEqual([borrado]);
    });
  });
});

describe('periodStart', () => {
  it('inicio de mes o lunes de la semana', () => {
    expect(periodStart('monthly', '2026-11-12')).toBe('2026-11-01');
    expect(periodStart('yearly', '2026-11-12')).toBe('2026-11-01');
    expect(periodStart('weekly', '2026-11-12')).toBe('2026-11-09');
  });
});

describe('recurrentes de ingreso (la nómina)', () => {
  const nomina: Recurring = {
    ...alquiler,
    kind: 'income',
    id: 'nomina',
    name: 'Nómina',
    amount: 215000,
    categoryId: 'ingreso-nomina',
    chargeDay: 28,
  };

  it('generan ingresos deterministas, no gastos', () => {
    expect(ids(generateDueExpenses([alquiler, nomina], new Set(), '2026-11-12'))).toEqual([
      'alquiler-2026-09',
      'alquiler-2026-10',
      'alquiler-2026-11',
    ]);
    const out = generateDueIncomes([alquiler, nomina], new Set(), '2026-11-12');
    expect(out.map((i) => i.id)).toEqual(['nomina-2026-09', 'nomina-2026-10']);
    expect(out[1]).toEqual({
      id: 'nomina-2026-10',
      date: '2026-10-28',
      amount: 215000,
      categoryId: 'ingreso-nomina',
      note: 'Nómina',
      recurringId: 'nomina',
      createdAt: '2026-10-28T00:00:00.000Z',
      updatedAt: '1970-01-01T00:00:00.000Z',
      deleted: false,
    });
  });

  it('no duplican lo que ya existe ni lo borrado', () => {
    const out = generateDueIncomes([nomina], new Set(['nomina-2026-09']), '2026-11-30');
    expect(out.map((i) => i.id)).toEqual(['nomina-2026-10', 'nomina-2026-11']);
  });

  it('en pausa no generan nada', () => {
    expect(generateDueIncomes([{ ...nomina, active: false }], new Set(), '2026-11-30')).toEqual([]);
  });
});
