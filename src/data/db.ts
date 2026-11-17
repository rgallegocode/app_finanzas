import Dexie, { type EntityTable, type Transaction } from 'dexie';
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
import { defaultCategories, defaultIncomeCategories } from './defaults';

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
    // v5: categorías de ingreso (Category.kind, Income.categoryId) y recurrentes cada N periodos
    // o con fecha de fin. Los registros guardados se completan con los valores de siempre.
    this.version(5)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table('categories')
          .toCollection()
          .modify((c: Partial<Category>) => {
            c.kind ??= 'expense';
          });
        await tx
          .table('incomes')
          .toCollection()
          .modify((i: Partial<Income>) => {
            i.categoryId ??= '';
          });
        await tx
          .table('recurring')
          .toCollection()
          .modify((r: Partial<Recurring>) => {
            r.interval ??= 1;
            r.endDate ??= '';
          });
        await this.seedIncomeCategories(tx);
      });
    // v6: recurrentes de ingreso (Recurring.kind) y los ingresos que generan (Income.recurringId).
    this.version(6)
      .stores({ incomes: 'id, date, recurringId' })
      .upgrade(async (tx) => {
        await tx
          .table('recurring')
          .toCollection()
          .modify((r: Partial<Recurring>) => {
            r.kind ??= 'expense';
          });
        await tx
          .table('incomes')
          .toCollection()
          .modify((i: Partial<Income>) => {
            i.recurringId ??= '';
          });
      });
    this.on('populate', async (tx) => {
      await tx.table('categories').bulkAdd(defaultCategories());
      await this.seedIncomeCategories(tx);
    });
  }

  /**
   * Crea las categorías de ingreso iniciales y las deja en la cola: si no, la primera
   * sincronización con una hoja que aún no las tiene las borraría en local. Si en la hoja ya
   * existen (o se borraron), la versión de la hoja gana o empata y no se duplica nada.
   */
  private async seedIncomeCategories(tx: Transaction): Promise<void> {
    const existing = new Set(await tx.table('categories').toCollection().primaryKeys());
    const rows = defaultIncomeCategories().filter((c) => !existing.has(c.id));
    await tx.table('categories').bulkAdd(rows);
    if (this.tracksChanges)
      await tx
        .table('outbox')
        .bulkPut(rows.map((r) => ({ id: `categories|${r.id}`, table: 'categories', key: r.id })));
  }

  table4(name: TableName) {
    return this.table(name) as Dexie.Table<
      Expense | Recurring | Budget | Category | Holding | InvestmentOp | Income | Setting,
      string
    >;
  }
}

export const DB_NAMES = { account: 'finanzas', demo: 'finanzas-demo' } as const;
