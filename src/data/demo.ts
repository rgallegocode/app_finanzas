import { budgetId } from '../domain/budget';
import { SAVINGS_GOAL_KEY } from '../domain/goal';
import { generateDueExpenses, generateDueIncomes } from '../domain/recurring';
import { UNIT_SCALE } from '../domain/investments';
import { CASH_BALANCE_KEY, cashAnchorToText } from '../domain/networth';
import type { Budget, Expense, Holding, Income, InvestmentOp, Recurring } from '../domain/types';
import { BASELINE_TIMESTAMP } from '../domain/types';
import { addDays, addMonths, currentMonth, todayISO } from '../lib/dates';
import type { FinanzasDB } from './db';
import { defaultCategories, defaultIncomeCategories } from './defaults';
import { currentLanguage, type Language } from '../i18n/language';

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

/** Notas en inglés, con la misma longitud que en PATTERNS para que la demo sea idéntica en importes. */
const NOTES_EN: Record<string, string[]> = {
  supermercado: ['Supermarket', 'Lidl', 'Aldi', 'Greengrocer', ''],
  cafes: ['Coffee', 'Coffee and toast', 'Flat white', ''],
  restaurantes: ['Lunch with colleagues', 'Pizza place', 'Set lunch menu', 'Sushi'],
  ocio: ['Cinema', 'Drinks', 'Concert', 'Book'],
  'compras-online': ['Amazon', 'Trainers', 'Charger'],
  transporte: ['Metro', 'Petrol', 'Taxi', 'Bus pass'],
  salud: ['Pharmacy', 'Physio'],
  otros: ['Gift', 'Hairdresser', 'Laundry'],
};

const RECURRING_NAMES_EN: Record<string, string> = {
  nomina: 'Salary',
  alquiler: 'Rent',
  luz: 'Electricity',
  ia: 'AI subscription',
  gimnasio: 'Gym',
  dominio: 'Web domain',
  movil: 'Phone (instalments)',
  seguro: 'Car insurance',
};

const TEXT = {
  es: { contribution: 'Aportación periódica' },
  en: { contribution: 'Monthly contribution' },
} as const;

