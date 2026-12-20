/** A plain interval timer: work, rest, repeat. Nothing is logged. */
export interface IntervalCfg {
  workSec: number;
  restSec: number;
  rounds: number;
}

export const DEFAULT_CFG: IntervalCfg = { workSec: 40, restSec: 20, rounds: 8 };
export const READY_SEC = 10;

export interface Segment {
  kind: 'ready' | 'work' | 'rest';
  /** Seconds from the start. */
  start: number;
  dur: number;
  round: number; // 1-based
}

export function schedule(c: IntervalCfg): Segment[] {
  const out: Segment[] = [];
  let t = 0;
  const push = (kind: Segment['kind'], dur: number, round: number) => {
    if (dur <= 0) return;
    out.push({ kind, start: t, dur, round });
    t += dur;
  };
  push('ready', READY_SEC, 1);
  for (let r = 1; r <= c.rounds; r++) {
    push('work', c.workSec, r);
    if (r < c.rounds) push('rest', c.restSec, r + 1);
  }
  return out;
}

export const totalSec = (c: IntervalCfg) => {
  const s = schedule(c).at(-1)!;
  return s.start + s.dur;
};

/** A running timer. Elapsed = (pausedAt ?? now) − startedAt + offsetMs. Wall-clock based: survives a locked screen. */
export interface IntervalRun {
  cfg: IntervalCfg;
  startedAt: number;
  pausedAt: number | null;
  offsetMs: number;
}

export const startRun = (cfg: IntervalCfg, now: number): IntervalRun => ({ cfg, startedAt: now, pausedAt: null, offsetMs: 0 });

export const elapsedMs = (run: IntervalRun, now: number) => (run.pausedAt ?? now) - run.startedAt + run.offsetMs;

export interface Position {
  /** null once the timer is over. */
  seg: Segment | null;
  index: number;
  remainingMs: number;
}

export function position(run: IntervalRun, now: number): Position {
  const segs = schedule(run.cfg);
  const e = elapsedMs(run, now) / 1000;
  const index = segs.findIndex((s) => e < s.start + s.dur);
  if (index < 0) return { seg: null, index: segs.length, remainingMs: 0 };
  const seg = segs[index];
  return { seg, index, remainingMs: (seg.start + seg.dur - e) * 1000 };
}

export const pause = (run: IntervalRun, now: number): IntervalRun => (run.pausedAt === null ? { ...run, pausedAt: now } : run);

export const resume = (run: IntervalRun, now: number): IntervalRun =>
  run.pausedAt === null ? run : { ...run, startedAt: run.startedAt + (now - run.pausedAt), pausedAt: null };

/** Jump to the start of the next segment. */
export function skip(run: IntervalRun, now: number): IntervalRun {
  const p = position(run, now);
  return p.seg ? { ...run, offsetMs: run.offsetMs + p.remainingMs } : run;
}

/** Epoch ms of each upcoming segment change while running (for beeps). high = work starts or the end. */
export function cueTimes(run: IntervalRun, now: number): { at: number; high: boolean }[] {
  if (run.pausedAt !== null) return [];
  const base = now - elapsedMs(run, now);
  const segs = schedule(run.cfg);
  const out = segs.slice(1).map((s) => ({ at: base + s.start * 1000, high: s.kind === 'work' }));
  out.push({ at: base + totalSec(run.cfg) * 1000, high: true });
  return out.filter((x) => x.at > now);
}

/** Clamp user input to something sane. */
export function cleanCfg(c: Partial<IntervalCfg> | null | undefined): IntervalCfg {
  const n = (v: unknown, lo: number, hi: number, d: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;
  return {
    workSec: n(c?.workSec, 5, 600, DEFAULT_CFG.workSec),
    restSec: n(c?.restSec, 0, 600, DEFAULT_CFG.restSec),
    rounds: n(c?.rounds, 1, 50, DEFAULT_CFG.rounds),
  };
}
