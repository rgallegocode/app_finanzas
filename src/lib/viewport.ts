/**
 * Teclado en pantalla. En iOS (y en Chrome Android por defecto) el teclado no encoge la página:
 * tapa lo que hay abajo. Publicamos en CSS cuánto tapa (`--kb-inset`) y la altura visible
 * (`--vvh`) para que las hojas inferiores y el botón Guardar queden justo encima del teclado.
 */
export function trackKeyboard(): () => void {
  const vv = window.visualViewport;
  if (!vv) return () => undefined;
  const root = document.documentElement;
  const update = () => {
    // Con zoom de pellizco las medidas no son del teclado: no movemos nada.
    const zoomed = Math.abs(vv.scale - 1) > 0.01;
    const covered = zoomed ? 0 : window.innerHeight - vv.height - vv.offsetTop;
    // Menos de 80 px es la barra del navegador apareciendo o desapareciendo, no el teclado.
    const inset = covered > 80 ? Math.round(covered) : 0;
    root.style.setProperty('--kb-inset', `${inset}px`);
    root.style.setProperty('--vvh', `${Math.round(zoomed ? window.innerHeight : vv.height)}px`);
    root.classList.toggle('keyboard-open', inset > 0);
  };
  update();
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  return () => {
    vv.removeEventListener('resize', update);
    vv.removeEventListener('scroll', update);
  };
}
