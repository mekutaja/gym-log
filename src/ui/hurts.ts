import { AREA_LABEL, AREAS, forgetJoint, loadOn, noteJoint, worst } from '../domain/joints';
import { applyRefit, refit, type RefitItem } from '../domain/standIn';
import type { Area, DayType, ExerciseLog, Session } from '../domain/types';
import { FRONT, OUTLINE } from './anatomy';
import { dayTab, sessionName } from './format';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';

export const PAIN_NOTE = 'Swaps what loads that spot most. It can’t tell what is wrong. Sharp, sudden or lasting pain: stop and see a professional.';

/** Joint positions on the left half of the body drawing. */
const SPOTS: Record<Area, [number, number]> = { shoulder: [60, 88], elbow: [52, 157], wrist: [39, 212], back: [100, 178], hip: [77, 212], knee: [80, 337] };

function body(sore: Area[], toggle: (a: Area) => void): SVGSVGElement {
  const el = (t: string, a: Record<string, string | number>) => {
    const x = document.createElementNS('http://www.w3.org/2000/svg', t);
    for (const [k, v] of Object.entries(a)) x.setAttribute(k, String(v));
    return x;
  };
  // The buttons next to it do the same, so the drawing is hidden from screen readers.
  const svg = el('svg', { viewBox: '14 6 172 440', class: 'hurt-body', 'aria-hidden': 'true' }) as SVGSVGElement;
  svg.append(el('ellipse', { cx: 100, cy: 32, rx: 16, ry: 20, class: 'hb-line' }));
  for (const mirror of [false, true]) {
    const g = el('g', mirror ? { transform: 'translate(200 0) scale(-1 1)' } : {});
    g.append(el('path', { d: OUTLINE, class: 'hb-line' }), ...FRONT.map(([, d]) => el('path', { d, class: 'hb-part' })));
    svg.append(g);
  }
  for (const a of AREAS) {
    const [x, y] = SPOTS[a];
    const on = sore.includes(a);
    for (const cx of x === 100 ? [100] : [x, 200 - x]) {
      const g = el('g', { class: on ? 'hb-dot on' : 'hb-dot' });
      g.append(el('circle', { cx, cy: y, r: 19, fill: 'transparent' }), el('circle', { cx, cy: y, r: on ? 13 : 6 }));
      g.addEventListener('click', () => toggle(a));
      svg.append(g);
    }
  }
  return svg;
}

/** Everything remembered about these spots, each with a way to forget it. */
export function jointNotes(ctx: Ctx, areas: readonly Area[], changed: () => void): HTMLElement[] {
  const { store } = ctx;
  const notes = store.data.settings.joints;
  return areas.flatMap((a) => Object.entries(notes[a] ?? {}).map(([id, say]) => {
    const name = store.exercise(id)?.name ?? id;
    return h('li', null,
      h('span.hurt-name', null, h('b', null, name), h('small', null, `${AREA_LABEL[a]}: ${say === 'hurts' ? 'hurts' : 'always fine'}`)),
      h('button.hurt-act', { type: 'button', 'aria-label': `Forget ${name}, ${AREA_LABEL[a]}`, onclick: () => {
        void store.setSettings({ ...store.data.settings, joints: forgetJoint(store.data.settings.joints, a, id) });
        changed();
      } }, 'Forget'));
  }));
}

