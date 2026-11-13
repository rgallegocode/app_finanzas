/**
 * Respuesta táctil y sonora al guardar (al estilo de las apps de entreno): una vibración muy corta
 * y un "pop" suave. Todo es opcional y falla en silencio: si el navegador no lo soporta, no pasa nada.
 *
 * - Android/Chrome: navigator.vibrate.
 * - iOS (Safari no implementa vibrate): desde iOS 18, pulsar un <input type="checkbox" switch>
 *   produce un toque háptico del sistema; lo simulamos con un interruptor oculto.
 * - Sonido: generado con WebAudio, sin archivos que descargar.
 *
 * Debe llamarse de forma síncrona dentro del gesto del usuario (el clic en Guardar), antes de
 * cualquier `await`: si no, iOS bloquea tanto el audio como el háptico.
 */

const PREF_KEY = 'finanzas.feedback';

export function feedbackEnabled(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setFeedbackEnabled(on: boolean): void {
  try {
    localStorage.setItem(PREF_KEY, on ? 'on' : 'off');
  } catch {
    /* sin almacenamiento: la preferencia dura lo que la sesión */
  }
}

let iosSwitch: HTMLLabelElement | null = null;

function iosHaptic() {
  if (!iosSwitch) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;left:-9px';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export function haptic(): void {
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(12);
    else iosHaptic();
  } catch {
    /* sin háptica */
  }
}

let audio: AudioContext | null = null;

/** "Pop" de ~70 ms: un seno que sube de tono con una envolvente muy rápida. */
export function tick(): void {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === 'suspended') void audio.resume();
    const t0 = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t0);
    osc.frequency.exponentialRampToValueAtTime(1320, t0 + 0.05);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
    osc.connect(gain).connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + 0.08);
  } catch {
    /* sin audio */
  }
}

export function successFeedback(): void {
  if (!feedbackEnabled()) return;
  haptic();
  tick();
}
