import type { Cell, TableName } from './sheetSchema';

/** Error de autenticación (token caducado o revocado): hay que pedir un token nuevo. */
export class AuthError extends Error {
  constructor(message = 'auth') {
    super(message);
    this.name = 'AuthError';
  }
}

/** La petición no llegó a Google (sin conexión, DNS…). */
export class NetworkError extends Error {
  constructor(message = 'network') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Operaciones que el motor de sincronización necesita de Google Sheets/Drive. La implementación
 * real está en googleClient.ts; los tests usan una hoja falsa en memoria con la misma interfaz.
 * Las filas se numeran como en Sheets: la 1 es la cabecera, los datos empiezan en la 2.
 */
export interface SheetsClient {
  /** Identificador estable de la cuenta de Google y su email (Drive about.get). */
  account(): Promise<{ id: string; email: string }>;
  /** Busca la hoja "Finanzas App" creada por esta app (scope drive.file). */
  findSpreadsheet(): Promise<string | null>;
  createSpreadsheet(): Promise<string>;
  /**
   * Versión del archivo en Drive (files.get `version`): crece con cada cambio, venga de donde
   * venga. Sirve para saber, con una petición mínima, si hace falta descargar la hoja.
   */
  revision(spreadsheetId: string): Promise<string>;
  /** Comprueba que existen todas las pestañas con cabecera; crea las que falten. Devuelve la versión del esquema. */
  prepare(spreadsheetId: string): Promise<number>;
  /** Lee las filas de datos (desde la 2) de varias tablas en una sola petición. */
  readTables(spreadsheetId: string, tables: TableName[]): Promise<Record<TableName, Cell[][]>>;
  /** Añade filas al final de la tabla (values.append). Devuelve el número de la primera fila escrita. */
  appendRows(spreadsheetId: string, table: TableName, rows: Cell[][]): Promise<number>;
  /** Sobrescribe filas concretas (values.batchUpdate). */
  updateRows(
    spreadsheetId: string,
    updates: { table: TableName; row: number; values: Cell[] }[],
  ): Promise<void>;
  /** Vacía filas concretas (para limpiar duplicados). */
  clearRows(spreadsheetId: string, rows: { table: TableName; row: number }[]): Promise<void>;
}
