import type {
  Budget,
  Category,
  Expense,
  Frequency,
  Holding,
  Income,
  InvestmentOp,
  Recurring,
  Setting,
  Syncable,
} from '../domain/types';

/**
 * Formato de la Google Sheet. Las cabeceras están en español porque la hoja es del usuario y
 * puede abrirla y leerla. Los valores se escriben "en bruto" (RAW): fechas aaaa-mm-dd e
 * importes como número con decimales.
 */

/**
 * Nombre de la hoja en Drive. Se mantiene el nombre original de la app aunque ahora se llame
 * Ducado: es como se encuentra la hoja desde otro dispositivo, y cambiarlo crearía una nueva.
 */
export const SPREADSHEET_TITLE = 'Finanzas App';
/**
 * Versión del formato de la hoja, guardada en la pestaña Meta. Historial:
 *   1. Gastos, Recurrentes, Presupuestos, Categorías y Meta.
 *   2. Inversiones y Operaciones.
 *   3. Ingresos.
 *   4. Ajustes (objetivo de ahorro).
 *   5. Categorías.tipo (gasto/ingreso), Ingresos.categoría, Recurrentes.cadaN y fechaFin
 *      (columnas nuevas al final: las filas antiguas las leen vacías y valen lo de siempre).
 *   6. Recurrentes.tipo (gasto/ingreso) e Ingresos.recurrenteId, también al final.
 * Para cambiar el formato: súbela, añade aquí la línea y, si hace falta algo más que crear
 * pestañas o reescribir cabeceras, añade el paso en planUpgrade. Una app con una versión
 * anterior se niega a sincronizar con una hoja más nueva y pide recargar (se actualiza sola).
 */
export const SCHEMA_VERSION = 6;

export type TableName =
  | 'expenses'
  | 'recurring'
  | 'budgets'
  | 'categories'
  | 'holdings'
  | 'investmentOps'
  | 'incomes'
  | 'settings';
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
    'cadaN',
    'fechaFin',
    'tipo',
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
    r.interval,
    r.endDate,
    r.kind === 'income' ? 'ingreso' : 'gasto',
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
      interval: Math.min(99, Math.max(1, Math.round(num(r[11])) || 1)),
      endDate: toISODate(r[12]),
      kind: str(r[13]).trim().toLowerCase() === 'ingreso' ? 'income' : 'expense',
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
  headers: ['id', 'nombre', 'icono', 'color', 'orden', 'modificadoEn', 'borrado', 'tipo'],
  toRow: (c) => [
    c.id,
    c.name,
    c.icon,
    c.color,
    c.order,
    c.updatedAt,
    c.deleted ? 'sí' : '',
    c.kind === 'income' ? 'ingreso' : 'gasto',
  ],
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
      kind: str(r[7]).trim().toLowerCase() === 'ingreso' ? 'income' : 'expense',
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

export const incomesSchema: TableSchema<Income> = {
  sheet: 'Ingresos',
  headers: [
    'id',
    'fecha',
    'importe',
    'nota',
    'creadoEn',
    'modificadoEn',
    'borrado',
    'categoría',
    'recurrenteId',
  ],
  toRow: (i) => [
    i.id,
    i.date,
    toEuros(i.amount),
    i.note,
    i.createdAt,
    i.updatedAt,
    i.deleted ? 'sí' : '',
    i.categoryId,
    i.recurringId,
  ],
  fromRow: (r) => {
    const id = str(r[0]);
    if (!id) return null;
    return {
      id,
      date: toISODate(r[1]),
      amount: toCents(r[2]),
      note: str(r[3]),
      createdAt: str(r[4]),
      updatedAt: str(r[5]),
      deleted: yes(r[6]),
      categoryId: str(r[7]),
      recurringId: str(r[8]),
    };
  },
};

export const settingsSchema: TableSchema<Setting> = {
  sheet: 'Ajustes',
  headers: ['clave', 'valor', 'modificadoEn', 'borrado'],
  toRow: (s) => [s.id, s.value, s.updatedAt, s.deleted ? 'sí' : ''],
  fromRow: (r) => {
    const id = str(r[0]);
    if (!id) return null;
    return { id, value: str(r[1]), updatedAt: str(r[2]), deleted: yes(r[3]) };
  },
};

export const META_SHEET = 'Meta';
export const META_HEADERS = ['clave', 'valor'];

export interface SheetSpec {
  title: string;
  headers: string[];
}

/** Todas las pestañas que debe tener la hoja, con sus cabeceras. */
export function allSheets(): SheetSpec[] {
  return [
    ...TABLES.map((t) => ({ title: SCHEMAS[t].sheet, headers: SCHEMAS[t].headers })),
    { title: META_SHEET, headers: META_HEADERS },
  ];
}

export interface UpgradePlan {
  /** Pestañas que no existen y hay que crear (con su cabecera). */
  addSheets: SheetSpec[];
  /** Reescribir las cabeceras de todas las pestañas y guardar la versión actual en Meta. */
  writeHeadersAndVersion: boolean;
}

/**
 * Qué hay que hacer para dejar una hoja existente en SCHEMA_VERSION. Función pura.
 * `storedVersion` es null si la hoja no tiene versión guardada (se trata como la 1).
 * Si la hoja es de una versión más nueva no se toca nada: el motor de sync se detiene.
 */
export function planUpgrade(existingTitles: string[], storedVersion: number | null): UpgradePlan {
  const version = storedVersion ?? 1;
  if (version > SCHEMA_VERSION) return { addSheets: [], writeHeadersAndVersion: false };
  const existing = new Set(existingTitles);
  const addSheets = allSheets().filter((s) => !existing.has(s.title));
  return {
    addSheets,
    writeHeadersAndVersion: storedVersion === null || version < SCHEMA_VERSION,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SCHEMAS: Record<TableName, TableSchema<any>> = {
  expenses: expensesSchema,
  recurring: recurringSchema,
  budgets: budgetsSchema,
  categories: categoriesSchema,
  holdings: holdingsSchema,
  investmentOps: investmentOpsSchema,
  incomes: incomesSchema,
  settings: settingsSchema,
};

export const TABLES: TableName[] = [
  'categories',
  'recurring',
  'budgets',
  'expenses',
  'holdings',
  'investmentOps',
  'incomes',
  'settings',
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
