import { CIRCUITS, circuitSession, cueTimes, pause, position, resume, schedule, skip, startRun, totalSec, type Circuit, type CircuitRun, type Segment } from '../domain/circuit';
import { newId } from '../store';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';

const KEY = 'gym-log.circuit';

export function getRun(): CircuitRun | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as CircuitRun | null;
    return r && CIRCUITS.some((c) => c.id === r.circuitId) ? r : null;
  } catch {
    return null;
  }
}

function setRun(r: CircuitRun | null): void {
  if (r) localStorage.setItem(KEY, JSON.stringify(r));
  else localStorage.removeItem(KEY);
}

export const circuitOf = (r: CircuitRun): Circuit => CIRCUITS.find((c) => c.id === r.circuitId)!;
export const minutes = (c: Circuit) => Math.round(totalSec(c) / 60);

export function startCircuit(ctx: Ctx, c: Circuit): void {
  ctx.timer.stop();
  ctx.timer.unlockAudio();
  const run = startRun(c, Date.now());
  setRun(run);
  ctx.timer.cueAt(cueTimes(c, run, Date.now()));
}

export function endCircuit(ctx: Ctx): void {
  setRun(null);
  ctx.timer.cueAt([]);
}

const PHASE: Record<Segment['kind'], string> = { ready: 'GET READY', work: 'WORK', rest: 'REST', roundRest: 'ROUND REST' };
const R = 104;
const CIRC = 2 * Math.PI * R;
const NS = 'http://www.w3.org/2000/svg';
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The circuit timer: big countdown ring, current and next station, the station list. */
export function renderFun(ctx: Ctx, onBack: () => void): HTMLElement {
  let run = getRun()!;
  const c = circuitOf(run);
  const segs = schedule(c);
  const name = (id: string) => ctx.store.exercise(id)?.name ?? id;
  const update = (next: CircuitRun) => {
    run = next;
    setRun(run);
    ctx.timer.unlockAudio();
    ctx.timer.cueAt(cueTimes(c, run, Date.now()));
    ctx.rerender();
  };

  const p = position(c, run, Date.now());
  const seg = p.seg;
  const paused = run.pausedAt !== null;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 236 236');
  const circle = (stroke: string) => {
    const el = document.createElementNS(NS, 'circle');
    for (const [k, v] of Object.entries({ cx: 118, cy: 118, r: R, fill: 'none', stroke, 'stroke-width': 14 })) el.setAttribute(k, String(v));
    return el;
  };
  const track = circle('var(--surface-2)');
  const arc = circle(seg?.kind === 'work' ? 'var(--accent)' : '#a1a1aa');
  arc.setAttribute('stroke-linecap', 'round');
  arc.setAttribute('transform', 'rotate(-90 118 118)');
  svg.append(track, arc);
  const time = h('div.fs-time');
  const ring = h('div.fs-ring', null, svg, h('div.fs-ring-in', null,
    h('div.fs-phase', null, seg ? (paused ? 'PAUSED' : PHASE[seg.kind]) : 'DONE'), time));

  const draw = () => {
    const now = Date.now();
    const q = position(c, run, now);
    if (q.index !== p.index) return ctx.rerender();
    if (!q.seg) {
      time.textContent = clock(totalSec(c) * 1000);
      arc.setAttribute('stroke-dasharray', `${CIRC} ${CIRC}`);
      return;
    }
    time.textContent = clock(q.remainingMs);
    const frac = q.remainingMs / (q.seg.dur * 1000);
    arc.setAttribute('stroke-dasharray', `${CIRC * frac} ${CIRC}`);
  };
  draw();
  const iv = setInterval(() => (screen.isConnected ? draw() : clearInterval(iv)), 200);

  const station = seg ? seg.station : 0;
  const nextWork = seg ? segs.slice(p.index + 1).find((s) => s.kind === 'work') : undefined;
  const nowLine = !seg ? 'Circuit done' : seg.kind === 'work' ? name(c.stations[station]) : `Next: ${name(c.stations[station])}`;
  const subLine = !seg
    ? `${c.rounds} rounds · ${minutes(c)} min`
    : seg.kind === 'work'
      ? nextWork ? `Next: ${name(c.stations[nextWork.station])}${c.restSec ? ` · ${seg.station < c.stations.length - 1 ? c.restSec : c.roundRestSec} s rest first` : ''}` : 'Last station'
      : seg.kind === 'ready' ? 'Grab your kettlebell' : 'Breathe';

  // Stations already worked this round. During a rest, `station` is the one coming up.
  const doneThisRound = (i: number) => seg !== null && seg.kind !== 'ready' && seg.kind !== 'roundRest' && i < station;
  const list = h('ul.fs-stations', null, c.stations.map((id, i) => {
    const on = seg !== null && i === station;
    const done = !seg || doneThisRound(i);
    return h(on ? 'li.on' : done ? 'li.done' : 'li', null,
      h('span.fs-n', null, done ? icon('check', 14) : String(i + 1)), h('span', null, name(id)), h('span.muted', null, `${c.workSec} s`));
  }));

  const save = () => {
    const s = circuitSession(c, run, Date.now(), newId());
    endCircuit(ctx);
    if (s.exercises.length) {
      void ctx.store.putSession(s);
      ctx.toast('Fun session saved');
    } else ctx.toast('Nothing to save: no station was done');
    onBack();
  };

  const screen = h('main.screen', null,
    h('div.session-top', null, h('button.back', { type: 'button', onclick: onBack }, icon('back', 22), 'Back')),
    h('header.session-head', null,
      h('div', null, h('p.overline', null, 'Fun session · not in A/B/C'), h('h1', null, c.name)),
      h('span.fs-chip', null, `Round ${seg ? seg.round : c.rounds} / ${c.rounds}`)),
    ring,
    h('div.fs-now', null, nowLine),
    h('div.fs-next', null, subLine),
    list,
    seg
      ? h('div.fs-row', null,
          h('button.secondary', { type: 'button', onclick: () => update(skip(c, run, Date.now())) }, 'Skip'),
          h('button.primary', { type: 'button', onclick: () => update(paused ? resume(run, Date.now()) : pause(run, Date.now())) }, paused ? 'Resume' : 'Pause'))
      : h('button.primary.wide', { type: 'button', onclick: save }, 'Save session'),
    h('p.muted.small', null, `${c.rounds} rounds · ${c.workSec} s work / ${c.restSec} s rest · ${c.roundRestSec} s between rounds · about ${minutes(c)} min`),
    seg
      ? h('button.text-danger', {
          type: 'button',
          onclick: () => {
            const s = circuitSession(c, run, Date.now(), 'x');
            if (s.exercises.length) {
              if (confirm('End now and save what you did?')) save();
            } else if (confirm('End this fun session? Nothing was done yet.')) {
              endCircuit(ctx);
              onBack();
            }
          },
        }, 'End session')
      : h('button.text-danger', { type: 'button', onclick: () => { if (confirm('Discard this fun session?')) { endCircuit(ctx); onBack(); } } }, 'Discard'));
  return screen;
}
