import type { Category, Expense, Income } from './types';

/** Minúsculas y sin tildes: "Café" encuentra "cafe" y al revés. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/**
 * Filtro común: todas las palabras aparecen en el texto del movimiento o, si la búsqueda es un
 * importe ("12", "12,5", "12.50"), coincide el importe exacto. Del más reciente al más antiguo.
 */
function search<T extends { amount: number; date: string; createdAt: string }>(
  items: T[],
  query: string,
  text: (item: T) => string,
  limit: number,
): T[] {
  const q = normalize(query);
  if (!q) return [];
  const words = q.split(/\s+/);
  const amount = /^\d+([.,]\d{1,2})?$/.test(q)
    ? Math.round(Number(q.replace(',', '.')) * 100)
    : null;

  return items
    .filter((e) => {
      if (amount !== null && e.amount === amount) return true;
      const haystack = normalize(text(e));
      return words.every((w) => haystack.includes(w));
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/** Gastos por nota, nombre de categoría o importe. */
export function searchExpenses(
  expenses: Expense[],
  query: string,
  lookup: (id: string) => Category,
  limit = 200,
): Expense[] {
  return search(expenses, query, (e) => `${e.note} ${lookup(e.categoryId).name}`, limit);
}

/** Ingresos por nota, categoría o importe. */
export function searchIncomes(
  incomes: Income[],
  query: string,
  lookup?: (id: string) => Category,
  limit = 200,
): Income[] {
  return search(
    incomes,
    query,
    (i) => `${i.note} ${i.categoryId && lookup ? lookup(i.categoryId).name : ''}`,
    limit,
  );
}
