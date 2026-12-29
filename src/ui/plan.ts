import { PLANS, isNew, ownDays, planName, planOf, programFor, programFromDays, switchPlan, type OwnDay, type PlanId } from '../domain/plans';
import type { Program } from '../domain/types';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';

/** New here: nothing logged and no plan picked yet. */
export const needsPlan = (ctx: Ctx) => isNew(ctx.store.data);

/** Switch to a program and show it, with Undo. */
function use(ctx: Ctx, program: Program, route: '#/' | '#/program'): void {
  const { store } = ctx;
  const old = { program: store.data.program, settings: store.data.settings };
  const wasNew = needsPlan(ctx);
  const next = switchPlan(store.data, program);
  const put = (x: typeof old, to: string) => {
    void store.setProgram(x.program);
    void store.setSettings(x.settings);
    location.hash = to;
    ctx.rerender();
    window.scrollTo(0, 0);
  };
  put(next, route);
  const el = h('div.toast.undo', { role: 'status' }, h('span', null, planName(program)), h('button', { type: 'button', onclick: () => {
    el.remove();
    put(old, wasNew ? '#/' : '#/program');
    if (wasNew) openPlans(ctx);
  } }, 'Undo'));
  document.body.append(el);
  setTimeout(() => el.remove(), 6000);
  // Undo restores the plan as it was, so it must go once something else is done.
  document.addEventListener('click', (e) => { if (!el.contains(e.target as Node)) el.remove(); }, { once: true, capture: true });
}

/** The first screen: one tap picks the plan. */
export function openPlans(ctx: Ctx): void {
  const pick = (id: PlanId) => {
    const p = programFor(id, ctx.store.data);
    if (!p) return openDays(ctx, () => root.remove());
    root.remove();
    use(ctx, p, '#/');
  };
  const root = h('div.focus.plan-pick', { role: 'dialog', 'aria-label': 'Pick your plan' },
    h('p.overline', null, 'Simple Gym Log'),
    h('h1', null, 'How do you train?'),
    h('p.muted', null, 'Tap the one you do. You can change every exercise.'),
    h('div.plan-list', null, PLANS.map((p) => h('button.plan-row', { type: 'button', onclick: () => pick(p.id) },
      h('span', null, h('b', null, p.name), h('small', null, p.how)), icon('chevron', 22)))));
  document.body.append(root);
}

/** The same list from Program, with the plan in use ticked. */
export function openChangePlan(ctx: Ctx): void {
  const { data } = ctx.store;
  const now = planOf(data.program);
  const close = () => { wrap.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const pick = (id: PlanId) => {
    close();
    if (id === now) return id === 'own' ? openDays(ctx, () => {}) : undefined;
    const p = programFor(id, data);
    if (p) use(ctx, p, '#/program');
    else openDays(ctx, () => {});
  };
  const wrap = h('div.sheet-back', { onclick: (e: Event) => { if (e.target === wrap) close(); } },
    h('div.sheet', { role: 'dialog', 'aria-label': 'Change plan' },
      h('h2', null, 'Change plan'),
      h('p.muted.small', null, 'Your workouts stay in History. Your old plan is kept, so you can switch back.'),
      h('div.plan-list', null, PLANS.map((p) => h(p.id === now ? 'button.plan-row.now' : 'button.plan-row', { type: 'button', onclick: () => pick(p.id) },
        h('span', null, h('b', null, p.name), h('small', null, p.id !== now ? p.how : now === 'own' ? 'Your plan now. Tap to change the days' : 'Your plan now')),
        icon(p.id === now ? 'check' : 'chevron', 22)))),
      h('button.ghost.wide', { type: 'button', 'data-back': true, onclick: close }, 'Cancel')));
  document.addEventListener('keydown', esc);
  document.body.append(wrap);
}

const READY = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Abs', 'Push', 'Pull', 'Upper', 'Lower', 'Full body'];
const MAX_DAYS = 9;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Own days: tap names in the order you train. Also to change them later; days that stay keep their exercises. */
function openDays(ctx: Ctx, done: () => void): void {
  const { store } = ctx;
  const from = planOf(store.data.program) === 'own' ? store.data.program : null;
  const before = from ? ownDays(from) : [];
  const names = [...READY, ...before.map((d) => d.name).filter((n) => !READY.some((r) => same(r, n)))];
  let list: OwnDay[] = [...before];
  let typing = false;
  const close = () => { root.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };

  const toggle = (name: string) => {
    if (list.some((d) => same(d.name, name))) list = list.filter((d) => !same(d.name, name));
    else if (list.length >= MAX_DAYS) return ctx.toast(`${MAX_DAYS} days at most`);
    // Taken off and put back: it is still the same day.
    else list = [...list, before.find((d) => same(d.name, name)) ?? { name }];
    draw();
  };
  const save = () => {
    const gone = before.filter((d) => !list.some((x) => x.id === d.id) && from!.days[d.id!].length > 0);
    if (gone.length && !confirm(`Remove ${gone.map((d) => d.name).join(' and ')} with ${gone.length > 1 ? 'their' : 'its'} exercises? Past workouts stay.`)) return;
    close();
    done();
    use(ctx, programFromDays(list, from, store.data.sessions), '#/program');
  };
  const input = h<HTMLInputElement>('input.text', { type: 'text', placeholder: 'Day name', maxLength: 20, autocomplete: 'off', 'aria-label': 'Day name', enterKeyHint: 'done' });
  const other = h('form.row.day-type', {
    onsubmit: (e: Event) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) return input.focus();
      const known = names.find((n) => same(n, name));
      if (!known) names.push(name);
      typing = false;
      input.value = '';
      if (known && list.some((d) => same(d.name, known))) return draw();
      toggle(known ?? name);
    },
  }, input, h('button.primary', { type: 'submit' }, 'Add'));
  const chips = h('div.day-chips');
  const order = h('p.day-order', { 'aria-live': 'polite' });
  const cta = h<HTMLButtonElement>('button.primary.fx-cta', { type: 'button', onclick: save }, before.length ? 'Save' : 'Next: exercises');
  const draw = () => {
    chips.replaceChildren(...names.map((name) => {
      const n = list.findIndex((d) => same(d.name, name)) + 1;
      return h(n ? 'button.day-chip.on' : 'button.day-chip', { type: 'button', 'aria-pressed': String(n > 0), onclick: () => toggle(name) }, n ? h('i', null, n) : null, name);
    }), h('button.day-chip.day-other', { type: 'button', onclick: () => { typing = true; draw(); input.focus(); } }, icon('plus', 16), 'Other'));
    other.hidden = !typing;
    order.textContent = list.map((d) => d.name).join(' → ');
    cta.disabled = !list.length;
  };
  const root = h('div.focus.plan-pick.own-days', { role: 'dialog', 'aria-label': 'Your days' },
    h('div.fx-bar', null, h('button.round', { type: 'button', 'aria-label': 'Back', 'data-back': true, onclick: close }, icon('back', 22))),
    h('h1', null, 'What are your days?'), h('p.muted', null, 'Tap them in the order you train.'),
    chips, other, order, h('div.hurt-cta', null, cta));
  draw();
  document.addEventListener('keydown', esc);
  document.body.append(root);
}