/** Pick what hurts, see every change, then start (fresh) or go on with the workout. days: which workout to start. */
export function openHurts(ctx: Ctx, session: Session, fresh: boolean, done: (next: Session) => void, days?: { all: DayType[]; plan: (d: DayType) => Session }): void {
  const { store } = ctx;
  let sore: Area[] = [...(session.sore ?? [])];
  const dayRow = h('div');
  const keep = new Set<string>();
  const name = (id: string) => store.exercise(id)?.name ?? id;
  const root = h('div.focus.hurts', { role: 'dialog', 'aria-label': 'Something hurts' });
  const close = () => { root.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const pick = h('div.panel.hurt-pick');
  const list = h('ul.hurt-list');
  const sum = h('p.hurt-sum', { 'aria-live': 'polite' });
  const cta = h<HTMLButtonElement>('button.primary.fx-cta', { type: 'button', onclick: () => {
    const next = applyRefit(session, store.data, items, sore);
    close();
    done(next);
  } });
  let items: RefitItem[] = [];
  let after: ExerciseLog[] = [];

  const kgText = (l: ExerciseLog) => {
    const kg = l.sets.find((s) => !s.done)?.kg ?? l.sets.at(-1)?.kg ?? null;
    return kg === null ? 'Find weight' : kg === 0 ? 'Bodyweight' : `${kg} kg`;
  };
  const row = (it: RefitItem) => {
    const log = session.exercises[it.index];
    const id = log.exerciseId;
    if (it.state === 'same') {
      const kept = keep.has(id);
      const area = kept ? worst(id, sore, store.data.settings.joints)?.area : undefined;
      const unknown = !kept && sore.some((a) => loadOn(id, a, store.data.settings.joints) === null);
      return h('li', null,
        h('span.hurt-name', null, h('b', null, name(id)),
          kept ? h('small', null, 'Put back for today') : unknown ? h('small', null, 'Not in my table, so you decide') : null),
        area
          ? h('button.hurt-act', { type: 'button', onclick: () => {
              // Every sore spot that would swap it: one tap has to be enough.
              let joints = store.data.settings.joints;
              for (const a of sore) if ((loadOn(id, a, joints) ?? 0) >= 2) joints = noteJoint(joints, a, id, 'fine');
              void store.setSettings({ ...store.data.settings, joints });
              keep.delete(id);
              draw();
            } }, 'Always fine for me')
          : h('span.hurt-kg', null, kgText(log)));
    }
    const next = it.ex ? after.find((l) => l.exerciseId === it.ex!.id) : undefined;
    return h(it.ex ? 'li.swapped' : 'li.out', null,
      h('span.hurt-name', null, h('b', null, it.ex ? name(it.ex.id) : name(id)),
        h('small', null, it.ex ? `Instead of ${name(id)}, which ${it.why}` : `Left out: ${it.why}. Nothing else fits`)),
      h('span.hurt-side', null,
        next ? h('span.hurt-kg', null, kgText(next)) : null,
        h('button.hurt-act', { type: 'button', 'aria-label': `Put ${name(id)} back`, onclick: () => { keep.add(id); draw(); } }, 'Put back')));
  };

  const draw = () => {
    if (days) dayRow.replaceChildren(h('div.seg.seg-days.hurt-days', { role: 'tablist', 'aria-label': 'Workout' }, days.all.map((d) => h(d === session.day ? 'button.seg-btn.on' : 'button.seg-btn', {
      type: 'button', role: 'tab', 'aria-selected': String(d === session.day),
      onclick: () => { session = days.plan(d); keep.clear(); draw(); },
    }, dayTab(store.data.program, d)))));
    items = refit(session, store.data, sore, keep);
    after = applyRefit(session, store.data, items, sore).exercises;
    const toggle = (a: Area) => { sore = sore.includes(a) ? sore.filter((x) => x !== a) : [...sore, a]; keep.clear(); draw(); };
    pick.replaceChildren(
      h('div.hurt-grid', null, body(sore, toggle),
        h('div', null, AREAS.map((a) => h(sore.includes(a) ? 'button.hurt-chip.on' : 'button.hurt-chip', { type: 'button', 'aria-pressed': String(sore.includes(a)), onclick: () => toggle(a) }, AREA_LABEL[a])))),
      h('p.muted.small', null, PAIN_NOTE));
    const n = items.filter((i) => i.state !== 'same').length;
    sum.textContent = !sore.length ? 'Tap what hurts.' : n ? `${n} ${n === 1 ? 'change' : 'changes'}. Today only, your program stays the same.` : 'Nothing to change: no exercise loads it much.';
    // Changes first; finished exercises have nothing left to decide.
    const open = items.filter((i) => session.exercises[i.index].sets.some((s) => !s.done));
    list.replaceChildren(...(sore.length ? [...open.filter((i) => i.state !== 'same'), ...open.filter((i) => i.state === 'same')].map(row) : []));
    cta.textContent = fresh ? `Start ${sessionName(session)}` : 'Use this';
    cta.disabled = !sore.length && !session.sore?.length;
  };

  root.append(
    h('div.fx-bar', null, h('button.round', { type: 'button', 'aria-label': 'Close', 'data-back': true, onclick: close }, icon('x', 22))),
    h('h1', null, 'What hurts?'), dayRow, pick, sum, list, h('div.hurt-cta', null, cta));
  document.addEventListener('keydown', esc);
  document.body.append(root);
  draw();
}
