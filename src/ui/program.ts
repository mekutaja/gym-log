import { TRAINING_HOW, trainTarget, isCompound } from '../domain/training';
import { moveSlot, optionBefore, putBack, putOptionBack, setRole } from '../domain/program';
import { replacements } from '../domain/replace';
import { planName } from '../domain/plans';
import { isOwn } from '../domain/defaults';
import { fillDay } from '../domain/fill';
import { type DayType, type Equipment, type Region, type Role, type Slot, type SlotOption, type Training } from '../domain/types';
import { dayName, dayTab, exerciseCount, formatTarget } from './format';
import { h } from './h';
import { icon } from './icons';
import { openChangePlan, openEditDays } from './plan';
import { ownFields } from './ownFields';
import { openPick } from './pick';
import { movableRows } from './rows';
import { openReplace } from './standIn';
import type { Ctx } from './today';

let currentDay: DayType = 'a';
/** Open position, and which of its exercises is being edited (-1: none yet). */
let editing: { slot: number; opt: number } | null = null;

/** Removed since the app was opened: adding one back gives it the sets and reps it had. */
const removed = new Map<string, SlotOption>();

/** What "Fill it for me" just put in, and its Undo. */
let filled: { day: DayType; slots: string; toast: HTMLElement } | null = null;

/** Show this day when Program opens. */
export function showDay(d: DayType): void {
  currentDay = d;
  editing = null;
}

const ROLE_LABEL: Record<Role, string> = { main: 'Main', keep: 'Keep', rotate: 'Rotate' };
const ROLE_HELP: Record<Role, string> = {
  main: 'Main: the day\'s key lift. Always first.',
  keep: 'Keep: in every workout of this day.',
  rotate: 'Rotate: its exercises take turns. The one done longest ago comes next. Swap in the workout if needed.',
};

