import { DAY_TYPES, type DayType, type Region, type Slot } from '../domain/types';
import { DAY_LABEL, formatTarget } from './format';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';

let currentDay: DayType = 'push';
let editing: string | null = null; // exerciseId being edited

export function renderProgram(ctx: Ctx): HTMLElement {
  const { store } = ctx;
  const program = store.data.program;
  const slots = program.days[currentDay];

  const saveSlots = (next: Slot[]) => {
    void store.setProgram({ ...program, days: { ...program.days, [currentDay]: next } });
    ctx.rerender();
  };
  const move = (i: number, d: number) => {
    const next = [...slots];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    saveSlots(next);
  };

  const tabs = h('div.seg', { role: 'tablist' },
    DAY_TYPES.map((d) => h(d === currentDay ? 'button.seg-btn.on' : 'button.seg-btn', {
      type: 'button', role: 'tab', 'aria-selected': String(d === currentDay),
      onclick: () => { currentDay = d; editing = null; ctx.rerender(); },
    }, DAY_LABEL[d])));

  const rows = slots.map((slot, i) => {
    const ex = store.exercise(slot.exerciseId);
    const name = ex?.name ?? slot.exerciseId;
    const head = h('div.slot-row', null,
      h('button.slot-main', {
        type: 'button',
        'aria-expanded': String(editing === slot.exerciseId),
        onclick: () => { editing = editing === slot.exerciseId ? null : slot.exerciseId; ctx.rerender(); },
      }, h('span.slot-name', null, name), h('span.slot-sub', null, formatTarget(slot, ex?.perSide))),
      h('button.icon', { type: 'button', disabled: i === 0, 'aria-label': `Move ${name} up`, onclick: () => move(i, -1) }, icon('up', 20)),
      h('button.icon', { type: 'button', disabled: i === slots.length - 1, 'aria-label': `Move ${name} down`, onclick: () => move(i, 1) }, icon('down', 20)));
    if (editing !== slot.exerciseId) return h('li', null, head);

    const num = (label: string, value: number, min: number, step = '1', mode = 'numeric') =>
      h('label.field', null, label, h<HTMLInputElement>('input.num', { type: 'text', inputMode: mode, value, 'data-min': min, step }));
    const sets = num('Sets', slot.sets, 1);
    const repMin = num('Reps from', slot.repMin, 1);
    const repMax = num('Reps to', slot.repMax, 1);
    const inc = num('Add weight step (kg)', ex?.incrementKg ?? 2.5, 0, '0.5', 'decimal');
    const kind = h<HTMLSelectElement>('select', null,
      h('option', { value: 'compound', selected: !!ex?.compound }, 'Compound (long rest)'),
      h('option', { value: 'isolation', selected: !ex?.compound }, 'Isolation (short rest)'));
    const region = h<HTMLSelectElement>('select', null,
      h('option', { value: 'upper', selected: ex?.region !== 'lower' }, 'Upper body'),
      h('option', { value: 'lower', selected: ex?.region === 'lower' }, 'Lower body'));
    const val = (l: HTMLElement) => Number((l.querySelector('input') as HTMLInputElement).value.replace(',', '.'));

    return h('li.editing', null, head, h('form.slot-edit', {
      onsubmit: (e: Event) => {
        e.preventDefault();
        const s = Math.round(val(sets)), a = Math.round(val(repMin)), b = Math.round(val(repMax)), k = val(inc);
        if (![s, a, b, k].every(Number.isFinite) || s < 1 || a < 1 || b < a || k < 0) {
          ctx.toast('Check the numbers: reps "to" must be at least reps "from"');
          return;
        }
        if (ex) void store.updateExercise({ ...ex, incrementKg: k, region: region.value as Region, compound: kind.value === 'compound' });
        editing = null;
        saveSlots(slots.map((x, j) => (j === i ? { ...x, sets: s, repMin: a, repMax: b } : x)));
      },
    },
    h('div.grid3', null, sets, repMin, repMax),
    h('div.grid2', null, inc, h('label.field', null, 'Body part', region)),
    h('label.field', null, 'Rest', kind),
    h('div.row', null,
      h('button.ghost.danger', {
        type: 'button',
        onclick: () => {
          if (!confirm(`Remove ${name} from ${DAY_LABEL[currentDay]}? Its history stays.`)) return;
          editing = null;
          saveSlots(slots.filter((_, j) => j !== i));
        },
      }, 'Remove'),
      h('button.primary', { type: 'submit' }, 'Save'))));
  });

  const nameInput = h<HTMLInputElement>('input.text', { type: 'text', placeholder: 'Exercise name', autocomplete: 'off' });
  nameInput.setAttribute('list', 'program-names');
  const add = h('form.add-ex', {
    onsubmit: async (e: Event) => {
      e.preventDefault();
      if (!nameInput.value.trim()) return nameInput.focus();
      const ex = await store.ensureExercise(nameInput.value, currentDay === 'legs' ? 'lower' : 'upper');
      if (slots.some((s) => s.exerciseId === ex.id)) return ctx.toast(`${ex.name} is already in ${DAY_LABEL[currentDay]}`);
      editing = ex.id;
      saveSlots([...slots, { exerciseId: ex.id, sets: 3, repMin: 8, repMax: 12 }]);
    },
  },
  h('datalist', { id: 'program-names' }, store.data.exercises.map((e) => h('option', { value: e.name }))),
  h('p.field-label', null, `Add to ${DAY_LABEL[currentDay]}`),
  h('div.row', null, nameInput, h('button.primary', { type: 'submit' }, 'Add')));

  return h('main.screen', null,
    h('header.page-head', null,
      h('p.overline', null, `Rotation · ${program.order.map((d) => DAY_LABEL[d]).join(' → ')}`),
      h('h1', null, 'Program')),
    tabs,
    h('ul.slots', null, rows),
    add,
    h('p.muted.small', null, 'Changes apply to the next workout. Past workouts keep their own targets.'));
}
