import { useSyncExternalStore } from 'react';
import { t } from '../app/config';

/**
 * Instalar la app en la pantalla de inicio.
 *
 * - iOS/iPadOS: no hay botón de instalar ni evento; solo se puede explicar el gesto
 *   (Compartir → «Añadir a pantalla de inicio»). Además, instalada, Safari no borra sus datos
 *   locales tras 7 días sin abrirla, que es lo que más importa en una app que guarda todo aquí.
 * - Android/Chromium: el navegador lanza `beforeinstallprompt`; lo guardamos para mostrar
 *   nuestro propio botón «Instalar».
 * - Ya instalada (abierta en modo standalone): no se muestra nada.
 */

const DISMISS_KEY = 'finanzas.installDismissed';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** iPhone/iPod → 'iphone'; iPad (que desde iPadOS 13 se presenta como Mac) → 'ipad'. */
export function iosDevice(ua: string, maxTouchPoints: number): 'iphone' | 'ipad' | null {
  if (/iPad/.test(ua)) return 'ipad';
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/Macintosh/.test(ua) && maxTouchPoints > 1) return 'ipad';
  return null;
}

function matches(query: string): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}

export function isStandalone(): boolean {
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    matches('(display-mode: standalone)')
  );
}

let deferred: InstallPromptEvent | null = null;
let installed = false;
let dismissed = (() => {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
})();
let version = 0;
const listeners = new Set<() => void>();
const notify = () => {
  version++;
  listeners.forEach((fn) => fn());
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Sin preventDefault Chrome mostraría su propia barra; preferimos nuestra tarjeta.
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    notify();
  });
}

export interface InstallState {
  /** Qué instrucciones enseñar: pasos de Safari ('iphone'/'ipad'), botón ('prompt') o nada. */
  kind: 'iphone' | 'ipad' | 'prompt' | null;
  /** La persona cerró la tarjeta de Inicio (la entrada de Ajustes sigue disponible). */
  dismissed: boolean;
}

function readState(): InstallState {
  if (installed || isStandalone()) return { kind: null, dismissed };
  const ios = iosDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  if (ios) return { kind: ios, dismissed };
  // Chrome de escritorio también ofrece instalar, pero el aviso es para móviles y tablets.
  return { kind: deferred && matches('(pointer: coarse)') ? 'prompt' : null, dismissed };
}

let cached: { version: number; state: InstallState } | null = null;
function snapshot(): InstallState {
  if (cached?.version !== version) cached = { version, state: readState() };
  return cached.state;
}

export function useInstall(): InstallState {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, snapshot);
}

export function installTitle(kind: InstallState['kind']): string {
  return kind === 'iphone'
    ? t('install.titleIphone')
    : kind === 'ipad'
      ? t('install.titleIpad')
      : t('install.title');
}

/** Muestra el diálogo de instalación del navegador (Android/Chromium). */
export async function promptInstall(): Promise<void> {
  const e = deferred;
  if (!e) return;
  deferred = null;
  notify();
  try {
    await e.prompt();
    if ((await e.userChoice).outcome === 'accepted') installed = true;
  } catch {
    /* el navegador lo rechazó: no hay más que hacer */
  }
  notify();
}

export function dismissInstall(): void {
  dismissed = true;
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    /* sin almacenamiento: vuelve a salir la próxima vez */
  }
  notify();
}

/** Solo para tests: vuelve a leer la preferencia guardada. */
export function resetInstallForTests(): void {
  try {
    dismissed = localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    dismissed = false;
  }
  deferred = null;
  installed = false;
  notify();
}
