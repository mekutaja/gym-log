import { AREA_LABEL, loadOn, noteJoint } from '../domain/joints';
import { lastLog } from '../domain/sessionBuilder';
import { applyRefit, backToPlanned, refit, standInLog, standInsFor, useStandIn } from '../domain/standIn';
import type { Area, ExerciseLog, Session } from '../domain/types';
import { h } from './h';
import { openHurts } from './hurts';
import { icon } from './icons';
import type { Ctx } from './today';

export const canSwap = (session: Session, log: ExerciseLog) =>
  session.day !== 'fun' && log.sets.some((s) => !s.done) && log.sets.every((s) => s.secs == null);

/** The choices: back to the planned exercise (if this is a stand-in), then up to three stand-ins. */
function standInRows(ctx: Ctx, session: Session, index: number, done: (at: number) => void): HTMLElement[] {
  const { data } = ctx.store;
  const log = session.exercises[index];
  const name = (id: string) => ctx.store.exercise(id)?.name ?? id;
  const go = (r: { exercises: ExerciseLog[]; at: number }) => {
    session.exercises = r.exercises;
    void ctx.store.putSession(session);
    done(r.at);
  };
  const back = log.insteadOf ? backToPlanned(index, session, data) : null;
  const rows = standInsFor(log.exerciseId, session, data).map((ex) => {
    const o = standInLog(index, ex, session, data);
    const kg = o.sets[0]?.kg ?? null;
    const t = o.target;
    const known = lastLog(data.sessions, ex.id, session.id);
    return h('button.stand', { type: 'button', onclick: () => go(useStandIn(index, ex, session, data)) },
      h('span', null, h('b', null, name(ex.id)), h('small', null, known ? 'Done before' : kg ? 'New, weight is a guess' : 'New')),
      h('span.stand-kg', null, kg === null ? 'Find weight' : kg === 0 ? 'Bodyweight' : `${kg} kg`,
        h('small', null, `${o.sets.length}${t ? ` × ${t.repMin === t.repMax ? t.repMax : `${t.repMin}–${t.repMax}`}` : ' sets'}`)));
  });
  return [
    ...(back ? [h('button.stand.stand-planned', { type: 'button', onclick: () => go(back) }, h('span', null, h('b', null, `Back to ${name(log.insteadOf!)}`)), icon('back', 20))] : []),
    ...rows,
    ...(rows.length ? [] : [h('p.muted', null, 'Nothing similar in your exercise list.')]),
  ];
}

export function openStandIns(ctx: Ctx, session: Session, index: number, done: (at: number) => void): void {
  const log = session.exercises[index];
  const logged = log.sets.filter((s) => s.done).length;
  const left = log.sets.length - logged;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const wrap = h('div.sheet-back', { onclick: (e: Event) => { if (e.target === wrap) close(); } });
  const { store } = ctx;
  /** Put a changed workout in place, with a way back. */
  const use = (next: Session, text: string, undoToo?: () => void) => {
    const old = { exercises: session.exercises, sore: session.sore };
    const at = Math.max(0, next.exercises.findIndex((l) => l.insteadOf === (log.insteadOf ?? log.exerciseId) && l.sets.some((s) => !s.done)));
    session.exercises = next.exercises;
    session.sore = next.sore;
    void store.putSession(session);
    done(next.exercises.some((l) => l.exerciseId === log.exerciseId && l.sets.some((s) => !s.done)) ? next.exercises.findIndex((l) => l.exerciseId === log.exerciseId) : at);
    const el = h('div.toast.undo', { role: 'status' }, h('span', null, text), h('button', { type: 'button', onclick: () => {
      el.remove();
      session.exercises = old.exercises;
      session.sore = old.sore;
      undoToo?.();
      void store.putSession(session);
      done(index);
    } }, 'Undo'));
    document.body.append(el);
    setTimeout(() => el.remove(), 6000);
    // Undo restores the list as it was, so it must go once something new is logged or changed.
    document.addEventListener('click', (e) => { if (!el.contains(e.target as Node)) el.remove(); }, { once: true, capture: true });
  };
  /** Remember that this exercise hurts a spot, and swap it now. */
  const hurtsToo = (area: Area) => {
    close();
    const before = store.data.settings.joints;
    void store.setSettings({ ...store.data.settings, joints: noteJoint(before, area, log.exerciseId, 'hurts') });
    const sore = session.sore ?? [];
    // Only this exercise: the rest was decided when the spot was picked.
    const items = refit(session, store.data, sore).map((i) => (i.index === index ? i : { ...i, state: 'same' as const }));
    use(applyRefit(session, store.data, items, sore), 'Remembered and swapped', () => void store.setSettings({ ...store.data.settings, joints: before }));
  };
  const spots = (session.sore ?? []).filter((a) => (loadOn(log.exerciseId, a, store.data.settings.joints) ?? 0) < 3);
  wrap.append(h('div.sheet', { role: 'dialog', 'aria-label': 'Do another exercise' },
    h('h2', null, `Instead of ${ctx.store.exercise(log.exerciseId)?.name ?? log.exerciseId}`),
    h('p.muted.small', null, logged ? `Your ${logged} logged ${logged === 1 ? 'set stays' : 'sets stay'}. ${left} to go.` : 'Today only. Your program stays the same.'),
    standInRows(ctx, session, index, (at) => { close(); done(at); }),
    spots.map((a) => h('button.dashed.wide.sheet-hurt', { type: 'button', onclick: () => hurtsToo(a) }, `This hurts my ${a === 'back' ? 'lower back' : AREA_LABEL[a].toLowerCase()} too`)),
    h('button.dashed.wide.sheet-hurt', { type: 'button', onclick: () => { close(); openHurts(ctx, session, false, (next) => use(next, 'Workout changed')); } }, session.sore?.length ? 'Change what hurts' : 'Something hurts'),
    h('button.ghost.wide', { type: 'button', onclick: close }, 'Cancel')));
  document.addEventListener('keydown', esc);
  document.body.append(wrap);
}
