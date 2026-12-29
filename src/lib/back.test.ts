import { describe, expect, it } from 'vitest';
import { layersToClose } from './back';

describe('layersToClose', () => {
  it('closes one layer per step back on the same page', () => {
    expect(layersToClose({ depth: 2, url: 'a#/' }, { depth: 1, url: 'a#/' })).toBe(1);
    expect(layersToClose({ depth: 2, url: 'a#/' }, { depth: 0, url: 'a#/' })).toBe(2);
  });
  it('closes nothing when going to another tab, or forward', () => {
    expect(layersToClose({ depth: 1, url: 'a#/' }, { depth: 0, url: 'a#/history' })).toBe(0);
    expect(layersToClose({ depth: 0, url: 'a#/' }, { depth: 1, url: 'a#/' })).toBe(0);
  });
});
