/**
 * Move a number by whole steps on its step grid (e.g. 2.5 kg). A value off the grid
 * snaps to the grid line in the direction of travel first. Never below `min`.
 */
export function stepValue(v: number, steps: number, step: number, min = 0): number {
  if (steps === 0) return v;
  const k = v / step;
  const onGrid = Math.abs(k - Math.round(k)) < 1e-9;
  const base = onGrid ? Math.round(k) : steps > 0 ? Math.ceil(k) - 1 : Math.floor(k) + 1;
  const out = (base + steps) * step;
  return Math.max(min, Math.round(out * 100) / 100);
}
