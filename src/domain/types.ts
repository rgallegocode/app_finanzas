/** Importes siempre en céntimos (enteros) para evitar errores de coma flotante. */
export type Cents = number;
/** Fecha local sin hora: aaaa-mm-dd. */
export type ISODate = string;
/** Mes: aaaa-mm. */
export type MonthKey = string;

/**
 * Campos comunes para la sincronización sin conflictos: cada fila tiene un id estable,
 * la marca de la última modificación (gana la más reciente) y una marca de borrado
 * (los borrados se conservan como "lápidas" para que ningún dispositivo los resucite).
 */
export interface Syncable {
  id: string;
  updatedAt: string;
  deleted: boolean;
}

/** Una categoría es de gastos o de ingresos (nómina, freelance…). */
export type CategoryKind = 'expense' | 'income';

export interface Category extends Syncable {
  name: string;
  kind: CategoryKind;
  /** Clave de un icono SVG del catálogo (src/components/categoryIcons.ts). */
  icon: string;
  color: string;
  order: number;
}

export interface Expense extends Syncable {
  date: ISODate;
  amount: Cents;
  categoryId: string;
  note: string;
  /** Vacío ('') si el gasto es manual. */
  recurringId: string;
  /** Marca de tiempo ISO completa. */
  createdAt: string;
}

/** Un ingreso (nómina, factura cobrada, devolución…). */
export interface Income extends Syncable {
  date: ISODate;
  amount: Cents;
  /** Categoría de ingreso; vacío ('') si no tiene (los ingresos anteriores a las categorías). */
  categoryId: string;
  note: string;
  /** Vacío ('') si el ingreso es manual; si no, el recurrente que lo generó (la nómina). */
  recurringId: string;
  createdAt: string;
}

/** Ajuste del usuario que se sincroniza entre dispositivos (clave → valor de texto). */
export interface Setting extends Syncable {
  value: string;
}

export type Frequency = 'monthly' | 'yearly' | 'weekly';

export interface Recurring extends Syncable {
  /** Gasto (alquiler, Spotify…) o ingreso (la nómina). Genera gastos o ingresos según esto. */
  kind: CategoryKind;
  name: string;
  amount: Cents;
  categoryId: string;
  frequency: Frequency;
  /**
   * mensual/anual: día del mes (1-31; si el mes es más corto, se cobra el último día).
   * semanal: día de la semana (1 = lunes … 7 = domingo).
   * anual: el mes del cobro es el de `startDate`.
   */
  chargeDay: number;
  /**
   * Cada cuántos periodos se cobra (1 = todos; 3 con mensual = trimestral). Se cuenta desde el
   * primer cobro en o después de `startDate`.
   */
  interval: number;
  startDate: ISODate;
  /** Último día en que puede haber cobro (pagos a plazos); vacío ('') si no termina. */
  endDate: ISODate | '';
  active: boolean;
  /**
   * No se generan cobros anteriores a esta fecha. Se fija al crear el recurrente (inicio del
   * periodo actual) y al reanudarlo, para no rellenar de golpe años de historia o una pausa.
   */
  generateFrom: ISODate;
}

export interface Budget extends Syncable {
  /** id = `${month}|${categoryId}` */
  month: MonthKey;
  categoryId: string;
  amount: Cents;
}

/** Participaciones en millonésimas (enteros), como los céntimos: 12,345678 part. = 12345678. */
export type MicroUnits = number;

/** Un fondo, ETF o ETP de la cartera. El precio se busca por ISIN en precios.json. */
export interface Holding extends Syncable {
  isin: string;
  name: string;
  color: string;
  order: number;
}

export type InvestmentOpType = 'buy' | 'sell';

/** Una compra (aportación) o venta (reembolso). Un traspaso es una venta en un fondo y una compra en otro. */
export interface InvestmentOp extends Syncable {
  holdingId: string;
  date: ISODate;
  type: InvestmentOpType;
  /** Euros que entraron (compra) o salieron (venta) de la inversión, en céntimos. */
  amount: Cents;
  units: MicroUnits;
  note: string;
  createdAt: string;
}

/** Marca de modificación de los datos "de fábrica" y de los gastos generados automáticamente:
 * cualquier cambio real del usuario es posterior y por tanto gana siempre. */
export const BASELINE_TIMESTAMP = '1970-01-01T00:00:00.000Z';
