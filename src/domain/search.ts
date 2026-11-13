import type { Category, Expense } from './types';

/** Minúsculas y sin tildes: "Café" encuentra "cafe" y al revés. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/**
 * Filtra gastos por texto: busca en la nota y en el nombre de la categoría. Si la búsqueda es un
 * importe ("12", "12,5", "12.50") también encuentra los gastos de ese importe exacto.
 * Todas las palabras tienen que aparecer. Devuelve del más reciente al más antiguo.
 */
export function searchExpenses(
  expenses: Expense[],
  query: string,
  lookup: (id: string) => Category,
  limit = 200,
): Expense[] {
  const q = normalize(query);
  if (!q) return [];
  const words = q.split(/\s+/);
  const amount = /^\d+([.,]\d{1,2})?$/.test(q)
    ? Math.round(Number(q.replace(',', '.')) * 100)
    : null;

  return expenses
    .filter((e) => {
      if (amount !== null && e.amount === amount) return true;
      const haystack = normalize(`${e.note} ${lookup(e.categoryId).name}`);
      return words.every((w) => haystack.includes(w));
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}
