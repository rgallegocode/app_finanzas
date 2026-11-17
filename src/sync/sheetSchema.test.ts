import { describe, expect, it } from 'vitest';
import type { Category, Expense, InvestmentOp, Recurring } from '../domain/types';
import {
  categoriesSchema,
  columnLetter,
  dataRange,
  expensesSchema,
  firstRowOfRange,
  incomesSchema,
  investmentOpsSchema,
  planUpgrade,
  SCHEMA_VERSION,
  settingsSchema,
  recurringSchema,
  rowRange,
} from './sheetSchema';

const gasto: Expense = {
  id: '6f1c',
  date: '2026-11-12',
  amount: 1250,
  categoryId: 'cafes',
  note: 'Con Ana',
  recurringId: '',
  createdAt: '2026-11-12T08:00:00.000Z',
  updatedAt: '2026-11-12T08:00:00.000Z',
  deleted: false,
};

describe('codec de filas', () => {
  it('ida y vuelta de un gasto', () => {
    const row = expensesSchema.toRow(gasto);
    expect(row[2]).toBe(12.5);
    expect(expensesSchema.fromRow(row)).toEqual(gasto);
  });

  it('lee importes con coma y fechas como número de serie (editadas a mano en Sheets)', () => {
    const e = expensesSchema.fromRow(['x', 46338, '3,2', 'cafes', '', '', '', '', 'sí']);
    expect(e).toMatchObject({ date: '2026-11-12', amount: 320, deleted: true });
  });

  it('no pierde céntimos por coma flotante', () => {
    expect(expensesSchema.fromRow(expensesSchema.toRow({ ...gasto, amount: 1999 }))?.amount).toBe(
      1999,
    );
    expect(expensesSchema.fromRow(['x', '2026-11-12', 0.29])?.amount).toBe(29);
  });

  it('ignora filas vacías', () => {
    expect(expensesSchema.fromRow([])).toBeNull();
  });

  it('recurrentes: frecuencia y activo en español', () => {
    const r: Recurring = {
      kind: 'expense',
      id: 'spotify',
      name: 'Spotify',
      amount: 1199,
      categoryId: 'suscripciones',
      frequency: 'yearly',
      chargeDay: 3,
      interval: 1,
      endDate: '',
      startDate: '2026-02-03',
      active: false,
      generateFrom: '2026-02-01',
      updatedAt: 't',
      deleted: false,
    };
    const row = recurringSchema.toRow(r);
    expect(row[4]).toBe('anual');
    expect(row[7]).toBe('no');
    expect(recurringSchema.fromRow(row)).toEqual(r);
    const plazos = { ...r, frequency: 'monthly' as const, interval: 3, endDate: '2027-02-03' };
    expect(recurringSchema.fromRow(recurringSchema.toRow(plazos))).toEqual(plazos);
    expect(row[13]).toBe('gasto');
    const nomina = { ...r, kind: 'income' as const, id: 'nomina' };
    expect(recurringSchema.toRow(nomina)[13]).toBe('ingreso');
    expect(recurringSchema.fromRow(recurringSchema.toRow(nomina))).toEqual(nomina);
  });

  it('filas antiguas (formato 4) sin las columnas nuevas', () => {
    const rec = recurringSchema.fromRow([
      'x',
      'Luz',
      60,
      'vivienda',
      'mensual',
      5,
      '2026-01-01',
      'sí',
      '2026-01-01',
      't',
      '',
    ]);
    expect(rec).toMatchObject({ interval: 1, endDate: '', kind: 'expense' });
    expect(categoriesSchema.fromRow(['c', 'Cafés', 'coffee', '#000', 0, 't', ''])?.kind).toBe(
      'expense',
    );
    expect(incomesSchema.fromRow(['i', '2026-11-01', 10, 'n', 't', 't', ''])).toMatchObject({
      categoryId: '',
      recurringId: '',
    });
  });

  it('categorías de ingreso', () => {
    const c: Category = {
      id: 'ingreso-nomina',
      name: 'Nómina',
      kind: 'income',
      icon: 'briefcase',
      color: '#4f6b4a',
      order: 0,
      updatedAt: 't',
      deleted: false,
    };
    const row = categoriesSchema.toRow(c);
    expect(row[7]).toBe('ingreso');
    expect(categoriesSchema.fromRow(row)).toEqual(c);
  });
});

