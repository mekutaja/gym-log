import { BODY, KINDS, bySection, deltPart, groupsFor, inGroup, kindOf, searchExercises, type Group, type Kind } from '../domain/groups';
import { baseName } from '../domain/plans';
import { topSet } from '../domain/metrics';
import { type Muscle } from '../domain/muscles';
import { lastLog } from '../domain/sessionBuilder';
import type { Exercise, Session } from '../domain/types';
import { ignoreSecondTap } from '../lib/doubleTap';
import { h } from './h';
import { icon } from './icons';
import { ownFields } from './ownFields';
import type { Ctx } from './today';

const ALL: Group = { id: 'all', label: 'All', muscles: [] };
const LOWER_BODY: Muscle[] = ['quads', 'hamstrings', 'glutes', 'calves'];

interface Pick {
  /** Instead of "Add to Pull". */
  title?: string;
  /** Under the title. */
  note?: string;
  /** The exercise this is about: the list opens on its muscle group, with these similar ones first. */
  about?: { ex: Exercise; similar: { ex: Exercise; note?: string }[] };
  /** On the rows: adding or replacing. */
  icon?: 'plus' | 'swap';
  /** "Pull", "Full body A": the title, and which groups are offered. */
  day: string;
  /** Exercises it has now. */
  inDay: () => string[];
  /** Workouts that count as done before. */
  prior: () => Session[];
  /** Taken out of the day just now: likely to be wanted back. */
  gone?: () => string[];
  /** Stay open after a pick, to add several. */
  many: boolean;
  add: (ex: Exercise) => void;
}

const WITH: Record<Kind, string> = { barbell: 'a barbell', dumbbell: 'dumbbells', machine: 'a machine or cable', body: 'bodyweight' };

