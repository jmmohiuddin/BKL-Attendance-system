import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';
import { isStationPath, registerStationServiceWorker } from './app/pwa.ts';
import { applyDocumentLocale, initialLocale } from './shared/i18n/index.ts';

// Set <html lang> before the first paint so Bangla shaping and screen readers are right (UX-027).
applyDocumentLocale(isStationPath(window.location.pathname) ? 'bn' : initialLocale());

if (isStationPath(window.location.pathname)) {
  registerStationServiceWorker().catch((e: unknown) =>
    console.error('Service worker setup failed', e),
  );
}

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
