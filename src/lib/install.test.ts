import { describe, expect, it } from 'vitest';
import { installHelp } from './install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

describe('installHelp', () => {
  it('knows the phone', () => {
    expect(installHelp(IPHONE, 5, false)).toBe('ios');
    expect(installHelp(MAC, 5, false)).toBe('ios');
    expect(installHelp(ANDROID, 5, false)).toBe('android');
  });
  it('stays away on a computer and once on the Home Screen', () => {
    expect(installHelp(MAC, 0, false)).toBeNull();
    expect(installHelp(IPHONE, 5, true)).toBeNull();
    expect(installHelp(ANDROID, 5, true)).toBeNull();
  });
});
