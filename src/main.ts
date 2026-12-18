import './style.css';
import { formatDayMonth } from './lib/dates';
import { setupPwa } from './pwa';
import { requestPersistentStorage } from './storage';

const app = document.querySelector<HTMLDivElement>('#app')!;

app.innerHTML = `
  <main class="shell">
    <h1>Gym Log</h1>
    <p class="muted">Today · ${formatDayMonth(new Date())}</p>
    <p class="muted">Phase 1 shell. Logging arrives in phase 3.</p>
    <ul class="status">
      <li>Offline: <span id="offline">checking…</span></li>
      <li>Storage: <span id="storage">checking…</span></li>
    </ul>
  </main>
`;

const offlineEl = app.querySelector('#offline')!;
const storageEl = app.querySelector('#storage')!;

if (navigator.serviceWorker?.controller) offlineEl.textContent = 'ready';
setupPwa(() => (offlineEl.textContent = 'ready'));

requestPersistentStorage().then((s) => {
  storageEl.textContent =
    s === 'persisted' ? 'persistent' : s === 'not-persisted' ? 'best effort (back up regularly)' : 'unknown';
});
