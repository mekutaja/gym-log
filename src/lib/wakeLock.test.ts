import { describe, expect, it } from 'vitest';
import { ScreenAwake, type WakeLockApi } from './wakeLock';

function fake() {
  const locks: { released: boolean; fire: () => void }[] = [];
  const api: WakeLockApi = {
    async request() {
      let onRelease = () => {};
      const l = {
        released: false,
        fire: () => onRelease(),
        async release() { l.released = true; onRelease(); },
        addEventListener: (_t: 'release', f: () => void) => { onRelease = f; },
      };
      locks.push(l);
      return l;
    },
  };
  return { api, locks };
}
const tick = () => new Promise((r) => setTimeout(r));

describe('ScreenAwake', () => {
  it('holds one lock while wanted and releases it when not', async () => {
    const { api, locks } = fake();
    const a = new ScreenAwake(api, () => true);
    a.want(true);
    a.want(true);
    await tick();
    expect(a.held).toBe(true);
    expect(locks).toHaveLength(1);
    a.want(false);
    expect(locks[0].released).toBe(true);
    expect(a.held).toBe(false);
  });

  it('takes a new lock on resume after the browser dropped it', async () => {
    const { api, locks } = fake();
    const a = new ScreenAwake(api, () => true);
    a.want(true);
    await tick();
    locks[0].fire(); // app went to the background
    expect(a.held).toBe(false);
    a.resume();
    await tick();
    expect(a.held).toBe(true);
    expect(locks).toHaveLength(2);
  });

  it('does nothing when hidden, unwanted or unsupported', async () => {
    const { api, locks } = fake();
    new ScreenAwake(api, () => false).want(true);
    new ScreenAwake(api, () => true).resume();
    new ScreenAwake(undefined, () => true).want(true);
    await tick();
    expect(locks).toHaveLength(0);
  });

  it('lets go if switched off while the request was in flight', async () => {
    const { api, locks } = fake();
    const a = new ScreenAwake(api, () => true);
    a.want(true);
    a.want(false);
    await tick();
    expect(locks[0].released).toBe(true);
    expect(a.held).toBe(false);
  });
});