/** The exercise list: the groups that fit the day on top, what was done before first. */
export function openPick(ctx: Ctx, o: Pick): void {
  const { store } = ctx;
  const fitting = groupsFor(o.day);
  // Everything for the day, sorted by muscle. One muscle, or the whole body, doesn't need it.
  const short = baseName(o.day);
  const whole: Group | null = fitting.length > 1 && fitting !== BODY && !(fitting.length === BODY.length)
    ? { id: 'whole', label: short.length <= 12 ? `All ${short.toLowerCase()}` : 'This day', muscles: fitting.flatMap((g) => g.muscles) } : null;
  const everything = !whole && fitting.length > 1;
  const groups = everything ? [ALL, ...fitting] : [...(whole ? [whole] : []), ...fitting, ALL];
  let only: Kind | null = null;
  const kind = (e: Exercise) => !only || kindOf(e) === only;
  const similar = o.about?.similar ?? [];
  // An exercise from outside the day's groups (abs on Push): the whole list.
  const start = o.about ? fitting.find((g) => inGroup(g, [o.about!.ex]).length) ?? ALL : groups[0];
  let group = start;
  const title = o.title ?? `Add to ${o.day}`;
  const verb = o.icon === 'swap' ? 'Use' : 'Add';
  const close = () => { wrap.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };

  let picked = { at: -Infinity, y: 0 };
  const pick = (ex: Exercise, e?: MouseEvent) => {
    const y = e?.clientY ?? -1;
    // The second tap of a double tap, in the same place, would hit the row that moved up.
    if (performance.now() - picked.at < 400 && Math.abs(y - picked.y) < 24) return;
    if (o.inDay().includes(ex.id)) { draw(); return ctx.toast(`${ex.name} is already in ${o.day}`); }
    picked = { at: performance.now(), y };
    o.add(ex);
    if (o.many) return draw();
    // Under the list may be "Log set".
    if (e) ignoreSecondTap(e);
    close();
  };
  const last = (ex: Exercise): string | null => {
    const log = lastLog(o.prior(), ex.id);
    const top = log && topSet(log);
    return top ? (top.kg ? `Last ${top.kg} kg × ${top.reps}` : `Last ${top.reps} reps`) : null;
  };
  const row = (ex: Exercise) => {
    const there = o.inDay().includes(ex.id);
    const sub = there ? `Already in ${o.day}` : (similar.find((s) => s.ex.id === ex.id)?.note ?? last(ex));
    // Under "Rear delts" the tag would say it again.
    const part = group.id === 'rear' && !search.value.trim() ? null : deltPart(ex);
    const name = part ? `${ex.name}, ${part.toLowerCase()} delts` : ex.name;
    return h('button.pick-row', { type: 'button', disabled: there, 'aria-label': there ? `${name}, already in ${o.day}` : `${verb} ${name}`, onclick: (e: MouseEvent) => pick(ex, e) },
      h('span', null, h('b', null, ex.name), sub ? h('small', null, sub) : null), part ? h('em', null, part) : null, icon(there ? 'check' : o.icon ?? 'plus', 22));
  };
  const section = (title: string, list: Exercise[]) => (list.length ? [h('p.section-label', null, title), ...list.map(row)] : []);

  const search = h<HTMLInputElement>('input.text', { type: 'search', placeholder: 'Search', 'aria-label': 'Search exercises', autocomplete: 'off', enterKeyHint: 'search', oninput: () => { picked.at = -Infinity; draw(); list.scrollTop = 0; } });
  const chips = h('div.chips', { role: 'tablist', 'aria-label': 'Muscle groups' });
  const kinds = h('div.chips.kinds', { role: 'group', 'aria-label': 'Equipment' });
  const none = () => h('p.muted.pick-none', null, only ? `Nothing here with ${WITH[only]}.` : 'Nothing here yet.');
  const list = h('div.pick-list');
  const own = (text: string) => h('button.dashed.wide', { type: 'button', onclick: () => ownForm(text) }, icon('plus', 20), text ? `${verb} “${text}”` : 'Add your own');

  const draw = () => {
    const all = store.data.exercises;
    const text = search.value.trim();
    const [at, atKind] = [chips.scrollLeft, kinds.scrollLeft];
    chips.replaceChildren(...groups.map((g) => {
      const on = !text && g === group;
      return h(on ? 'button.on' : 'button', { type: 'button', role: 'tab', 'aria-selected': String(on), onclick: () => { group = g; search.value = ''; draw(); list.scrollTop = 0; } }, g.label);
    }));
    kinds.replaceChildren(...[{ id: null, label: 'Any' }, ...KINDS].map((k) => h(k.id === only ? 'button.on' : 'button', {
      type: 'button', 'aria-pressed': String(k.id === only), onclick: () => { only = k.id; draw(); list.scrollTop = 0; },
    }, k.label)));
    [chips.scrollLeft, kinds.scrollLeft] = [at, atKind];
    if (text) {
      const inDay = o.inDay();
      const gone = o.gone?.() ?? [];
      const found = searchExercises(text, all.filter(kind), (e) => (inDay.includes(e.id) ? null : gone.includes(e.id) || similar.some((s) => s.ex.id === e.id) ? 0 : lastLog(o.prior(), e.id) ? 1 : 2));
      const same = all.some((e) => e.name.toLowerCase() === text.toLowerCase());
      list.replaceChildren(...found.map(row), ...(found.length ? [] : [only ? none() : h('p.muted.pick-none', null, 'Not in the list yet.')]), ...(same ? [] : [own(text)]));
      return;
    }
    const inDay = o.inDay();
    const before = (e: Exercise) => !inDay.includes(e.id) && !!lastLog(o.prior(), e.id);
    const doneFirst = (l: Exercise[]) => [...l.filter(before), ...l.filter((e) => !before(e))];
    const top = group === start ? similar.map((s) => s.ex).filter(kind) : [];
    const like = section('Similar', top);
    const left = all.filter((e) => kind(e) && !top.includes(e));
    if (group === ALL || group === whole) {
      const parts = bySection(group === ALL ? BODY : fitting, left);
      const rest = group === ALL ? left.filter((e) => !parts.some((p) => p.list.includes(e))) : [];
      const rows = [...like, ...parts.flatMap((p) => section(p.group.label, doneFirst(p.list))), ...section('Other', doneFirst(rest))];
      list.replaceChildren(...rows, ...(rows.length ? [] : [none()]), own(''));
      return;
    }
    const shown = inGroup(group, left);
    const done = shown.filter(before);
    const name = group.label.toLowerCase();
    const rows = only ? [...like, ...section(`${top.length ? `More for ${name}` : group.label} with ${WITH[only]}`, doneFirst(shown))]
      : top.length ? [...like, ...section(`More for ${name}`, doneFirst(shown))]
      : [...section('Done before', done), ...section(`${done.length ? 'More for' : 'For'} ${name}`, shown.filter((e) => !before(e)))];
    list.replaceChildren(...rows, ...(rows.length ? [] : [none()]), own(''));
  };

  /** Someone's own exercise: a name, the muscle and how it moves, so the muscle map and swaps work for it. */
  const ownForm = (text: string) => {
    const name = h<HTMLInputElement>('input.text', { type: 'text', value: text, placeholder: 'Exercise name', autocomplete: 'off', maxLength: 60 });
    // Opened from a group with one muscle: that is the likely one.
    const fields = ownFields(group.muscles.length === 1 && !text ? { muscle: group.muscles[0] } : {});
    const form = h('form.pick-own', { onsubmit: async (e: Event) => {
      e.preventDefault();
      if (!name.value.trim()) return name.focus();
      const missing = fields.missing();
      if (missing) return ctx.toast(missing);
      const { muscle: m, move } = fields.value();
      const ex = await store.ensureExercise(name.value, m && LOWER_BODY.includes(m) ? 'lower' : 'upper', m, move);
      if (o.inDay().includes(ex.id)) return ctx.toast(`${ex.name} is already in ${o.day}`);
      search.value = '';
      show(false);
      pick(ex);
    } },
    h('label.field', null, 'Name', name),
    ...fields.els,
    h('div.row', null,
      h('button.ghost', { type: 'button', 'data-back': true, onclick: () => { show(false); draw(); } }, 'Cancel'),
      h('button.primary', { type: 'submit' }, verb)));
    list.replaceChildren(form);
    show(true);
    if (!text) name.focus();
  };
  const show = (own: boolean) => { search.hidden = own; chips.hidden = own; kinds.hidden = own; };

  const wrap = h('div.sheet-back', { onclick: (e: Event) => { if (e.target === wrap) close(); } },
    h('div.sheet.pick', { role: 'dialog', 'aria-label': title },
      h('div.pick-head', null, h('h2', null, title),
        h('button.round', { type: 'button', 'aria-label': 'Close', 'data-back': true, onclick: close }, icon('x', 22))),
      o.note ? h('p.muted.small.pick-note', null, o.note) : null,
      search, chips, kinds, list));
  // Undo would change the day behind the open list.
  document.querySelectorAll('.toast.undo').forEach((x) => x.remove());
  draw();
  document.addEventListener('keydown', esc);
  document.body.append(wrap);
  chips.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