describe('rangos A1', () => {
  it('letras de columna', () => {
    expect(columnLetter(1)).toBe('A');
    expect(columnLetter(9)).toBe('I');
    expect(columnLetter(27)).toBe('AA');
  });
  it('rangos de fila y de datos', () => {
    expect(rowRange(expensesSchema, 7)).toBe("'Gastos'!A7:I7");
    expect(dataRange(expensesSchema)).toBe("'Gastos'!A2:I");
    expect(firstRowOfRange("'Gastos'!A12:I14")).toBe(12);
    expect(firstRowOfRange('Gastos!A3:I3')).toBe(3);
  });
});

describe('investmentOpsSchema', () => {
  const compra: InvestmentOp = {
    id: 'op1',
    holdingId: 'h1',
    date: '2026-11-05',
    type: 'buy',
    amount: 15000,
    units: 11_941_573,
    note: 'Aportación mensual',
    createdAt: '2026-11-05T10:00:00.000Z',
    updatedAt: '2026-11-05T10:00:00.000Z',
    deleted: false,
  };

  it('escribe euros y participaciones legibles en la hoja y vuelve sin perder precisión', () => {
    const row = investmentOpsSchema.toRow(compra);
    expect(row.slice(2, 6)).toEqual(['2026-11-05', 'compra', 150, 11.941573]);
    expect(investmentOpsSchema.fromRow(row)).toEqual(compra);
  });

  it('acepta "Venta" escrito a mano', () => {
    const row = investmentOpsSchema.toRow(compra);
    row[3] = 'Venta';
    expect(investmentOpsSchema.fromRow(row)?.type).toBe('sell');
  });
});

describe('planUpgrade', () => {
  const v1 = ['Gastos', 'Recurrentes', 'Presupuestos', 'Categorías', 'Meta'];

  it('una hoja v1 recibe las pestañas nuevas, cabeceras y la versión actual', () => {
    const plan = planUpgrade(v1, 1);
    expect(plan.addSheets.map((s) => s.title)).toEqual([
      'Inversiones',
      'Operaciones',
      'Ingresos',
      'Ajustes',
    ]);
    expect(plan.writeHeadersAndVersion).toBe(true);
  });

  it('una hoja al día no se toca', () => {
    expect(
      planUpgrade([...v1, 'Inversiones', 'Operaciones', 'Ingresos', 'Ajustes'], SCHEMA_VERSION),
    ).toEqual({
      addSheets: [],
      writeHeadersAndVersion: false,
    });
  });

  it('sin versión guardada se trata como la 1 y se guarda la actual', () => {
    expect(planUpgrade(v1, null).writeHeadersAndVersion).toBe(true);
  });

  it('una hoja de una versión más nueva no se modifica', () => {
    expect(planUpgrade(['Gastos'], SCHEMA_VERSION + 1)).toEqual({
      addSheets: [],
      writeHeadersAndVersion: false,
    });
  });
});

describe('incomesSchema', () => {
  it('ida y vuelta', () => {
    const nomina = {
      id: 'i1',
      date: '2026-11-28',
      amount: 215000,
      categoryId: 'ingreso-nomina',
      recurringId: '',
      note: 'Nómina',
      createdAt: '2026-11-28T08:00:00.000Z',
      updatedAt: '2026-11-28T08:00:00.000Z',
      deleted: false,
    };
    const row = incomesSchema.toRow(nomina);
    expect(row[2]).toBe(2150);
    expect(incomesSchema.fromRow(row)).toEqual(nomina);
    const generada = { ...nomina, id: 'nomina-2026-11', recurringId: 'nomina' };
    expect(incomesSchema.fromRow(incomesSchema.toRow(generada))).toEqual(generada);
  });
});

describe('settingsSchema', () => {
  it('ida y vuelta', () => {
    const s = {
      id: 'objetivoAhorro',
      value: '30%',
      updatedAt: '2026-11-13T10:00:00Z',
      deleted: false,
    };
    expect(settingsSchema.fromRow(settingsSchema.toRow(s))).toEqual(s);
  });
});
