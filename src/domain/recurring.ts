import { addDays, isoWeekday, monthOf } from '../lib/dates';
import { expenseRecurring, incomeRecurring, nextCharge } from './schedule';
import {
  BASELINE_TIMESTAMP,
  type Expense,
  type Frequency,
  type Income,
  type ISODate,
  type Recurring,
} from './types';

/** Id determinista del gasto (o ingreso) de un periodo: el mismo en todos los dispositivos. */
export function recurringExpenseId(recurringId: string, period: string): string {
  return `${recurringId}-${period}`;
}

/**
 * Inicio del periodo que contiene `date`. Al crear (o reanudar) un recurrente se generan los
 * cobros desde aquí: si el alquiler se cobra el día 1 y lo das de alta el 12, el de este mes cuenta.
 */
export function periodStart(frequency: Frequency, date: ISODate): ISODate {
  if (frequency === 'weekly') return addDays(date, 1 - isoWeekday(date));
  return `${monthOf(date)}-01`;
}

/** Los cobros que tocaban entre el último generado y hoy (incluido), aún sin fila. */
function dueOccurrences(
  recurring: Recurring[],
  existingIds: ReadonlySet<string>,
  today: ISODate,
): { r: Recurring; id: string; date: ISODate }[] {
  const out: { r: Recurring; id: string; date: ISODate }[] = [];
  for (const r of recurring) {
    if (!r.active || r.deleted) continue;
    let from = r.generateFrom > r.startDate ? r.generateFrom : r.startDate;
    // Límite de seguridad: nunca más de ~10 años de cobros semanales en una pasada.
    for (let guard = 0; guard < 600; guard++) {
      const occ = nextCharge(r, from);
      if (!occ || occ.date > today) break;
      const id = recurringExpenseId(r.id, occ.period);
      if (!existingIds.has(id)) out.push({ r, id, date: occ.date });
      from = addDays(occ.date, 1);
    }
  }
  return out;
}

/**
 * Genera los gastos que tocaban entre el último cobro y hoy (incluido). Función pura y
 * determinista: id, fecha, createdAt y updatedAt dependen solo del recurrente y del periodo, así
 * que dos dispositivos generan exactamente la misma fila. updatedAt = BASELINE_TIMESTAMP hace que
 * cualquier edición o borrado del usuario gane siempre a la versión generada.
 * Los recurrentes de ingreso se ignoran (ver generateDueIncomes).
 *
 * @param existingIds ids de gastos que ya existen, incluidos los borrados (lápidas).
 */
export function generateDueExpenses(
  recurring: Recurring[],
  existingIds: ReadonlySet<string>,
  today: ISODate,
): Expense[] {
  return dueOccurrences(expenseRecurring(recurring), existingIds, today).map(({ r, id, date }) => ({
    id,
    date,
    amount: r.amount,
    categoryId: r.categoryId,
    note: r.name,
    recurringId: r.id,
    createdAt: `${date}T00:00:00.000Z`,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  }));
}

/** Igual que generateDueExpenses, para los recurrentes de ingreso (la nómina de cada mes). */
export function generateDueIncomes(
  recurring: Recurring[],
  existingIds: ReadonlySet<string>,
  today: ISODate,
): Income[] {
  return dueOccurrences(incomeRecurring(recurring), existingIds, today).map(({ r, id, date }) => ({
    id,
    date,
    amount: r.amount,
    categoryId: r.categoryId,
    note: r.name,
    recurringId: r.id,
    createdAt: `${date}T00:00:00.000Z`,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  }));
}
