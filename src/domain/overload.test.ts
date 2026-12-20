import { describe, expect, it } from 'vitest';
import { nextWeight, overloadSuggestion } from './overload';
import { log, sets } from './testkit';
import type { Exercise } from './types';

const bench: Exercise = { id: 'bench', name: 'Bench', region: 'upper', incrementKg: 2.5 };
const squat: Exercise = { id: 'squat', name: 'Squat', region: 'lower', incrementKg: 5 };
const t = { sets: 3, repMin: 6, repMax: 10 };

describe('nextWeight for dumbbells', () => {
  const db: Exercise = { id: 'curl', name: 'Curl', region: 'upper', incrementKg: 2.5, equipment: 'dumbbell' };
  it('+1 kg up to 10 kg, then +2 kg', () => {
    expect([6, 9, 9.5, 10, 12, 11].map((kg) => nextWeight(kg, db))).toEqual([7, 10, 10, 12, 14, 12]);
  });
  it('drives the add-weight hint', () => {
    expect(overloadSuggestion(log('curl', sets('8x10', '8x10', '8x10'), t), db)).toBe(9);
  });
});

describe('overloadSuggestion', () => {
  it('suggests +increment when every target set hit the top of the range', () => {
    expect(overloadSuggestion(log('bench', sets('60x10', '60x10', '60x11'), t), bench)).toBe(62.5);
    expect(overloadSuggestion(log('squat', sets('100x8', '100x8', '100x8'), { sets: 3, repMin: 6, repMax: 8 }), squat)).toBe(105);
  });

  it('stays quiet if any target set fell short', () => {
    expect(overloadSuggestion(log('bench', sets('60x10', '60x10', '60x9'), t), bench)).toBeNull();
  });

  it('stays quiet if fewer sets than the target were logged', () => {
    expect(overloadSuggestion(log('bench', sets('60x10', '60x10', '60'), t), bench)).toBeNull();
  });

  it('ignores extra sets beyond the target', () => {
    expect(overloadSuggestion(log('bench', sets('60x10', '60x10', '60x10', '60x6'), t), bench)).toBe(62.5);
  });

  it('builds on the lightest target set when weights varied (conservative)', () => {
    expect(overloadSuggestion(log('bench', sets('62.5x10', '60x10', '60x10'), t), bench)).toBe(62.5);
  });

  it('never fires for one-offs, bodyweight, or missing history', () => {
    expect(overloadSuggestion(log('bench', sets('60x10', '60x10', '60x10'), null), bench)).toBeNull();
    expect(overloadSuggestion(log('bench', sets('0x10', '0x10', '0x10'), t), bench)).toBeNull();
    expect(overloadSuggestion(null, bench)).toBeNull();
  });
});
