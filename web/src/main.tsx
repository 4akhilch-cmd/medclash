import { reloadNeeded } from './hashNav';
import { whenFirstResultReady } from './firstResult';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { CrashGuard } from './components/CrashGuard';
import { detectDefaultCountry } from './country';
import { initThemeFromStorage } from './hooks/useTheme';
import { bootWorkerClient } from './workerClient';
import './look/tokens.css';
import './styles.css';
import './look/theme.css';

initThemeFromStorage();

// Start loading Relate WASM and the active country pack immediately instead of waiting for React mount.
if (typeof window !== 'undefined' && typeof Worker !== 'undefined') {
  void bootWorkerClient(detectDefaultCountry()).catch(() => {
    // Surfaced by useEngineBoot inside React.
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashGuard>
      <App />
    </CrashGuard>
  </StrictMode>
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  // Offline caching fetches several MB, so it waits until the first result is on screen.
  whenFirstResultReady(() => {
    void navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .catch(() => {
        // ignore SW registration errors in restricted contexts
      });
  });
}

// A case link pasted into an open tab only changes the hash. A new cabinet is swapped in live;
// another country or person needs the page loaded afresh.
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', (e) => {
    const hashOf = (url: string) => url.slice(url.indexOf('#') === -1 ? url.length : url.indexOf('#'));
    if (reloadNeeded(hashOf(e.oldURL), hashOf(e.newURL), detectDefaultCountry())) window.location.reload();
  });
}
