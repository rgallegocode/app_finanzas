import { Check, Download, Share, SquarePlus, X } from 'lucide-react';
import { t } from '../app/config';
import { dismissInstall, installTitle, promptInstall, useInstall } from '../lib/install';

/** Pasos de Safari para añadir la app a la pantalla de inicio. */
export function InstallSteps() {
  return (
    <ol className="install-steps">
      <li>
        <Share size={18} aria-hidden />
        <span>{t('install.step1')}</span>
      </li>
      <li>
        <SquarePlus size={18} aria-hidden />
        <span>{t('install.step2')}</span>
      </li>
      <li>
        <Check size={18} aria-hidden />
        <span>{t('install.step3')}</span>
      </li>
    </ol>
  );
}

/**
 * Tarjeta de Inicio: solo en iPhone/iPad (pasos de Safari) o en móviles Android con el
 * instalador del navegador disponible, nunca si ya está instalada, y se puede cerrar para siempre.
 */
export function InstallCard() {
  const { kind, dismissed } = useInstall();
  if (!kind || dismissed) return null;
  return (
    <section className="card install-card" aria-labelledby="install-title">
      <div className="install-head">
        <h2 id="install-title" className="install-title">
          {installTitle(kind)}
        </h2>
        <button
          type="button"
          className="icon-btn small"
          aria-label={t('install.dismiss')}
          onClick={dismissInstall}
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      <p className="hint">{kind === 'prompt' ? t('install.whyAndroid') : t('install.whyIos')}</p>
      {kind === 'prompt' ? (
        <button type="button" className="btn btn-primary" onClick={() => void promptInstall()}>
          <Download size={18} aria-hidden /> {t('install.button')}
        </button>
      ) : (
        <InstallSteps />
      )}
    </section>
  );
}
