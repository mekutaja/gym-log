import { scene } from './lab';
import type { Ctx } from './ui/today';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const tap = async (text: string) => {
  const b = [...document.querySelectorAll<HTMLElement>('button')].filter((x) => x.textContent?.includes(text)).at(-1);
  b?.click();
  await wait(60);
};
/** Opens the app at a moment by pressing its own buttons: #time, #hurts, #hotel, #away, #taken, #late */
export async function runScene(ctx: Ctx): Promise<void> {
  const s = scene();
  if (s === 'time-b' || s === 'hurts-b') await tap('Not a normal day?');
  if (s === 'time-b') await tap('30 min');
  if (s === 'hurts-b') await tap('Knee');
  if (['time', 'hurts', 'hotel'].includes(s)) await tap('Not a normal day?');
  if (s === 'hurts') { await tap('Hurts'); await tap('Shoulder'); }
  if (s === 'hotel') { await tap('Equipment'); await tap('Nothing'); }
  if (s === 'taken' || s === 'late' || s === 'away-in') await tap('Start workout');
  if (s === 'taken') {
    document.querySelector<HTMLElement>('.name-btn, .card-head.tap')?.click();
    await wait(60);
    await tap("Can't do this one");
  }
  if (s === 'late') {
    const live = ctx.store.data.sessions.at(-1)!;
    // 41 minutes in, three exercises done: slower than planned
    live.startedAt = Date.now() - 41 * 60_000;
    let t = live.startedAt;
    live.exercises.slice(0, 3).forEach((e) => e.sets.forEach((x) => { t += 4.4 * 60_000; Object.assign(x, { reps: e.target!.repMax - 1, done: true, doneAt: t }); }));
    ctx.rerender();
    await tap('Something changed?');
  }
}
