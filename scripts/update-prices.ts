/**
 * Descarga el último precio de cada producto de scripts/catalog.json desde Yahoo Finance y
 * escribe precios.json. Lo ejecuta el workflow .github/workflows/prices.yml, que publica el
 * resultado en la rama `precios`; la app lo lee de ahí al abrirse.
 *
 *   node scripts/update-prices.ts [ruta-de-salida]   (Node >= 22.18, sin compilar)
 *
 * Si un producto falla, se conserva su precio anterior. El proceso solo termina con error si no
 * se ha podido actualizar ninguno (así GitHub avisa por email de que algo va mal).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { parsePricesFile, quoteFromYahooChart, type PricesFile } from '../src/lib/prices.ts';

interface CatalogItem {
  isin: string;
  name: string;
  symbol: string;
}

const out = process.argv[2] ?? 'precios.json';
const catalog = JSON.parse(
  await readFile(new URL('./catalog.json', import.meta.url), 'utf8'),
) as CatalogItem[];

let previous: PricesFile | null = null;
try {
  previous = parsePricesFile(JSON.parse(await readFile(out, 'utf8')));
} catch {
  console.log('Sin precios.json anterior: primera ejecución.');
}

async function fetchChart(symbol: string): Promise<unknown> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=10d&interval=1d`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.ok) return res.json();
    if (attempt >= 3) throw new Error(`HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
}

const quotes: PricesFile['quotes'] = {};
let updated = 0;
for (const item of catalog) {
  try {
    const quote = quoteFromYahooChart(item, await fetchChart(item.symbol));
    if (!quote) throw new Error('respuesta sin precio');
    if (quote.currency !== 'EUR') throw new Error(`moneda ${quote.currency}, se esperaba EUR`);
    quotes[item.isin] = quote;
    updated++;
    console.log(`${item.isin} ${item.symbol}: ${quote.price} € (${quote.date})`);
  } catch (err) {
    const old = previous?.quotes[item.isin];
    if (old) quotes[item.isin] = old;
    console.log(`::warning::${item.isin} ${item.symbol}: ${(err as Error).message}`);
  }
}

if (updated === 0) {
  console.log('::error::No se pudo actualizar ningún precio.');
  process.exit(1);
}

// Si ningún precio ha cambiado no se reescribe el archivo: así no hay commit inútil.
if (previous && JSON.stringify(previous.quotes) === JSON.stringify(quotes)) {
  console.log('Sin cambios.');
} else {
  const file: PricesFile = { version: 1, generatedAt: new Date().toISOString(), quotes };
  await writeFile(out, JSON.stringify(file, null, 2) + '\n');
  console.log(`Actualizados ${updated} de ${catalog.length}.`);
}
