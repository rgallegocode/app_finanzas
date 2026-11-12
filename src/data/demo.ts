import { budgetId } from '../domain/budget';
import { generateDueExpenses } from '../domain/recurring';
import type { Budget, Expense, Recurring } from '../domain/types';
import { BASELINE_TIMESTAMP } from '../domain/types';
import { addDays, addMonths, currentMonth, todayISO } from '../lib/dates';
import type { FinanzasDB } from './db';
import { DEFAULT_CATEGORIES } from './defaults';

/** Generador pseudoaleatorio con semilla: la demo es siempre igual de realista y estable. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** [categoría, nota, mínimo €, máximo €, veces por semana] */
const PATTERNS: [string, string[], number, number, number][] = [
  ['supermercado', ['Mercadona', 'Lidl', 'Carrefour', 'Frutería', ''], 8, 75, 2.2],
  ['cafes', ['Café', 'Café con tostada', 'Cortado', ''], 1.4, 4.5, 3.5],
  ['restaurantes', ['Comida con compañeros', 'Pizzería', 'Menú del día', 'Sushi'], 12, 45, 0.9],
  ['ocio', ['Cine', 'Cañas', 'Concierto', 'Libro'], 6, 40, 0.7],
  ['compras-online', ['Amazon', 'Zapatillas', 'Cargador'], 9, 70, 0.35],
  ['transporte', ['Metro', 'Gasolina', 'Taxi', 'Bonobús'], 1.5, 55, 1.2],
  ['salud', ['Farmacia', 'Fisio'], 4, 45, 0.25],
  ['otros', ['Regalo', 'Peluquería', 'Lavandería'], 5, 35, 0.3],
];

export const DEMO_RECURRING: Omit<Recurring, 'generateFrom'>[] = [
  {
    id: 'alquiler',
    name: 'Alquiler',
    amount: 75000,
    categoryId: 'vivienda',
    frequency: 'monthly',
    chargeDay: 1,
    startDate: '2024-09-01',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'luz',
    name: 'Luz',
    amount: 4290,
    categoryId: 'vivienda',
    frequency: 'monthly',
    chargeDay: 8,
    startDate: '2024-09-08',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'spotify',
    name: 'Spotify',
    amount: 1199,
    categoryId: 'suscripciones',
    frequency: 'monthly',
    chargeDay: 5,
    startDate: '2023-02-05',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'ia',
    name: 'Suscripción de IA',
    amount: 2200,
    categoryId: 'suscripciones',
    frequency: 'monthly',
    chargeDay: 14,
    startDate: '2025-06-14',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'gimnasio',
    name: 'Gimnasio',
    amount: 3990,
    categoryId: 'salud',
    frequency: 'monthly',
    chargeDay: 3,
    startDate: '2025-01-03',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'dominio',
    name: 'Dominio web',
    amount: 1500,
    categoryId: 'suscripciones',
    frequency: 'yearly',
    chargeDay: 20,
    startDate: '2024-03-20',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    id: 'netflix',
    name: 'Netflix',
    amount: 1399,
    categoryId: 'suscripciones',
    frequency: 'monthly',
    chargeDay: 22,
    startDate: '2024-01-22',
    active: false,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
];

const DEMO_BUDGET: Record<string, number> = {
  supermercado: 35000,
  vivienda: 80000,
  cafes: 4000,
  restaurantes: 12000,
  ocio: 8000,
  'compras-online': 6000,
  suscripciones: 5000,
  transporte: 7000,
  salud: 6000,
};

/** Rellena la base de datos de la demo con ~3 meses de gastos realistas. */
export async function seedDemo(db: FinanzasDB, now = new Date()): Promise<void> {
  const rand = mulberry32(20261112);
  const today = todayISO(now);
  const month = currentMonth(now);
  const start = `${addMonths(month, -2)}-01`;

  const expenses: Expense[] = [];
  for (let date = start; date <= today; date = addDays(date, 1)) {
    for (const [categoryId, notes, min, max, perWeek] of PATTERNS) {
      let chance = perWeek / 7;
      while (rand() < chance) {
        const amount = Math.round(((min + rand() * (max - min)) * 100) / 5) * 5;
        const hour = 8 + Math.floor(rand() * 13);
        expenses.push({
          id: crypto.randomUUID(),
          date,
          amount,
          categoryId,
          note: notes[Math.floor(rand() * notes.length)] ?? '',
          recurringId: '',
          createdAt: `${date}T${String(hour).padStart(2, '0')}:00:00.000Z`,
          updatedAt: BASELINE_TIMESTAMP,
          deleted: false,
        });
        chance -= 1;
      }
    }
  }

  const recurring: Recurring[] = DEMO_RECURRING.map((r) => ({ ...r, generateFrom: start }));
  expenses.push(...generateDueExpenses(recurring, new Set(), today));

  const budgets: Budget[] = [addMonths(month, -2), addMonths(month, -1), month].flatMap((m) =>
    Object.entries(DEMO_BUDGET).map(([categoryId, amount]) => ({
      id: budgetId(m, categoryId),
      month: m,
      categoryId,
      amount,
      updatedAt: BASELINE_TIMESTAMP,
      deleted: false,
    })),
  );

  await db.transaction('rw', [db.expenses, db.recurring, db.budgets, db.categories], async () => {
    await db.categories.bulkPut(DEFAULT_CATEGORIES);
    await db.expenses.bulkPut(expenses);
    await db.recurring.bulkPut(recurring);
    await db.budgets.bulkPut(budgets);
  });
}
