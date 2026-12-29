import { cleanCfg, cueTimes, elapsedMs, pause, position, resume, skip, schedule, startRun, totalSec, type IntervalCfg, type IntervalRun, type Segment } from '../domain/interval';
import { h } from './h';
import { icon } from './icons';
import type { Ctx } from './today';

const RUN_KEY = 'gym-log.interval';
const CFG_KEY = 'gym-log.interval.cfg';
localStorage.removeItem('gym-log.circuit'); // the old fun-circuit timer

export function getRun(): IntervalRun | null {
  try {
    const r = JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null') as IntervalRun | null;
    return r && typeof r.startedAt === 'number' ? { ...r, cfg: cleanCfg(r.cfg) } : null;
  } catch {
    return null;
  }
}

function setRun(r: IntervalRun | null): void {
  if (r) localStorage.setItem(RUN_KEY, JSON.stringify(r));
  else localStorage.removeItem(RUN_KEY);
}

export function getCfg(): IntervalCfg {
  try {
    return cleanCfg(JSON.parse(localStorage.getItem(CFG_KEY) ?? 'null'));
  } catch {
    return cleanCfg(null);
  }
}

export const cfgLine = (c: IntervalCfg) => `${c.workSec} s work · ${c.restSec} s rest · ${c.rounds} rounds`;
const minutes = (c: IntervalCfg) => Math.max(1, Math.round(totalSec(c) / 60));

const PHASE: Record<Segment['kind'], string> = { ready: 'GET READY', work: 'WORK', rest: 'REST' };
const R = 104;
const CIRC = 2 * Math.PI * R;
const NS = 'http://www.w3.org/2000/svg';
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Setup when nothing runs, otherwise the countdown ring. Logs nothing. */
export function renderInterval(ctx: Ctx, onBack: () => void): HTMLElement {
  const run = getRun();
  const top = h('div.session-top', null, h('button.back', { type: 'button', 'data-back': true, onclick: onBack }, icon('back', 22), 'Back'));
  return run ? renderRunning(ctx, run, top, onBack) : renderSetup(ctx, top);
}

function renderSetup(ctx: Ctx, top: HTMLElement): HTMLElement {
  let cfg = getCfg();
  const total = h('p.muted.small.it-total');
  const showTotal = () => (total.textContent = `About ${minutes(cfg)} min`);
  const tile = (label: string, key: keyof IntervalCfg, step: number, unit: string) => {
    const val = h('span.it-num');
    const show = () => val.replaceChildren(String(cfg[key]), unit ? h('span.it-unit', null, unit) : '');
    const change = (d: number) => {
      cfg = cleanCfg({ ...cfg, [key]: cfg[key] + d });
      show();
      showTotal();
    };
    show();
    return h('div.it-tile', null,
      h('span.it-label', null, label),
      val,
      h('div.it-step', null,
        h('button.it-btn', { type: 'button', 'aria-label': `Less ${label}`, onclick: () => change(-step) }, icon('minus', 18)),
        h('button.it-btn', { type: 'button', 'aria-label': `More ${label}`, onclick: () => change(step) }, icon('plus', 18))));
  };
  showTotal();
  return h('main.screen', null, top,
    h('header.session-head', null, h('div', null, h('p.overline', null, 'Not logged'), h('h1', null, 'Interval timer'))),
    h('div.it-tiles', null,
      tile('Work', 'workSec', 5, 's'),
      tile('Rest', 'restSec', 5, 's'),
      tile('Rounds', 'rounds', 1, '')),
    total,
    h('button.primary.wide', {
      type: 'button',
      onclick: () => {
        localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
        ctx.timer.stop();
        ctx.timer.unlockAudio();
        const r = startRun(cfg, Date.now());
        setRun(r);
        ctx.timer.cueAt(cueTimes(r, Date.now()));
        ctx.rerender();
        window.scrollTo(0, 0);
      },
    }, 'Start'));
}

