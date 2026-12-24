import { PLANS } from '../domain/plans';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';

/** New here: nothing logged and no plan picked yet. */
export const needsPlan = (ctx: Ctx) => !ctx.store.data.settings.begun && ctx.store.data.sessions.length === 0;

/** The first screen: one tap picks the plan. Undo brings it back. */
export function openPlans(ctx: Ctx): void {
  const { store } = ctx;
  const pick = (p: (typeof PLANS)[number]) => {
    const old = { program: store.data.program, settings: store.data.settings };
    void store.setProgram(p.program());
    void store.setSettings({ ...old.settings, perWeek: p.perWeek, begun: true });
    root.remove();
    // Own days are empty, so that starts where exercises are added.
    location.hash = p.id === 'own' ? '#/program' : '#/';
    ctx.rerender();
    window.scrollTo(0, 0);
    const el = h('div.toast.undo', { role: 'status' }, h('span', null, p.name), h('button', { type: 'button', onclick: () => {
      el.remove();
      void store.setProgram(old.program);
      void store.setSettings(old.settings);
      location.hash = '#/';
      ctx.rerender();
      openPlans(ctx);
    } }, 'Undo'));
    document.body.append(el);
    setTimeout(() => el.remove(), 6000);
    document.addEventListener('click', (e) => { if (!el.contains(e.target as Node)) el.remove(); }, { once: true, capture: true });
  };
  const root = h('div.focus.plan-pick', { role: 'dialog', 'aria-label': 'Pick your plan' },
    h('p.overline', null, 'Simple Gym Log'),
    h('h1', null, 'How do you train?'),
    h('p.muted', null, 'Tap the one you do. You can change every exercise.'),
    h('div.plan-list', null, PLANS.map((p) => h('button.plan-row', { type: 'button', onclick: () => pick(p) },
      h('span', null, h('b', null, p.name), h('small', null, p.how)), icon('chevron', 22)))));
  document.body.append(root);
}
