import { TRAINING_HOW, trainTarget } from '../domain/training';
import { setRole } from '../domain/program';
import { planName, planOf } from '../domain/plans';
import { popularFor } from '../domain/popular';
import { type DayType, type Equipment, type Region, type Role, type Slot, type SlotOption, type Training } from '../domain/types';
import { dayName, dayTab, exerciseCount, formatTarget } from './format';
import { h } from './h';
import { icon } from './icons';
import { openChangePlan } from './plan';
import { openReplace } from './standIn';
import type { Ctx } from './today';

let currentDay: DayType = 'a';
/** Open position, and which of its exercises is being edited (-1: none yet). */
let editing: { slot: number; opt: number } | null = null;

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
  const move = (i: number, d: number) => {
    const next = [...slots];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    editing = null;
    saveSlots(next);
  };
  const hasMain = slots[0]?.role === 'main';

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
      h('option', { value: 'compound', selected: !!ex?.compound }, 'Big lift (long rest)'),
      h('option', { value: 'isolation', selected: !ex?.compound }, 'Small lift (short rest)'));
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
        if (ex) void store.updateExercise({ ...ex, name: called, incrementKg: k, region: region.value as Region, compound: kind.value === 'compound', equipment: equip.value as Equipment });
        const options = slot.options.map((x, n): SlotOption => (n === j ? { ...x, sets: s, repMin: a, repMax: b } : x));
        editing = slot.role === 'rotate' ? { slot: i, opt: -1 } : null;
        saveSlots(slots.map((x, n) => (n === i ? { ...x, options } : x)));
      },
    },
    h('label.field', null, 'Name', name),
    h('div.grid3', null, sets, repMin, repMax),
    shown(o, slot.role === 'main') !== o ? h('p.muted.small', null, `These are your Muscle numbers. Strength does ${formatTarget(shown(o, slot.role === 'main'))}.`) : null,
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

  const addOption = (i: number) => {
    const slot = slots[i];
    const input = h<HTMLInputElement>('input.text', { type: 'text', placeholder: 'Exercise name', autocomplete: 'off' });
    input.setAttribute('list', 'program-names');
    return h('form.add-opt', {
      onsubmit: async (e: Event) => {
        e.preventDefault();
        if (!input.value.trim()) return input.focus();
        const first = slot.options[0];
        const ex = await store.ensureExercise(input.value, store.exercise(first.exerciseId)?.region ?? 'upper');
        if (slot.options.some((o) => o.exerciseId === ex.id)) return ctx.toast(`${ex.name} is already in this rotation`);
        const options = [...slot.options, { ...first, exerciseId: ex.id }];
        editing = { slot: i, opt: options.length - 1 };
        saveSlots(slots.map((x, n) => (n === i ? { ...x, options } : x)));
      },
    }, h('div.row', null, input, h('button.primary', { type: 'submit' }, 'Add')));
  };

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
      h('button.icon', { type: 'button', disabled: slot.role === 'main' || i === 0 || (i === 1 && hasMain), 'aria-label': `Move ${title} up`, onclick: () => move(i, -1) }, icon('up', 20)),
      h('button.icon', { type: 'button', disabled: slot.role === 'main' || i === slots.length - 1, 'aria-label': `Move ${title} down`, onclick: () => move(i, 1) }, icon('down', 20)));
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
          h('ul.opts', null, slot.options.map((o, j) => h('li', null,
            h(j === opt ? 'button.opt-row.on' : 'button.opt-row', {
              type: 'button',
              'aria-expanded': String(j === opt),
              onclick: () => { editing = { slot: i, opt: j === opt ? -1 : j }; ctx.rerender(); },
            }, h('span.slot-name', null, exName(o.exerciseId)), h('span.slot-sub', null, formatTarget(shown(o, false), store.exercise(o.exerciseId)))),
            j === opt ? optionForm(i, j) : null))),
          h('p.field-label.pad', null, 'Add an exercise to this rotation'),
          addOption(i),
        ]
      : optionForm(i, 0);

    return h('li.editing', null, head,
      h('div.slot-panel', null, roleSeg, h('p.muted.small', null, ROLE_HELP[slot.role])),
      body);
  });

  const popular = planOf(program) === 'own'
    ? popularFor(dayName(program, currentDay), slots.flatMap((s) => s.options.map((o) => o.exerciseId)), store.data.exercises, store.data.settings.never)
    : [];
  const popularBox = popular.length
    ? h('section.panel.popular', null,
        h('h2', null, `Popular for ${dayName(program, currentDay)}`),
        h('p.muted.small', null, 'Tap to add'),
        popular.map((ex) => h('button.pop-row', {
          type: 'button', 'aria-label': `Add ${ex.name}`,
          onclick: () => { editing = null; saveSlots([...slots, { role: 'keep', options: [{ exerciseId: ex.id, sets: 3, repMin: 8, repMax: 12 }] }]); },
        }, ex.name, icon('plus', 22))))
    : null;

  const nameInput = h<HTMLInputElement>('input.text', { type: 'text', placeholder: 'Exercise name', autocomplete: 'off' });
  nameInput.setAttribute('list', 'program-names');
  const add = h('form.add-ex', {
    onsubmit: async (e: Event) => {
      e.preventDefault();
      if (!nameInput.value.trim()) return nameInput.focus();
      const ex = await store.ensureExercise(nameInput.value, 'upper');
      if (slots.some((s) => s.options.some((o) => o.exerciseId === ex.id))) return ctx.toast(`${ex.name} is already in ${dayTab(program, currentDay)}`);
      editing = { slot: slots.length, opt: 0 };
      saveSlots([...slots, { role: 'keep', options: [{ exerciseId: ex.id, sets: 3, repMin: 8, repMax: 12 }] }]);
    },
  },
  h('p.field-label', null, popular.length ? 'Or type another' : `Add to ${dayTab(program, currentDay)}`),
  h('div.row', null, nameInput, h('button.primary', { type: 'submit' }, 'Add')));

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
    tabs,
    h('p.muted.small.day-sum', null, `${dayName(program, currentDay)} · ${exerciseCount(slots.length)} · about ${total} sets`),
    h('datalist', { id: 'program-names' }, store.data.exercises.map((e) => h('option', { value: e.name }))),
    h('ul.slots', null, rows),
    popularBox,
    add,
    h('p.muted.small', null, 'Changes apply to the next workout. Past workouts keep their own targets.'));
}
