import { ArrowLeft, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../app/config';
import { back, navigate, ROUTES } from '../app/router';
import { useSession } from '../app/session';
import { SyncIndicator } from './SyncIndicator';

export function TopBar({
  title,
  showBack = false,
  children,
}: {
  title?: string;
  showBack?: boolean;
  children?: ReactNode;
}) {
  const { mode } = useSession();
  return (
    <header className="topbar">
      <div className="topbar-row">
        {showBack ? (
          <button
            type="button"
            className="icon-btn"
            aria-label={t('common.back')}
            onClick={() => back()}
          >
            <ArrowLeft aria-hidden />
          </button>
        ) : null}
        {title ? (
          <h1 className="topbar-title">{title}</h1>
        ) : (
          <div className="topbar-center">{children}</div>
        )}
        <div className="topbar-actions">
          {mode === 'account' && <SyncIndicator />}
          {!showBack && (
            <button
              type="button"
              className="icon-btn"
              aria-label={t('common.settings')}
              onClick={() => navigate(ROUTES.settings)}
            >
              <Settings aria-hidden />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
