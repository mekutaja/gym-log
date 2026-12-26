import { describe, expect, it } from 'vitest';
import { normalizeExercises } from './migrate';

describe('cables', () => {
  it('go back to 2.5 kg steps after the short-lived 5 kg version', () => {
    const [row] = normalizeExercises([{ id: 'seated-cable-row', name: 'Seated cable row', region: 'upper', incrementKg: 5, equipment: 'other', stack: true } as never]);
    expect(row.incrementKg).toBe(2.5);
    expect(row).not.toHaveProperty('stack');
  });
});
