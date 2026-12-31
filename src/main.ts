import { openInstall } from './ui/install';
import { needsPlan, openPlans } from './ui/plan';
import './style.css';
import { setupBack } from './lib/back';
import { setupSheets } from './lib/sheets';
import { setupPwa } from './pwa';
import { requestPersistentStorage } from './storage';
import { activeSession } from './domain/today';
import { ScreenAwake, type WakeLockApi } from './lib/wakeLock';
import { Store } from './store';
import { h } from './ui/h';
import { icon } from './ui/icons';
import { renderHistory } from './ui/history';
import { renderProgress } from './ui/progress';
import { renderProgram } from './ui/program';
import { RestTimerBar } from './ui/restTimer';
import { renderSettings } from './ui/settings';
import { renderToday, type Ctx } from './ui/today';

type Route = 'today' | 'history' | 'progress' | 'program' | 'settings';
const ROUTES: { id: Route; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'history', label: 'History' },
  { id: 'progress', label: 'Progress' },
  { id: 'program', label: 'Program' },
  { id: 'settings', label: 'Settings' },
];

const root = document.querySelector<HTMLDivElement>('#app')!;
const toastEl = h('div.toast', { role: 'status', 'aria-live': 'polite', hidden: true });
let toastTimer = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toastEl.hidden = true), 3000);
}

/** '#/history/abc' → ['history', 'abc'] */
const route = (): [Route, string | undefined] => {
  const [r, arg] = location.hash.replace(/^#\/?/, '').split('/');
  return [(ROUTES.some((x) => x.id === r) ? r : 'today') as Route, arg];
};

async function boot() {
  let store: Store;
  try {
    store = await Store.open((e) => {
      console.error(e);
      toast('Could not save! Back up from Settings now.');
    });
  } catch (e) {
    console.error(e);
    root.replaceChildren(h('main.screen', null, h('h1', null, 'Simple Gym Log'), h('p', null, 'Storage could not be opened. Close and reopen the app.')));
    return;
  }

  const timer = new RestTimerBar();
  const view = h('div.view');
  const tabs = h('nav.tabbar', null, ROUTES.map((r) => h('a.tab', { href: `#/${r.id === 'today' ? '' : r.id}`, 'data-route': r.id }, icon(r.id, 22), h('span', null, r.label))));
  // iOS allows audio only from a tap, and pauses it after calls and app switches: unlock on every touch.
  document.addEventListener('pointerdown', () => timer.unlockAudio());

  // Keep the screen on while a workout is in progress, so no unlock between sets.
  const awake = new ScreenAwake((navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock, () => document.visibilityState === 'visible');
  const syncAwake = () => awake.want(activeSession(store.data.sessions, Date.now()) !== null);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncAwake();
      awake.resume();
    }
  });

  const ctx: Ctx = { store, timer, toast, rerender: () => render() };
  function render() {
    const [r, arg] = route();
    const screen =
      r === 'history' ? renderHistory(ctx, arg)
      : r === 'progress' ? renderProgress(ctx, arg)
      : r === 'program' ? renderProgram(ctx)
      : r === 'settings' ? renderSettings(ctx)
      : renderToday(ctx);
    view.replaceChildren(screen);
    syncAwake();
    for (const t of tabs.querySelectorAll<HTMLElement>('.tab')) {
      t.classList.toggle('on', t.dataset.route === r);
      if (t.dataset.route === r) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    }
  }
  window.addEventListener('hashchange', () => {
    render();
    window.scrollTo(0, 0);
  });

  root.replaceChildren(view, h('div.bottom', null, timer.el, tabs), toastEl);
  render();
  if (needsPlan(ctx)) openInstall(() => openPlans(ctx));
  if (/Android/i.test(navigator.userAgent)) setupBack();
  setupSheets();
  setupPwa(() => {});
  void requestPersistentStorage();
}

void boot();
