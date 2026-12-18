export interface RestTimer {
  /** Epoch ms when rest ends. Based on wall-clock time, so it survives a locked screen. */
  endsAt: number;
  durationSec: number;
}

export function startTimer(durationSec: number, now: number): RestTimer {
  return { endsAt: now + durationSec * 1000, durationSec };
}

export function remainingSec(t: RestTimer, now: number): number {
  return Math.max(0, Math.ceil((t.endsAt - now) / 1000));
}

export function adjustTimer(t: RestTimer, deltaSec: number): RestTimer {
  return { ...t, endsAt: t.endsAt + deltaSec * 1000 };
}

export function formatClock(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
