import { MAX_DAYS, PLANS, addDay, baseName, daysOf, dropDay, isNew, planName, planOf, programFor, programFromDays, switchPlan, type OwnDay, type PlanId } from '../domain/plans';
import type { Program } from '../domain/types';
import { dayName, readyName } from './format';
import { ignoreSecondTap } from '../lib/doubleTap';
import { h } from './h';
import { icon } from './icons';
import { showDay } from './program';
import { movableRows } from './rows';
import type { Ctx } from './today';

/** New here: nothing logged and no plan picked yet. */
export const needsPlan = (ctx: Ctx) => isNew(ctx.store.data);

/** Switch to a program and show it, with Undo. */
function use(ctx: Ctx, program: Program, route: '#/' | '#/program', said = planName(program)): void {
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
  const el = h('div.toast.undo', { role: 'status' }, h('span', null, said), h('button', { type: 'button', onclick: () => {
    el.remove();
    put(old, wasNew ? '#/' : '#/program');
    if (wasNew) openPlans(ctx);
  } }, 'Undo'));
  document.body.append(el);
  setTimeout(() => el.remove(), 6000);
  // Undo restores the plan as it was, so it must go once something else is done.
  document.addEventListener('click', (e) => { if (!el.contains(e.target as Node)) el.remove(); }, { once: true, capture: true });
}

/** The first screen: pick how you train, then set up the days. They start empty (owner, 30.12.2026). */
export function openPlans(ctx: Ctx): void {
  const pick = (id: PlanId) => {
    const p = programFor(id, ctx.store.data);
    if (!p) return openDays(ctx, id, () => root.remove());
    root.remove();
    use(ctx, p, '#/');
  };
  const root = h('div.focus.plan-pick', { role: 'dialog', 'aria-label': 'Pick your plan' },
    h('p.overline', null, 'Simple Gym Log'),
    h('h1', null, 'How do you train?'),
    h('p.muted', null, 'Tap the one you do. You add the exercises yourself.'),
    h('div.plan-list', null, PLANS.map((p) => h('button.plan-row', { type: 'button', onclick: (e: MouseEvent) => { ignoreSecondTap(e); pick(p.id); } },
      h('span', null, h('b', null, p.name), h('small', null, p.how)), icon('chevron', 22)))));
  document.body.append(root);
}

/** The days a plan starts with, without exercises. */
const startOf = (id: PlanId): OwnDay[] => {
  const ready = PLANS.find((p) => p.id === id)!.program?.();
  return ready ? daysOf(ready, readyName) : [];
};

