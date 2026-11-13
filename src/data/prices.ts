import { PRICES_URL } from '../app/config';
import { parsePricesFile, type PricesFile } from '../lib/prices';
import type { FinanzasDB } from './db';

/**
 * Precios de mercado. No van a la Google Sheet: los publica el workflow `prices.yml` en la rama
 * `precios` del repositorio y aquí se descargan y se guardan en IndexedDB (meta) para tenerlos
 * también sin conexión. Es un archivo público y anónimo: no se envía nada del usuario.
 */
export const PRICES_META_KEY = 'prices';

const MIN_INTERVAL_MS = 10 * 60 * 1000;
let lastAttempt = 0;

/** Descarga precios.json si hace más de 10 minutos del último intento. Nunca lanza errores. */
export async function refreshPrices(db: FinanzasDB, force = false): Promise<void> {
  if (!force && Date.now() - lastAttempt < MIN_INTERVAL_MS) return;
  lastAttempt = Date.now();
  try {
    const res = await fetch(PRICES_URL, { cache: 'no-cache' });
    if (!res.ok) return;
    const file = parsePricesFile(await res.json());
    if (file) await db.meta.put({ key: PRICES_META_KEY, value: file });
  } catch {
    /* sin conexión: se usan los últimos precios guardados */
  }
}

export async function storedPrices(db: FinanzasDB): Promise<PricesFile | null> {
  return ((await db.meta.get(PRICES_META_KEY))?.value as PricesFile | undefined) ?? null;
}
