import { nextDay } from '../domain/rotation';
import { MUSCLE_LABEL, MUSCLES } from '../domain/muscles';
import { summarize, type Gain } from '../domain/records';
import type { Session } from '../domain/types';
import { bodyFigures } from './bodyMap';
import { dayName, sessionName } from './format';
import { h } from './h';
import type { Ctx } from './today';

/** Colour level for one workout: helper work, then 2, 4 and 6 sets. */
const level = (n: number) => (n <= 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 6 ? 3 : 4);

/** What the workout amounted to. Shown once, after Finish. */
export function openFinished(ctx: Ctx, session: Session): void {
  const { store } = ctx;
  const r = summarize(session, store.data.sessions, store.data.exercises);
  const name = (id: string) => store.exercise(id)?.name ?? id;
  const close = () => { root.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const kg = (n: number) => (n === 0 ? 'Bodyweight' : `${n}`);
  const change = (g: Gain) => (g.reps ? `+${g.reps} ${g.reps === 1 ? 'rep' : 'reps'}` : `${kg(g.from!)} → ${g.to} kg`);
  const num = (value: string, small: string, label: string) => h('div', null, h('b', null, value, h('small', null, small)), h('span', null, label));
  const worked = MUSCLES.filter((m) => r.muscles[m] > 0).sort((a, b) => r.muscles[b] - r.muscles[a]);
  const root = h('div.focus.finished', { role: 'dialog', 'aria-label': 'Workout finished' },
    h('p.overline', null, sessionName(session)),
    h('h1', null, 'Done.'),
    h('div.fin-nums', null,
      num(String(r.done), r.done < r.planned ? ` of ${r.planned}` : '', r.done === 1 ? 'set' : 'sets'),
      num(String(r.mins), '', r.mins === 1 ? 'minute' : 'minutes'),
      num(String(r.gains.length), r.compared ? ` of ${r.compared}` : '', 'went up')),
    worked.length ? h('div.fin-body', null, bodyFigures((m) => level(r.muscles[m]), `Worked: ${worked.map((m) => MUSCLE_LABEL[m]).join(', ')}`) as unknown as HTMLElement) : null,
    r.gains.length
      ? h('ul.fin-list', null, r.gains.map((g) => h('li', null,
          h('span', null, name(g.exerciseId), g.best ? h('span.best-tag', null, 'New best') : null), h('b', null, change(g)))))
      : h('p.muted.center', null, r.compared ? 'Nothing went up this time. The weights wait for you.' : 'First time with these. Next time there is something to compare.'),
    h('div.hurt-cta', null, h('button.primary.fx-cta', { type: 'button', 'data-back': true, onclick: close }, 'Done'),
      h('p.muted.small.center', null, `Next: ${dayName(store.data.program, nextDay(store.data.sessions, store.data.program.order))}`)));
  document.addEventListener('keydown', esc);
  document.body.append(root);
}