/** The same list from Program, with the plan in use ticked. */
export function openChangePlan(ctx: Ctx): void {
  const { data } = ctx.store;
  const now = planOf(data.program);
  const close = () => { wrap.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const pick = (id: PlanId) => {
    close();
    if (id === now) return openEditDays(ctx);
    const p = programFor(id, data);
    if (p) use(ctx, p, '#/program');
    else openDays(ctx, id, () => {});
  };
  const wrap = h('div.sheet-back', { onclick: (e: Event) => { if (e.target === wrap) close(); } },
    h('div.sheet', { role: 'dialog', 'aria-label': 'Change plan' },
      h('h2', null, 'Change plan'),
      h('p.muted.small', null, 'Your workouts stay in History. Your old plan is kept, so you can switch back. A new one starts without exercises.'),
      h('div.plan-list', null, PLANS.map((p) => h(p.id === now ? 'button.plan-row.now' : 'button.plan-row', { type: 'button', onclick: (e: MouseEvent) => { ignoreSecondTap(e); pick(p.id); } },
        h('span', null, h('b', null, p.name), h('small', null, p.id !== now ? p.how : 'Your plan now. Tap to change the days')),
        icon(p.id === now ? 'check' : 'chevron', 22)))),
      h('button.ghost.wide', { type: 'button', 'data-back': true, onclick: close }, 'Cancel')));
  document.addEventListener('keydown', esc);
  document.body.append(wrap);
}

const READY = ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full body', 'Chest', 'Back', 'Shoulders', 'Arms', 'Abs'];

/** The days of the plan in use: add, rename, remove, put in order. */
export const openEditDays = (ctx: Ctx): void => openDays(ctx, null, () => {});

/** id: a new plan, with its days. null: change the days of the one in use; days that stay keep their exercises. */
function openDays(ctx: Ctx, id: PlanId | null, done: () => void): void {
  // Undo would change the program behind this screen.
  document.querySelectorAll('.toast.undo').forEach((x) => x.remove());
  const start = id && startOf(id);
  const { store } = ctx;
  const { program } = store.data;
  const before = start ?? daysOf(program, (d) => dayName(program, d));
  let list: OwnDay[] = before.map((d) => ({ ...d }));
  let choosing = !list.length;
  let typing = false;
  let renaming = -1;
  let oldName = '';
  const close = () => { root.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key !== 'Escape') return;
    if (renaming < 0 && !typing) return close();
    if (renaming >= 0) list[renaming] = { ...list[renaming], name: oldName };
    renaming = -1;
    typing = false;
    input.value = '';
    draw();
  };
  /** Done with renaming, however it ends. A name left empty is the old one again. */
  const settle = () => {
    if (renaming >= 0 && !list[renaming].name.trim()) list[renaming] = { ...list[renaming], name: oldName };
    renaming = -1;
  };

  const add = (name: string) => {
    settle();
    if (list.length >= MAX_DAYS) return ctx.toast(`${MAX_DAYS} days at most`);
    list = addDay(list, name, before);
    draw();
  };
  const save = () => {
    settle();
    // A name typed but not added yet.
    if (typing && input.value.trim()) {
      if (list.length >= MAX_DAYS) return ctx.toast(`${MAX_DAYS} days at most`);
      list = addDay(list, input.value, before);
      input.value = '';
      typing = false;
    }
    draw();
    const names = list.map((d) => d.name.trim().toLowerCase());
    const twice = list.find((_, i) => names.indexOf(names[i]) !== i);
    if (twice) return ctx.toast(`Two days are called ${twice.name.trim()}`);
    const from = start ? null : program;
    const gone = from ? before.filter((d) => !list.some((x) => x.id === d.id) && from.days[d.id!].length > 0) : [];
    if (gone.length && !confirm(`Remove ${gone.map((d) => d.name).join(' and ')} with ${gone.length > 1 ? 'their' : 'its'} exercises? Past workouts stay.`)) return;
    close();
    done();
    const next = programFromDays(list.map((d) => ({ ...d, name: d.name.trim() })), from, store.data.sessions, readyName, [program, ...Object.values(store.data.settings.kept)], id ?? planOf(program));
    // Where to go on: the first day that was just added.
    showDay(next.order.find((d) => start || !program.days[d]) ?? next.order[0]);
    use(ctx, next, '#/program', from ? 'Days changed' : undefined);
  };

  const input = h<HTMLInputElement>('input.text', { type: 'text', placeholder: 'Day name', maxLength: 20, autocomplete: 'off', 'aria-label': 'Day name', enterKeyHint: 'done', oninput: () => { cta.disabled = !list.length && !input.value.trim(); } });
  const other = h('form.row.day-type', {
    onsubmit: (e: Event) => {
      e.preventDefault();
      if (!input.value.trim()) return input.focus();
      if (list.length >= MAX_DAYS) return ctx.toast(`${MAX_DAYS} days at most`);
      const name = input.value;
      typing = false;
      input.value = '';
      add(name);
    },
  }, input, h('button.primary', { type: 'submit' }, 'Add'));

  const row = (d: OwnDay, i: number) => h('li', null, h('div.slot-row.day-row', null,
    i === renaming ? nameBox(i) : h('button.slot-main', { type: 'button', 'aria-label': `Rename ${d.name}`, onclick: () => { settle(); renaming = i; oldName = list[i].name; draw(); slot.querySelector('input')?.select(); } }, h('span.slot-name', null, d.name)),
    h('button.day-btn.more', { type: 'button', 'aria-label': `Another ${baseName(d.name)}`, onclick: () => { settle(); add(list[i].name); } }, icon('plus', 22)),
    h('button.day-btn', { type: 'button', 'aria-label': `Remove ${d.name}`, onclick: (e: MouseEvent) => { ignoreSecondTap(e); remove(i); } }, icon('x', 20)),
    h('span.grip', { 'aria-hidden': 'true' }, icon('grip', 22))));
  const nameBox = (i: number) => {
    const box = h<HTMLInputElement>('input.text', { type: 'text', value: list[i].name, maxLength: 20, autocomplete: 'off', 'aria-label': 'Day name', enterKeyHint: 'done', oninput: () => { list[i] = { ...list[i], name: box.value }; } });
    return h('form.day-rename', { onsubmit: (e: Event) => { e.preventDefault(); settle(); draw(); } }, box);
  };
  const remove = (i: number) => { settle(); list = dropDay(list, i, before); if (!list.length) choosing = true; draw(); };

  const slot = h('div');
  const chips = h('div.day-chips');
  const cta = h<HTMLButtonElement>('button.primary.fx-cta', { type: 'button', onclick: save }, 'Done');
  const more = h('button.dashed.wide.day-more', { type: 'button', onclick: () => { settle(); choosing = true; draw(); } }, icon('plus', 20), 'Other day');
  const draw = () => {
    const rows = h('ul.slots', null, list.map(row));
    movableRows(rows, {
      firstMovable: 0,
      name: (i) => list[i].name,
      isOpen: (i) => i === renaming,
      move: (from, to) => { settle(); const [d] = list.splice(from, 1); list.splice(to, 0, d); draw(); },
      remove,
      scroller: () => root,
    });
    slot.replaceChildren(...(list.length ? [rows] : []));
    more.hidden = choosing;
    chips.hidden = !choosing;
    chips.replaceChildren(...READY.map((name) => h('button.day-chip', { type: 'button', onclick: (e: MouseEvent) => { ignoreSecondTap(e); add(name); } }, name)),
      h('button.day-chip.day-other', { type: 'button', onclick: () => { settle(); typing = true; draw(); input.focus(); } }, icon('plus', 16), 'Other'));
    other.hidden = !typing;
    cta.disabled = !list.length && !input.value.trim();
  };
  const root = h('div.focus.plan-pick.own-days', { role: 'dialog', 'aria-label': 'Your days' },
    h('div.fx-bar', null, h('button.round', { type: 'button', 'aria-label': 'Back', 'data-back': true, onclick: close }, icon('back', 22))),
    h('h1', null, 'Your days'),
    h('p.muted', null, 'Tap + for a second one of the same day. Drag to change the order.'),
    slot, more, chips, other, h('div.hurt-cta', null, cta));
  draw();
  document.addEventListener('keydown', esc);
  document.body.append(root);
}
