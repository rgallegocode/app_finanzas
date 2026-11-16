/**
 * Inicio de sesión 100 % en el navegador con Google Identity Services (token client).
 * No hay servidor: Google entrega un access token de 1 hora directamente a la página.
 * Scope drive.file: la app solo ve los archivos que ella misma ha creado.
 */

export const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GIS_SRC = 'https://accounts.google.com/gsi/client';
const TOKEN_KEY = 'finanzas.token';
const HINT_KEY = 'finanzas.loginHint';
/** Renovamos con 2 minutos de margen. */
const EXPIRY_MARGIN_MS = 2 * 60 * 1000;

export const clientId: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
export const isGoogleConfigured = () => clientId.trim() !== '';

interface StoredToken {
  accessToken: string;
  expiresAt: number;
}

export class AuthRequiredError extends Error {
  constructor(message = 'auth-required') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

export class ScopeDeniedError extends Error {
  constructor() {
    super('scope-denied');
    this.name = 'ScopeDeniedError';
  }
}

function readToken(): StoredToken | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as StoredToken) : null;
  } catch {
    return null;
  }
}

function writeToken(t: StoredToken | null) {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, JSON.stringify(t));
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* almacenamiento no disponible */
  }
}

export function setLoginHint(email: string) {
  try {
    localStorage.setItem(HINT_KEY, email);
  } catch {
    /* noop */
  }
}

function loginHint(): string | undefined {
  try {
    return localStorage.getItem(HINT_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

let gisPromise: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if (typeof google !== 'undefined' && google.accounts?.oauth2) return Promise.resolve();
  gisPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = GIS_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gisPromise = null;
      reject(new Error('gis-load-failed'));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
}

/** Carga el script de Google con antelación para que el popup se abra dentro del gesto del usuario. */
export function preloadGis(): void {
  if (isGoogleConfigured()) void loadGis().catch(() => undefined);
}

function request(prompt: '' | 'none' | 'consent' | 'select_account'): Promise<StoredToken> {
  return new Promise((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (res) => {
        if (res.error) return reject(new AuthRequiredError(res.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(res, SCOPE))
          return reject(new ScopeDeniedError());
        const token = {
          accessToken: res.access_token,
          expiresAt: Date.now() + res.expires_in * 1000,
        };
        writeToken(token);
        resolve(token);
      },
      error_callback: (err) => reject(new AuthRequiredError(err.type)),
    });
    client.requestAccessToken({ prompt, login_hint: loginHint() });
  });
}

/** Inicio de sesión interactivo (debe llamarse desde un clic). */
export async function signInInteractive(): Promise<void> {
  await loadGis();
  await request('');
}

let renewing: Promise<StoredToken> | null = null;

/**
 * Devuelve un token válido. Si caducó, intenta renovarlo en silencio (sin interacción).
 * Si Google necesita que el usuario intervenga, lanza AuthRequiredError y la UI muestra
 * "Volver a conectar".
 */
export async function getAccessToken(): Promise<string> {
  const t = readToken();
  if (t && t.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return t.accessToken;
  if (!isGoogleConfigured()) throw new AuthRequiredError('not-configured');
  renewing ??= loadGis()
    .then(() => request('none'))
    .finally(() => (renewing = null));
  return (await renewing).accessToken;
}

/** Con menos de 10 minutos de vida, el token se renueva en cuanto toques la pantalla. */
const RENEW_AHEAD_MS = 10 * 60 * 1000;
let lastGestureRenewal = 0;

/**
 * Renueva el token si falta o está a punto de caducar. Debe llamarse dentro de un toque: así el
 * navegador deja a Google abrir su ventana (sin preguntar nada si ya diste permiso) y no hace
 * falta pulsar «Volver a conectar». Devuelve null si no hacía falta o se intentó hace poco.
 */
export function renewInGesture(): Promise<void> | null {
  if (!isGoogleConfigured() || typeof google === 'undefined' || !google.accounts?.oauth2) {
    return null;
  }
  const t = readToken();
  if (t && t.expiresAt - RENEW_AHEAD_MS > Date.now()) return null;
  if (renewing || Date.now() - lastGestureRenewal < 60 * 1000) return null;
  lastGestureRenewal = Date.now();
  // request() pide el token de forma síncrona, todavía dentro del gesto.
  renewing = request('none').finally(() => (renewing = null));
  return renewing.then(() => undefined);
}

/** El token actual dejó de valer (401): lo olvidamos para forzar la renovación. */
export function invalidateToken(): void {
  writeToken(null);
}

export function hasSession(): boolean {
  return readToken() !== null;
}

export function signOut(): void {
  writeToken(null);
}