function renderRunning(ctx: Ctx, initial: IntervalRun, top: HTMLElement, onBack: () => void): HTMLElement {
  let run = initial;
  const c = run.cfg;
  const update = (next: IntervalRun) => {
    run = next;
    setRun(run);
    ctx.timer.unlockAudio();
    ctx.timer.cueAt(cueTimes(run, Date.now()));
    ctx.rerender();
  };
  const end = () => {
    setRun(null);
    ctx.timer.cueAt([]);
    onBack();
  };

  const p = position(run, Date.now());
  const seg = p.seg;
  const paused = run.pausedAt !== null;
  const segs = schedule(c);
  const total = totalSec(c) * 1000;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 236 236');
  const circle = (stroke: string) => {
    const el = document.createElementNS(NS, 'circle');
    for (const [k, v] of Object.entries({ cx: 118, cy: 118, r: R, fill: 'none', stroke, 'stroke-width': 14 })) el.setAttribute(k, String(v));
    return el;
  };
  const arc = circle(seg?.kind === 'work' || !seg ? 'var(--accent)' : '#a1a1aa');
  arc.setAttribute('stroke-linecap', 'round');
  arc.setAttribute('transform', 'rotate(-90 118 118)');
  svg.append(circle('var(--surface-2)'), arc);
  const time = h('div.fs-time');
  const nextLine = !seg
    ? `${c.rounds} rounds done`
    : seg.kind === 'work'
      ? seg.round < c.rounds && c.restSec ? `then ${c.restSec} s rest` : seg.round < c.rounds ? `then ${c.workSec} s work` : 'last round'
      : `then ${c.workSec} s work`;
  const ring = h('div.fs-ring', null, svg, h('div.fs-ring-in', null,
    h(seg?.kind === 'work' || !seg ? 'div.fs-phase' : 'div.fs-phase.rest', null, seg ? (paused ? 'PAUSED' : PHASE[seg.kind]) : 'DONE'),
    time,
    h('div.fs-sub', null, nextLine)));

  // Timeline: every work (tall) and rest (short) block; the current one fills as it runs.
  const blocks = segs.map((s, i) => (s.kind === 'ready' ? null : { s, i, el: h(`span.it-seg.${s.kind}`, { style: `flex:${s.dur}` }) }));
  const bar = h('div.it-bar', null, blocks.map((b) => b?.el ?? null));
  const doneRounds = !seg ? c.rounds : seg.round - 1;
  const left = h('span.num');

  const draw = () => {
    const now = Date.now();
    const q = position(run, now);
    if (q.index !== p.index) return ctx.rerender();
    left.textContent = `${clock(total - Math.min(total, elapsedMs(run, now)))} left`;
    for (const b of blocks) {
      if (!b) continue;
      const pct = !q.seg || b.i < q.index ? 100 : b.i > q.index ? 0 : 100 * (1 - q.remainingMs / (b.s.dur * 1000));
      b.el.style.setProperty('--fill', `${pct}%`);
    }
    if (!q.seg) {
      time.textContent = clock(total);
      arc.setAttribute('stroke-dasharray', `${CIRC} ${CIRC}`);
      return;
    }
    time.textContent = clock(q.remainingMs);
    arc.setAttribute('stroke-dasharray', `${CIRC * (q.remainingMs / (q.seg.dur * 1000))} ${CIRC}`);
  };

  const screen = h('main.screen', null,
    h('div.it-top', null, top, h('span.fs-chip', null, `${seg ? seg.round : c.rounds} / ${c.rounds}`)),
    ring,
    bar,
    h('div.it-bar-cap', null, h('span', null, `${doneRounds} of ${c.rounds} rounds done`), left),
    seg
      ? h('div.it-controls', null,
          h('button.it-side', { type: 'button', onclick: () => { if (confirm('Stop the timer?')) end(); } }, 'Stop'),
          h('button.it-main', { type: 'button', 'aria-label': paused ? 'Resume' : 'Pause', onclick: () => update(paused ? resume(run, Date.now()) : pause(run, Date.now())) },
            icon(paused ? 'play' : 'pause', 34)),
          h('button.it-side', { type: 'button', onclick: () => update(skip(run, Date.now())) }, 'Skip'))
      : h('button.primary.wide.it-close', { type: 'button', onclick: end }, 'Close'));
  draw();
  const iv = setInterval(() => (screen.isConnected ? draw() : clearInterval(iv)), 200);
  return screen;
}