export function renderProgram(ctx: Ctx): HTMLElement {
  const { store } = ctx;
  const program = store.data.program;
  if (!program.order.includes(currentDay)) { currentDay = program.order[0]; editing = null; }
  const slots = program.days[currentDay];
  // Changed by hand since: nothing to take back in one tap anymore.
  if (filled && JSON.stringify(program.days[filled.day]) !== filled.slots) {
    filled.toast.remove();
    filled = null;
  }
  const exName = (id: string) => store.exercise(id)?.name ?? id;
  const { training } = store.data.settings;
  /** As the next workout will have it. */
  const shown = (o: SlotOption, main: boolean) => trainTarget(o, store.exercise(o.exerciseId), main, training);
  const trainSeg = h('div.seg', { role: 'radiogroup', 'aria-label': 'Training for' }, (['muscle', 'strength'] as Training[]).map((t) =>
    h(t === training ? 'button.seg-btn.on' : 'button.seg-btn', {
      type: 'button', role: 'radio', 'aria-checked': String(t === training),
      onclick: () => { void store.setSettings({ ...store.data.settings, training: t }); ctx.rerender(); },
    }, t === 'muscle' ? 'Muscle' : 'Strength')));

  const saveSlots = (next: Slot[]) => {
    void store.setProgram({ ...program, days: { ...program.days, [currentDay]: next } });
    ctx.rerender();
  };
  const offerUndo = (text: string, day: DayType, back: (now: Slot[]) => Slot[]) => {
    document.querySelectorAll('.toast.undo').forEach((x) => x.remove());
    const el = h('div.toast.undo', { role: 'status' }, h('span', null, text), h('button', { type: 'button', onclick: () => {
      el.remove();
      const now = store.data.program;
      if (!now.days[day]) return;
      editing = null;
      void store.setProgram({ ...now, days: { ...now.days, [day]: back(now.days[day]) } });
      ctx.rerender();
    } }, 'Undo'));
    document.body.append(el);
    setTimeout(() => el.remove(), 6000);
    return el;
  };
  const undoToast = (gone: SlotOption[], back: (now: Slot[]) => Slot[]) => {
    gone.forEach((o) => removed.set(o.exerciseId, o));
    offerUndo(`${gone.map((o) => exName(o.exerciseId)).join(' / ')} removed`, currentDay, back);
  };
  /** Take a position out now, with Undo instead of a question. */
  const remove = (i: number) => {
    const gone = slots[i];
    editing = null;
    saveSlots(slots.filter((_, n) => n !== i));
    undoToast(gone.options, (now) => putBack(now, gone, i));
  };
  /** The same for one exercise of a rotation; the rest keep taking turns. */
  const removeOption = (i: number, j: number) => {
    const { options } = slots[i];
    if (options.length === 1) return remove(i);
    editing = { slot: i, opt: -1 };
    saveSlots(slots.map((x, n) => (n === i ? { ...x, options: options.filter((_, m) => m !== j) } : x)));
    undoToast([options[j]], (now) => putOptionBack(now, options, j));
  };
  const firstMovable = slots[0]?.role === 'main' ? 1 : 0;

  /** For someone who doesn't know what to add. */
  const fill = () => {
    const day = currentDay;
    const next = fillDay(program, day, (d) => dayName(program, d), store.data.exercises, store.data.settings.never);
    editing = null;
    saveSlots(next);
    filled = { day, slots: JSON.stringify(next), toast: offerUndo(`${exerciseCount(next.length)} added`, day, (now) => (JSON.stringify(now) === JSON.stringify(next) ? [] : now)) };
  };

  const tabs = h('div.seg.seg-days', { role: 'tablist' },
    program.order.map((d) => h(d === currentDay ? 'button.seg-btn.on' : 'button.seg-btn', {
      type: 'button', role: 'tab', 'aria-selected': String(d === currentDay),
      onclick: () => { currentDay = d; editing = null; ctx.rerender(); },
    }, dayTab(program, d))));

  const optionForm = (i: number, j: number): HTMLElement => {
    const slot = slots[i];
    const o = slot.options[j];
    const ex = store.exercise(o.exerciseId);
    const num = (label: string, value: number, step = '1', mode = 'numeric') =>
      h('label.field', null, label, h<HTMLInputElement>('input.num', { type: 'text', inputMode: mode, value, step }));
    const name = h<HTMLInputElement>('input.text', { type: 'text', value: ex?.name ?? '', autocomplete: 'off', maxLength: 60 });
    const sets = num('Sets', o.sets);
    const repMin = num('Reps from', o.repMin);
    const repMax = num('Reps to', o.repMax);
    const inc = num('Add weight step (kg)', ex?.incrementKg ?? 2.5, '0.5', 'decimal');
    const kind = h<HTMLSelectElement>('select', null,
      h('option', { value: 'compound', selected: isCompound(ex) }, 'Big lift (long rest)'),
      h('option', { value: 'isolation', selected: !isCompound(ex) }, 'Small lift (short rest)'));
    const shownKind = kind.value;
    const region = h<HTMLSelectElement>('select', null,
      h('option', { value: 'upper', selected: ex?.region !== 'lower' }, 'Upper'),
      h('option', { value: 'lower', selected: ex?.region === 'lower' }, 'Lower'));
    const equip = h<HTMLSelectElement>('select', null,
      h('option', { value: 'barbell', selected: ex?.equipment === 'barbell' }, 'Barbell'),
      h('option', { value: 'dumbbell', selected: ex?.equipment === 'dumbbell' }, 'Dumbbells (kg each)'),
      h('option', { value: 'other', selected: ex?.equipment !== 'barbell' && ex?.equipment !== 'dumbbell' }, 'Machine / cable / other'));
    const dbNote = h('p.muted.small', null, 'Dumbbells: log one dumbbell. Steps 1, 2, 2.5, 3 … 7, 7.5, 8, 9, 10, then +2 kg.');
    const showStep = () => {
      const isDb = equip.value === 'dumbbell';
      inc.hidden = isDb;
      dbNote.hidden = !isDb;
    };
    const own = ex && isOwn(ex) ? ownFields(ex) : null;
    equip.onchange = showStep;
    const val = (l: HTMLElement) => Number((l.querySelector('input') as HTMLInputElement).value.replace(',', '.'));
    const lastOne = slot.options.length === 1;

    showStep();
    return h('form.slot-edit', {
      onsubmit: (e: Event) => {
        e.preventDefault();
        const s = Math.round(val(sets)), a = Math.round(val(repMin)), b = Math.round(val(repMax)), k = val(inc);
        if (![s, a, b, k].every(Number.isFinite) || s < 1 || a < 1 || b < a || k < 0) {
          ctx.toast('Check the numbers: reps "to" must be at least reps "from"');
          return;
        }
        const called = name.value.trim();
        // Names must stay apart: typing one finds the exercise, and so does CSV import.
        if (!called || store.data.exercises.some((x) => x.id !== ex?.id && x.name.toLowerCase() === called.toLowerCase())) {
          ctx.toast(called ? `There is already an exercise called ${called}` : 'Give the exercise a name');
          return;
        }
        // A changed muscle is answered in full, or saving would drop the old answers without a word.
        // One added before the questions can still be saved as it is.
        const missing = own?.changed() ? own.missing() : null;
        if (missing) {
          ctx.toast(missing);
          return;
        }
        if (ex) void store.updateExercise({ ...ex, name: called, incrementKg: k, region: region.value as Region, ...(kind.value === shownKind ? {} : { compound: kind.value === 'compound' }), equipment: equip.value as Equipment, ...own?.value() });
        const options = slot.options.map((x, n): SlotOption => (n === j ? { ...x, sets: s, repMin: a, repMax: b } : x));
        editing = slot.role === 'rotate' ? { slot: i, opt: -1 } : null;
        saveSlots(slots.map((x, n) => (n === i ? { ...x, options } : x)));
      },
    },
    h('label.field', null, 'Name', name),
    h('div.grid3', null, sets, repMin, repMax),
    shown(o, slot.role === 'main') !== o ? h('p.muted.small', null, `These are your Muscle numbers. Strength does ${formatTarget(shown(o, slot.role === 'main'))}.`) : null,
    ...(own?.els ?? []),
    h('label.field', null, 'Equipment', equip),
    dbNote,
    h('div.grid2', null, inc, h('label.field', null, 'Body part', region)),
    h('label.field', null, 'Rest', kind),
    h('div.row', null,
      h('button.ghost.danger', {
        type: 'button',
        onclick: () => {
          const where = lastOne ? dayTab(program, currentDay) : 'this rotation';
          if (!confirm(`Remove ${exName(o.exerciseId)} from ${where}? Its history stays.`)) return;
          removed.set(o.exerciseId, o);
          if (lastOne) {
            editing = null;
            saveSlots(slots.filter((_, n) => n !== i));
          } else {
            editing = { slot: i, opt: -1 };
            saveSlots(slots.map((x, n) => (n === i ? { ...x, options: x.options.filter((_, m) => m !== j) } : x)));
          }
        },
      }, 'Remove'),
      h('button.secondary', { type: 'button', onclick: () => openReplace(ctx, currentDay, o.exerciseId, () => { editing = null; ctx.rerender(); }) }, 'Replace'),
      h('button.primary', { type: 'submit' }, 'Save')));
  };

  /** The exercises of a rotation: swipe to remove. Not to move: the one done longest ago goes next, whatever the order (owner). */
  const optionRows = (i: number): HTMLElement => {
    const { options } = slots[i];
    const at = (j: number) => editing?.slot === i && editing.opt === j;
    const list = h('ul.opts', null, options.map((o, j) => h(at(j) ? 'li.on' : 'li', null,
      h('div.slot-row', null,
        h('button.opt-row', {
          type: 'button',
          'aria-expanded': String(at(j)),
          onclick: () => { editing = { slot: i, opt: at(j) ? -1 : j }; ctx.rerender(); },
        }, h('span.slot-name', null, exName(o.exerciseId)), h('span.slot-sub', null, formatTarget(shown(o, false), store.exercise(o.exerciseId))))),
      at(j) ? optionForm(i, j) : null)));
    movableRows(list, {
      firstMovable: 0,
      name: (j) => exName(options[j].exerciseId),
      isOpen: at,
      remove: (j) => removeOption(i, j),
    });
    return list;
  };

  const addOption = (i: number) => h('button.dashed.add-opt', {
    type: 'button',
    onclick: () => {
      const day = currentDay;
      const now = () => store.data.program.days[day];
      const first = slots[i].options[0];
      const ex = store.exercise(first.exerciseId);
      openPick(ctx, {
        title: 'Add to this rotation',
        day: dayName(program, day),
        about: ex && { ex, similar: replacements(store.data, day, ex.id).map((r) => ({ ex: r.ex })) },
        inDay: () => now().flatMap((s) => s.options.map((o) => o.exerciseId)),
        prior: () => store.data.sessions,
        gone: () => [...removed.keys()],
        many: true,
        add: (x) => {
          // Sets and reps like the others in it, unless it had its own.
          const it = removed.get(x.id) ?? { exerciseId: x.id, sets: first.sets, repMin: first.repMin, repMax: first.repMax };
          const at = now().findIndex((s) => s.options.some((o) => o.exerciseId === first.exerciseId));
          if (at < 0) return;
          editing = { slot: at, opt: -1 };
          void store.setProgram({ ...store.data.program, days: { ...store.data.program.days, [day]: now().map((s, n) => (n === at ? { ...s, options: [...s.options, it] } : s)) } });
          ctx.rerender();
        },
      });
    },
  }, icon('plus', 20), 'Add to this rotation');

  const rows = slots.map((slot, i) => {
    const open = editing?.slot === i;
    const rotating = slot.role === 'rotate' && slot.options.length > 1;
    const title = slot.options.map((o) => exName(o.exerciseId)).join(' / ');
    const sub = rotating ? `Takes turns · ${slot.options.length} exercises` : formatTarget(shown(slot.options[0], slot.role === 'main'), store.exercise(slot.options[0].exerciseId));
    const head = h('div.slot-row', null,
      h('button.slot-main', {
        type: 'button',
        'aria-expanded': String(open),
        onclick: () => { editing = open ? null : { slot: i, opt: slot.role === 'rotate' ? -1 : 0 }; ctx.rerender(); },
      },
      h('span.slot-name', null, h(`span.role.role-${slot.role}`, null, ROLE_LABEL[slot.role]), title),
      h('span.slot-sub', null, sub)),
      // The Main lift is always first, so it has no handle.
      slot.role === 'main' || open ? null : h('span.grip', { 'aria-hidden': 'true' }, icon('grip', 22)));
    if (!open || !editing) return h('li', null, head);

    const opt = editing.opt;
    const roleSeg = h('div.seg.role-seg', { role: 'radiogroup', 'aria-label': 'Type' },
      (['main', 'keep', 'rotate'] as Role[]).map((r) => h(r === slot.role ? 'button.seg-btn.on' : 'button.seg-btn', {
        type: 'button', role: 'radio', 'aria-checked': String(r === slot.role),
        onclick: () => {
          if (r === slot.role) return;
          const keepIdx = Math.max(0, opt);
          if (r !== 'rotate' && slot.options.length > 1
            && !confirm(`Keep only ${exName(slot.options[keepIdx].exerciseId)} here? The others leave this rotation; their history stays.`)) return;
          const next = setRole(slots, i, r, keepIdx);
          const at = next.findIndex((s) => s.options[0].exerciseId === slot.options[keepIdx].exerciseId && s.role === r);
          editing = { slot: at, opt: r === 'rotate' ? -1 : 0 };
          saveSlots(next);
        },
      }, ROLE_LABEL[r])));

    const body = slot.role === 'rotate'
      ? [
          optionRows(i),
          addOption(i),
        ]
      : optionForm(i, 0);

    // For anyone who can't hold and drag.
    const step = (d: number, text: string, ic: string) => h('button.secondary', {
      type: 'button', disabled: i + d < firstMovable || i + d >= slots.length, 'aria-label': `Move ${title} ${d < 0 ? 'up' : 'down'}`,
      onclick: () => { editing = { slot: i + d, opt }; saveSlots(moveSlot(slots, i, i + d)); },
    }, icon(ic, 20), text);
    return h('li.editing', null, head,
      h('div.slot-panel', null, roleSeg, h('p.muted.small', null, ROLE_HELP[slot.role]),
        slot.role === 'main' ? null : h('div.grid2.steps-row', null, step(-1, 'Move up', 'up'), step(1, 'Move down', 'down'))),
      body);
  });

  const add = h(slots.length ? 'button.dashed.wide' : 'button.primary.wide.add-first', {
    type: 'button',
    onclick: () => {
      const day = currentDay;
      const now = () => store.data.program.days[day];
      openPick(ctx, {
        day: dayName(program, day),
        inDay: () => now().flatMap((s) => s.options.map((o) => o.exerciseId)),
        prior: () => store.data.sessions,
        gone: () => [...removed.keys()],
        many: true,
        add: (ex) => {
          editing = null;
          const slot: Slot = { role: 'keep', options: [removed.get(ex.id) ?? optionBefore(store.data.sessions, ex.id, training) ?? { exerciseId: ex.id, sets: 3, repMin: 8, repMax: 12 }] };
          void store.setProgram({ ...store.data.program, days: { ...store.data.program.days, [day]: [...now(), slot] } });
          ctx.rerender();
        },
      });
    },
  }, icon('plus', 20), 'Add exercise');

  const list = h('ul.slots', null, rows);
  movableRows(list, {
    firstMovable,
    name: (i) => slots[i].options.map((o) => exName(o.exerciseId)).join(' / '),
    isOpen: (i) => editing?.slot === i,
    move: (from, to) => { editing = null; saveSlots(moveSlot(slots, from, to)); },
    remove,
  });

  const total = slots.reduce((n, s) => n + (s.options[0] ? shown(s.options[0], s.role === 'main').sets : 0), 0);
  // With many days the tabs scroll sideways: keep the open one in view.
  requestAnimationFrame(() => {
    const on = tabs.querySelector<HTMLElement>('.on');
    if (on) tabs.scrollLeft = on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
  });
  return h('main.screen', null,
    h('header.page-head.with-plan', null, h('div', null,
      h('p.overline', null, planName(program)),
      h('h1', null, 'Program')),
      h('button.btn-outline', { type: 'button', onclick: () => openChangePlan(ctx) }, 'Change plan')),
    trainSeg,
    h('p.muted.small.center', null, TRAINING_HOW[training]),
    h('div.day-bar', null, tabs, h('button.day-add', { type: 'button', 'aria-label': 'Add or change days', onclick: () => openEditDays(ctx) }, icon('plus', 20))),
    h('p.muted.small.day-sum', null, `${dayName(program, currentDay)} · ${slots.length ? `${exerciseCount(slots.length)} · about ${total} sets` : 'no exercises yet'}`),
    slots.length ? list : null,
    add,
    slots.length ? null : h('button.ghost.wide.fill', { type: 'button', onclick: fill }, 'Fill it for me'),
    h('p.muted.small', null, 'Changes apply to the next workout. Past workouts keep their own targets.'));
}
