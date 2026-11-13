import Dexie, { type EntityTable } from 'dexie';
import type {
  Budget,
  Category,
  Expense,
  Holding,
  Income,
  InvestmentOp,
  Recurring,
  Setting,
} from '../domain/types';
import type { TableName } from '../sync/sheetSchema';
import { DEFAULT_CATEGORIES } from './defaults';

/**
 * Cola de cambios pendientes de subir a Google Sheets. Una entrada por fila (id = tabla|clave):
 * si editas el mismo gasto tres veces sin conexión, se sube una sola vez con su último estado.
 */
export interface OutboxEntry {
  id: string;
  table: TableName;
  key: string;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

export class FinanzasDB extends Dexie {
  expenses!: EntityTable<Expense, 'id'>;
  recurring!: EntityTable<Recurring, 'id'>;
  budgets!: EntityTable<Budget, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  holdings!: EntityTable<Holding, 'id'>;
  investmentOps!: EntityTable<InvestmentOp, 'id'>;
  incomes!: EntityTable<Income, 'id'>;
  settings!: EntityTable<Setting, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'id'>;
  meta!: EntityTable<MetaEntry, 'key'>;

  /** En modo demo no se encola nada: no hay hoja con la que sincronizar. */
  readonly tracksChanges: boolean;

  constructor(name: string, tracksChanges: boolean) {
    super(name);
    this.tracksChanges = tracksChanges;
    this.version(1).stores({
      expenses: 'id, date, categoryId, recurringId',
      recurring: 'id',
      budgets: 'id, month',
      categories: 'id, order',
      outbox: 'id, table',
      meta: 'key',
    });
    // v2: inversiones (fondos, ETF, ETP) y sus operaciones.
    this.version(2).stores({
      holdings: 'id, order',
      investmentOps: 'id, holdingId, date',
    });
    // v3: ingresos.
    this.version(3).stores({ incomes: 'id, date' });
    // v4: ajustes sincronizados (objetivo de ahorro).
    this.version(4).stores({ settings: 'id' });
    this.on('populate', (tx) => {
      void tx.table('categories').bulkAdd(DEFAULT_CATEGORIES);
    });
  }

  table4(name: TableName) {
    return this.table(name) as Dexie.Table<
      Expense | Recurring | Budget | Category | Holding | InvestmentOp | Income | Setting,
      string
    >;
  }
}

export const DB_NAMES = { account: 'finanzas', demo: 'finanzas-demo' } as const;
