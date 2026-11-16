import { Cloud, CloudAlert, CloudOff, CloudUpload, RefreshCw } from 'lucide-react';
import { t } from '../app/config';
import { useSyncState } from '../app/data';
import { useSession } from '../app/session';
import { useToast } from '../app/toast';

/** Estado discreto como icono de nube; al pulsarlo se explica el estado y se reintenta. */
export function SyncIndicator() {
  const { engine, reconnect } = useSession();
  const state = useSyncState(engine);
  const toast = useToast();
  if (!engine) return null;

  if (state.status === 'needsAuth') {
    return (
      <button
        type="button"
        className="icon-btn sync-reconnect"
        title={t('sync.reconnect')}
        aria-label={t('sync.reconnect')}
        onClick={() => reconnect().catch(() => toast(t('sync.reconnectFailed')))}
      >
        <RefreshCw size={20} aria-hidden />
      </button>
    );
  }

  let Icon = Cloud;
  let label = t('sync.synced');
  let cls = 'ok';
  if (state.status === 'offline') {
    Icon = CloudOff;
    label = state.pending > 0 ? t('sync.offlinePending', { n: state.pending }) : t('sync.offline');
    cls = 'muted';
  } else if (state.status === 'error') {
    Icon = CloudAlert;
    label = t('sync.error');
    cls = 'warn';
  } else if (state.pending > 0 || state.status === 'syncing') {
    Icon = state.status === 'syncing' ? RefreshCw : CloudUpload;
    label = state.pending > 0 ? t('sync.pending', { n: state.pending }) : t('sync.syncing');
    // Cambios pendientes: aviso en terracota; sincronizando sin pendientes: discreto.
    cls = state.pending > 0 ? 'warn' : 'muted';
  } else if (state.status === 'idle') {
    label = t('sync.syncing');
    cls = 'muted';
  }

  return (
    <button
      type="button"
      className={`icon-btn sync-${cls}`}
      title={state.error ?? label}
      onClick={() => {
        toast(state.error ? `${label}: ${state.error}` : label);
        void engine.sync();
      }}
      aria-label={`${label}. ${t('sync.retry')}`}
    >
      <Icon size={20} aria-hidden className={state.status === 'syncing' ? 'spin' : undefined} />
    </button>
  );
}
