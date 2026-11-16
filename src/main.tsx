import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { SessionProvider } from './app/session';
import { ToastProvider } from './app/toast';
import { trackKeyboard } from './lib/viewport';
// Fuentes alojadas en la app (sin peticiones a terceros y disponibles sin conexión).
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/newsreader/latin-500.css';
import '@fontsource/newsreader/latin-600.css';
import './styles.css';

registerSW({ immediate: true });
trackKeyboard();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </SessionProvider>
  </StrictMode>,
);