export const DEMO_RECURRING: Omit<Recurring, 'generateFrom'>[] = [
  {
    kind: 'expense',
    id: 'alquiler',
    name: 'Alquiler',
    amount: 75000,
    categoryId: 'vivienda',
    frequency: 'monthly',
    chargeDay: 1,
    interval: 1,
    endDate: '',
    startDate: '2024-09-01',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    kind: 'expense',
    id: 'luz',
    name: 'Luz',
    amount: 4290,
    categoryId: 'vivienda',
    frequency: 'monthly',
    chargeDay: 8,
    interval: 1,
    endDate: '',
    startDate: '2024-09-08',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    kind: 'expense',
    id: 'spotify',
    name: 'Spotify',
    amount: 1199,
    categoryId: 'suscripciones',
    frequency: 'monthly',
    chargeDay: 5,
    interval: 1,
    endDate: '',
    startDate: '2023-02-05',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    kind: 'expense',
    id: 'ia',
    name: 'Suscripción de IA',
    amount: 2200,
    categoryId: 'suscripciones',
    frequency: 'monthly',
    chargeDay: 14,
    interval: 1,
    endDate: '',
    startDate: '2025-06-14',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    kind: 'expense',
    id: 'gimnasio',
    name: 'Gimnasio',
    amount: 3990,
    categoryId: 'salud',
    frequency: 'monthly',
    chargeDay: 3,
    interval: 1,
    endDate: '',
    startDate: '2025-01-03',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    kind: 'expense',
    id: 'dominio',
    name: 'Dominio web',
    amount: 1500,
    categoryId: 'suscripciones',
    frequency: 'yearly',
    chargeDay: 20,
    interval: 1,
    endDate: '',
    startDate: '2024-03-20',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  // Pago a plazos: las fechas se fijan al crear la demo (ver seedDemo).
  {
    kind: 'expense',
    id: 'movil',
    name: 'Móvil (plazos)',
    amount: 4163,
    categoryId: 'compras-online',
    frequency: 'monthly',
    chargeDay: 28,
    interval: 1,
    endDate: '',
    startDate: '',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    kind: 'expense',
    id: 'seguro',
    name: 'Seguro del coche',
    amount: 9800,
    categoryId: 'transporte',
    frequency: 'monthly',
    chargeDay: 25,
    interval: 3,
    endDate: '',
    startDate: '2025-02-25',
    active: true,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    kind: 'expense',
    id: 'netflix',
    name: 'Netflix',
    amount: 1399,
    categoryId: 'suscripciones',
    frequency: 'monthly',
    chargeDay: 22,
    interval: 1,
    endDate: '',
    startDate: '2024-01-22',
    active: false,
    updatedAt: BASELINE_TIMESTAMP,
    deleted: false,
  },
  {
    kind: 'income',
    id: 'nomina',
    name: 'Nómina',
    amount: 215000,
    categoryId: 'ingreso-nomina',
    frequency: 'monthly',
    chargeDay: 1,
    interval: 1,
    endDate: '',
    startDate: '2024-09-01',
    active: true,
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

/**
 * Cartera de ejemplo: aportaciones mensuales durante 18 meses. Los precios de cada compra se
 * reconstruyen hacia atrás desde un precio de referencia con una rentabilidad anual supuesta; al
 * abrir la demo se valora con el precio real descargado (si no hay conexión, con el de la última compra).
 */
const DEMO_HOLDINGS: { holding: Holding; monthly: number; refPrice: number; annual: number }[] = [
  {
    holding: {
      id: 'demo-global',
      isin: 'IE00B03HCZ61',
      name: 'Vanguard Global Stock Index Fund Inv EUR Acc',
      color: '#2563eb',
      order: 0,
      updatedAt: BASELINE_TIMESTAMP,
      deleted: false,
    },
    monthly: 30000,
    refPrice: 64.36,
    annual: 0.1,
  },
  {
    holding: {
      id: 'demo-emergentes',
      isin: 'LU0996177134',
      name: 'Amundi Index MSCI Emerging Markets AE-C',
      color: '#ea580c',
      order: 1,
      updatedAt: BASELINE_TIMESTAMP,
      deleted: false,
    },
    monthly: 7500,
    refPrice: 243.53,
    annual: 0.06,
  },
  {
    holding: {
      id: 'demo-bitcoin',
      isin: 'GB00BJYDH287',
      name: 'WisdomTree Physical Bitcoin',
      color: '#a16207',
      order: 2,
      updatedAt: BASELINE_TIMESTAMP,
      deleted: false,
    },
    monthly: 5000,
    refPrice: 14.85,
    annual: 0.35,
  },
];

function demoInvestments(
  lang: Language,
  today: string,
): { holdings: Holding[]; ops: InvestmentOp[] } {
  const ops: InvestmentOp[] = [];
  const thisMonth = today.slice(0, 7);
  for (const { holding, monthly, refPrice, annual } of DEMO_HOLDINGS) {
    for (let ago = 18; ago >= 1; ago--) {
      const date = `${addMonths(thisMonth, -ago)}-05`;
      const price = refPrice / Math.pow(1 + annual, ago / 12);
      ops.push({
        id: `${holding.id}-${date}`,
        holdingId: holding.id,
        date,
        type: 'buy',
        amount: monthly,
        units: Math.round((monthly / 100 / price) * UNIT_SCALE),
        note: TEXT[lang].contribution,
        createdAt: `${date}T09:00:00.000Z`,
        updatedAt: BASELINE_TIMESTAMP,
        deleted: false,
      });
    }
  }
  return { holdings: DEMO_HOLDINGS.map((h) => h.holding), ops };
}

/** Rellena la base de datos de la demo con ~3 meses de gastos realistas. */
export async function seedDemo(
  db: FinanzasDB,
  now = new Date(),
  lang: Language = currentLanguage,
): Promise<void> {
  const rand = mulberry32(20261112);
  const today = todayISO(now);
  const month = currentMonth(now);
  const start = `${addMonths(month, -2)}-01`;

  const expenses: Expense[] = [];
  for (let date = start; date <= today; date = addDays(date, 1)) {
    for (const [categoryId, notesEs, min, max, perWeek] of PATTERNS) {
      const notes = lang === 'en' ? (NOTES_EN[categoryId] ?? notesEs) : notesEs;
      let chance = perWeek / 7;
      while (rand() < chance) {
        const amount = Math.round(((min + rand() * (max - min)) * 100) / 5) * 5;
        const hour = 8 + Math.floor(rand() * 13);
        const createdAt = `${date}T${String(hour).padStart(2, '0')}:00:00.000Z`;
        expenses.push({
          id: crypto.randomUUID(),
          date,
          amount,
          categoryId,
          note: notes[Math.floor(rand() * notes.length)] ?? '',
          recurringId: '',
          // Nunca en el futuro: lo de hoy ya está apuntado cuando abres la demo.
          createdAt: createdAt < now.toISOString() ? createdAt : now.toISOString(),
          updatedAt: BASELINE_TIMESTAMP,
          deleted: false,
        });
        chance -= 1;
      }
    }
  }

  const recurring: Recurring[] = DEMO_RECURRING.map((r) => ({
    ...r,
    // El móvil: 12 cuotas que empezaron hace 4 meses.
    ...(r.id === 'movil' && {
      startDate: `${addMonths(month, -4)}-01`,
      endDate: `${addMonths(month, 7)}-28`,
    }),
    name: lang === 'en' ? (RECURRING_NAMES_EN[r.id] ?? r.name) : r.name,
    generateFrom: start,
  }));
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

  const { holdings, ops } = demoInvestments(lang, today);

  // Nómina el día 1 de cada mes de la demo: la genera su recurrente de ingreso.
  const incomes: Income[] = generateDueIncomes(recurring, new Set(), today);

  const tables = [
    db.expenses,
    db.recurring,
    db.budgets,
    db.categories,
    db.holdings,
    db.investmentOps,
    db.incomes,
    db.settings,
  ];
  await db.transaction('rw', tables, async () => {
    await db.incomes.bulkPut(incomes);
    await db.settings.put({
      id: SAVINGS_GOAL_KEY,
      value: '20%',
      updatedAt: BASELINE_TIMESTAMP,
      deleted: false,
    });
    // Saldo de cuentas inventado a principios de mes: desde ahí se suman y restan los apuntes.
    await db.settings.put({
      id: CASH_BALANCE_KEY,
      value: cashAnchorToText({
        amount: 486000,
        date: `${month}-01`,
        at: `${month}-01T00:00:00.000Z`,
      }),
      updatedAt: BASELINE_TIMESTAMP,
      deleted: false,
    });
    await db.holdings.bulkPut(holdings);
    await db.investmentOps.bulkPut(ops);
    await db.categories.bulkPut([...defaultCategories(lang), ...defaultIncomeCategories(lang)]);
    await db.expenses.bulkPut(expenses);
    await db.recurring.bulkPut(recurring);
    await db.budgets.bulkPut(budgets);
  });
}
