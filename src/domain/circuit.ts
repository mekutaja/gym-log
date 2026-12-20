import type { ExerciseLog, Session } from './types';

/** A timed fun circuit: every station for workSec, restSec between, roundRestSec between rounds. */
export interface Circuit {
  id: string;
  name: string;
  rounds: number;
  workSec: number;
  restSec: number;
  roundRestSec: number;
  stations: string[]; // exercise ids
}

export const CIRCUITS: Circuit[] = [
  { id: 'kb-bosu', name: 'KB & BOSU circuit', rounds: 4, workSec: 40, restSec: 20, roundRestSec: 60,
    stations: ['kb-swing', 'bosu-squat-jump', 'goblet-squat', 'plank-shoulder-tap'] },
  { id: 'kb-flow', name: 'Kettlebell flow', rounds: 4, workSec: 40, restSec: 20, roundRestSec: 60,
    stations: ['kb-swing', 'kb-clean-press', 'kb-reverse-lunge', 'kb-gorilla-row'] },
  { id: 'core-bosu', name: 'Core & BOSU', rounds: 3, workSec: 30, restSec: 15, roundRestSec: 45,
    stations: ['bosu-mountain-climber', 'dead-bug', 'russian-twist', 'hollow-hold', 'bosu-squat-jump'] },
];

export const READY_SEC = 10;

export interface Segment {
  kind: 'ready' | 'work' | 'rest' | 'roundRest';
  /** Seconds from the start of the circuit. */
  start: number;
  dur: number;
  round: number; // 1-based
  station: number; // index of the station being worked, or coming up next during a rest
}

export function schedule(c: Circuit): Segment[] {
  const out: Segment[] = [];
  let t = 0;
  const push = (kind: Segment['kind'], dur: number, round: number, station: number) => {
    out.push({ kind, start: t, dur, round, station });
    t += dur;
  };
  push('ready', READY_SEC, 1, 0);
  for (let r = 1; r <= c.rounds; r++) {
    c.stations.forEach((_, i) => {
      push('work', c.workSec, r, i);
      const lastStation = i === c.stations.length - 1;
      if (!lastStation) push('rest', c.restSec, r, i + 1);
      else if (r < c.rounds) push('roundRest', c.roundRestSec, r + 1, 0);
    });
  }
  return out;
}

export const totalSec = (c: Circuit) => {
  const s = schedule(c).at(-1)!;
  return s.start + s.dur;
};

/** A running circuit. Elapsed = (pausedAt ?? now) − startedAt + offsetMs. Wall-clock based: survives a locked screen. */
export interface CircuitRun {
  circuitId: string;
  startedAt: number;
  pausedAt: number | null;
  offsetMs: number;
}

export const startRun = (c: Circuit, now: number): CircuitRun => ({ circuitId: c.id, startedAt: now, pausedAt: null, offsetMs: 0 });

export const elapsedMs = (run: CircuitRun, now: number) => (run.pausedAt ?? now) - run.startedAt + run.offsetMs;

export interface Position {
  /** null once the circuit is over. */
  seg: Segment | null;
  index: number;
  remainingMs: number;
}

export function position(c: Circuit, run: CircuitRun, now: number): Position {
  const segs = schedule(c);
  const e = elapsedMs(run, now) / 1000;
  const index = segs.findIndex((s) => e < s.start + s.dur);
  if (index < 0) return { seg: null, index: segs.length, remainingMs: 0 };
  const seg = segs[index];
  return { seg, index, remainingMs: (seg.start + seg.dur - e) * 1000 };
}

export const pause = (run: CircuitRun, now: number): CircuitRun => (run.pausedAt === null ? { ...run, pausedAt: now } : run);

export const resume = (run: CircuitRun, now: number): CircuitRun =>
  run.pausedAt === null ? run : { ...run, startedAt: run.startedAt + (now - run.pausedAt), pausedAt: null };

/** Jump to the start of the next segment. */
export function skip(c: Circuit, run: CircuitRun, now: number): CircuitRun {
  const p = position(c, run, now);
  return p.seg ? { ...run, offsetMs: run.offsetMs + p.remainingMs } : run;
}

/** Epoch ms of each upcoming segment change while running (for beeps). high = work starts. */
export function cueTimes(c: Circuit, run: CircuitRun, now: number): { at: number; high: boolean }[] {
  if (run.pausedAt !== null) return [];
  const base = now - elapsedMs(run, now);
  const segs = schedule(c);
  const out = segs.slice(1).map((s) => ({ at: base + s.start * 1000, high: s.kind === 'work' }));
  const last = segs.at(-1)!;
  out.push({ at: base + (last.start + last.dur) * 1000, high: true });
  return out.filter((x) => x.at > now);
}

/**
 * The finished circuit as a workout: one set per station per round worked,
 * counting a station that was at least half done.
 */
export function circuitSession(c: Circuit, run: CircuitRun, now: number, id: string): Session {
  const e = elapsedMs(run, now) / 1000;
  const logs: ExerciseLog[] = c.stations.map((exerciseId) => ({ exerciseId, target: null, sets: [], note: '' }));
  for (const s of schedule(c)) {
    if (s.kind !== 'work') continue;
    const worked = Math.min(s.dur, Math.max(0, e - s.start));
    if (worked >= s.dur / 2)
      logs[s.station].sets.push({ kg: null, reps: null, done: true, secs: Math.round(worked), doneAt: run.startedAt + (s.start + worked) * 1000 });
  }
  const end = run.startedAt + Math.min(e, totalSec(c)) * 1000;
  return { id, day: 'fun', startedAt: run.startedAt, updatedAt: now, deload: false, finishedAt: end, exercises: logs.filter((l) => l.sets.length) };
}
