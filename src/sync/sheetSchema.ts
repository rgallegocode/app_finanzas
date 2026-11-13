import type {
  Budget,
  Category,
  Expense,
  Frequency,
  Holding,
  InvestmentOp,
  Recurring,
  Syncable,
} from '../domain/types';

/**
 * Formato de la Google Sheet. Las cabeceras están en español porque la hoja es del usuario y
 * puede abrirla y leerla. Los valores se escriben "en bruto" (RAW): fechas aaaa-mm-dd e
 * importes como número con decimales.
 */

export const SPREADSHEET_TITLE = 'Finanzas App';
export const SCHEMA_VERSION = 1;

export type TableName =
  'expenses' | 'recurring' | 'budgets' | 'categories' | 'holdings' | 'investmentOps';
export type Cell = string | number | boolean;

export interface TableSchema<T extends Syncable> {
  sheet: string;
  headers: string[];
  toRow(record: T): Cell[];
  fromRow(row: Cell[]): T | null;
}

const str = (v: Cell | undefined): string => (v === undefined || v === null ? '' : String(v));
const num = (v: Cell | undefined): number => {
  if (typeof v === 'number') return v;
  const n = Number(str(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const yes = (v: Cell | undefined): boolean => {
  if (typeof v === 'boolean') return v;
  return ['sí', 'si', 'true', '1', 'yes'].includes(str(v).trim().toLowerCase());
};
const yesNo = (b: boolean) => (b ? 'sí' : 'no');
/** Euros con 2 decimales en la hoja <-> céntimos enteros en la app. */
const toEuros = (cents: number) => cents / 100;
const toCents = (v: Cell | undefined) => Math.round(num(v) * 100);
/** Una fecha puede llegar como texto aaaa-mm-dd o, si alguien la editó a mano, como número de serie. */
function toISODate(v: Cell | undefined): string {
  if (typeof v === 'number') {
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
    return d.toISOString().slice(0, 10);
  }
  return str(v).slice(0, 10);
}

const FREQ_TO_SHEET: Record<Frequency, string> = {
  monthly: 'mensual',
  yearly: 'anual',
  weekly: 'semanal',
};
const FREQ_FROM_SHEET: Record<string, Frequency> = {
  mensual: 'monthly',
  anual: 'yearly',
  semanal: 'weekly',
};

export const expensesSchema: TableSchema<Expense> = {
  sheet: 'Gastos',
  headers: [
    'id',
    'fecha',
    'importe',
    'categoría',
    'nota',
    'recurrenteId',
    'creadoEn',
    'modificadoEn',
    'borrado',
  ],
  toRow: (e) => [
    e.id,
    e.date,
    toEuros(e.amount),
    e.categoryId,
    e.note,
    e.recurringId,
    e.createdAt,
    e.updatedAt,
    e.deleted ? 'sí' : '',
  ],
  fromRow: (r) => {
    const id = str(r[0]);
    if (!id) return null;
    return {
      id,
      date: toISODate(r[1]),
      amount: toCents(r[2]),
      categoryId: str(r[3]),
      note: str(r[4]),
      recurringId: str(r[5]),
      createdAt: str(r[6]),
      updatedAt: str(r[7]),
      deleted: yes(r[8]),
    };
  },
};

export const recurringSchema: TableSchema<Recurring> = {
  sheet: 'Recurrentes',
  headers: [
    'id',
    'nombre',
    'importe',
    'categoría',
    'frecuencia',
    'díaDeCobro',
    'fechaInicio',
    'activo',
    'generarDesde',
    'modificadoEn',
    'borrado',
  ],
  toRow: (r) => [
    r.id,
    r.name,
    toEuros(r.amount),
    r.categoryId,
    FREQ_TO_SHEET[r.frequency],
    r.chargeDay,
    r.startDate,
    yesNo(r.active),
    r.generateFrom,
    r.updatedAt,
    r.deleted ? 'sí' : '',
  ],
  fromRow: (r) => {
    const id = str(r[0]);
    if (!id) return null;
    const startDate = toISODate(r[6]);
    return {
      id,
      name: str(r[1]),
      amount: toCents(r[2]),
      categoryId: str(r[3]),
      frequency: FREQ_FROM_SHEET[str(r[4]).toLowerCase()] ?? 'monthly',
      chargeDay: Math.min(31, Math.max(1, Math.round(num(r[5])) || 1)),
      startDate,
      active: yes(r[7]),
      generateFrom: toISODate(r[8]) || startDate,
      updatedAt: str(r[9]),
      deleted: yes(r[10]),
    };
  },
};

export const budgetsSchema: TableSchema<Budget> = {
  sheet: 'Presupuestos',
  headers: ['id', 'mes', 'categoría', 'importe', 'modificadoEn', 'borrado'],
  toRow: (b) => [
    b.id,
    b.month,
    b.categoryId,
    toEuros(b.amount),
    b.updatedAt,
    b.deleted ? 'sí' : '',
  ],
  fromRow: (r) => {
    const month = str(r[1]).slice(0, 7);
    const categoryId = str(r[2]);
    if (!month || !categoryId) return null;
    return {
      id: str(r[0]) || `${month}|${categoryId}`,
      month,
      categoryId,
      amount: toCents(r[3]),
      updatedAt: str(r[4]),
      deleted: yes(r[5]),
    };
  },
};

export const categoriesSchema: TableSchema<Category> = {
  sheet: 'Categorías',
  headers: ['id', 'nombre', 'icono', 'color', 'orden', 'modificadoEn', 'borrado'],
  toRow: (c) => [c.id, c.name, c.icon, c.color, c.order, c.updatedAt, c.deleted ? 'sí' : ''],
  fromRow: (r) => {
    const id = str(r[0]);
    if (!id) return null;
    return {
      id,
      name: str(r[1]),
      icon: str(r[2]) || 'help',
      color: str(r[3]) || '#64748b',
      order: num(r[4]),
      updatedAt: str(r[5]),
      deleted: yes(r[6]),
    };
  },
};

export const holdingsSchema: TableSchema<Holding> = {
  sheet: 'Inversiones',
  headers: ['id', 'isin', 'nombre', 'color', 'orden', 'modificadoEn', 'borrado'],
  toRow: (h) => [h.id, h.isin, h.name, h.color, h.order, h.updatedAt, h.deleted ? 'sí' : ''],
  fromRow: (r) => {
    const id = str(r[0]);
    if (!id) return null;
    return {
      id,
      isin: str(r[1]).trim().toUpperCase(),
      name: str(r[2]),
      color: str(r[3]) || '#0f766e',
      order: num(r[4]),
      updatedAt: str(r[5]),
      deleted: yes(r[6]),
    };
  },
};

/** Participaciones con 6 decimales en la hoja <-> millonésimas enteras en la app. */
const toUnits = (micro: number) => micro / 1_000_000;
const fromUnits = (v: Cell | undefined) => Math.round(num(v) * 1_000_000);

export const investmentOpsSchema: TableSchema<InvestmentOp> = {
  sheet: 'Operaciones',
  headers: [
    'id',
    'inversiónId',
    'fecha',
    'tipo',
    'importe',
    'participaciones',
    'nota',
    'creadoEn',
    'modificadoEn',
    'borrado',
  ],
  toRow: (o) => [
    o.id,
    o.holdingId,
    o.date,
    o.type === 'buy' ? 'compra' : 'venta',
    toEuros(o.amount),
    toUnits(o.units),
    o.note,
    o.createdAt,
    o.updatedAt,
    o.deleted ? 'sí' : '',
  ],
  fromRow: (r) => {
    const id = str(r[0]);
    if (!id) return null;
    return {
      id,
      holdingId: str(r[1]),
      date: toISODate(r[2]),
      type: str(r[3]).trim().toLowerCase() === 'venta' ? 'sell' : 'buy',
      amount: toCents(r[4]),
      units: fromUnits(r[5]),
      note: str(r[6]),
      createdAt: str(r[7]),
      updatedAt: str(r[8]),
      deleted: yes(r[9]),
    };
  },
};

export const META_SHEET = 'Meta';
export const META_HEADERS = ['clave', 'valor'];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SCHEMAS: Record<TableName, TableSchema<any>> = {
  expenses: expensesSchema,
  recurring: recurringSchema,
  budgets: budgetsSchema,
  categories: categoriesSchema,
  holdings: holdingsSchema,
  investmentOps: investmentOpsSchema,
};

export const TABLES: TableName[] = [
  'categories',
  'recurring',
  'budgets',
  'expenses',
  'holdings',
  'investmentOps',
];

/** Letra de columna (1 -> A, 27 -> AA). */
export function columnLetter(n: number): string {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Rango A1 de una fila completa de una tabla: 'Gastos'!A5:I5 */
export function rowRange(schema: TableSchema<Syncable>, row: number): string {
  return `'${schema.sheet}'!A${row}:${columnLetter(schema.headers.length)}${row}`;
}

/** Rango A1 de todas las filas de datos (sin cabecera). */
export function dataRange(schema: TableSchema<Syncable>): string {
  return `'${schema.sheet}'!A2:${columnLetter(schema.headers.length)}`;
}

/** Extrae el número de la primera fila de un rango devuelto por append: 'Gastos'!A12:I14 -> 12 */
export function firstRowOfRange(range: string): number | null {
  const m = /![A-Z]+(\d+)/.exec(range);
  return m ? Number(m[1]) : null;
}
