import { defaultData } from '../domain/defaults';
import { h } from './h';
import { icon } from './icons';
import { HINT_KEY } from './spin';
import type { Ctx } from './today';

/** Everything on this phone back to how a new person gets it, then the first screen. */
async function wipe(ctx: Ctx): Promise<void> {
  await ctx.store.replaceAll(defaultData());
  ctx.timer.stop();
  // Only our own keys: other pages on the same address may have theirs.
  for (const k of Object.keys(localStorage)) if (k.startsWith('gym-log') || k === HINT_KEY) localStorage.removeItem(k);
  history.replaceState(null, '', location.pathname);
  location.reload();
}

/** Says what goes, offers a backup, and only then deletes. */
export function openStartOver(ctx: Ctx, backUp: () => Promise<void>): void {
  const { data } = ctx.store;
  const n = data.sessions.length;
  const close = () => { root.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const del = h<HTMLButtonElement>('button.fx-cta.delete', {
    type: 'button',
    onclick: () => {
      del.disabled = true;
      wipe(ctx).catch((e) => {
        console.error(e);
        del.disabled = false;
        ctx.toast('Could not delete. Nothing was changed.');
      });
    },
  }, 'Delete everything');
  const root = h('div.focus.start-over', { role: 'dialog', 'aria-label': 'Start over' },
    h('div.fx-bar', null, h('button.round', { type: 'button', 'aria-label': 'Close', 'data-back': true, onclick: close }, icon('x', 22))),
    h('h1', null, 'Start over?'),
    h('p.muted', null, 'Deleted from this phone, for good:'),
    h('ul.goes', null, [`${n} workout${n === 1 ? '' : 's'}`, 'Your program and own days', 'Your weight log', 'All settings'].map((x) => h('li', null, x))),
    h('button.secondary.wide', { type: 'button', onclick: () => void backUp() }, 'Back up first'),
    h('div.hurt-cta', null, del));
  document.addEventListener('keydown', esc);
  document.body.append(root);
}
