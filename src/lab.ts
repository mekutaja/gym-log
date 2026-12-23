import { defaultData } from './domain/defaults';
import { nextWeight } from './domain/overload';
import { startSession } from './domain/sessionBuilder';
import { suggest, withSuggestion } from './domain/suggest';
import type { AppData } from './domain/types';
import { dateKey, weekStartKey } from './lib/dates';

/** Made-up lifter: nine weeks of A/B/C at three workouts a week. Never anyone's real log. */
const START: Record<string, number> = {
  'bench-press': 50, 'seated-cable-row': 45, 'db-romanian-deadlift': 18, 'leg-press': 100, 'hack-squat': 60, 'leg-extension': 40, 'cable-lateral-raise': 5,
  'overhead-cable-extension': 17.5, 'incline-db-curl': 8, 'side-bend': 14, squat: 60, 'incline-db-press': 16, 'machine-chest-press': 35, 'leg-curl': 35,
  'seated-row-machine': 40, 'wide-grip-cable-row': 40, 'cable-rear-delt-fly': 5, 'db-reverse-fly': 6, 'leaning-lateral-raise': 6, 'calf-raise': 50, 'cable-woodchop': 15,
  'lat-pulldown': 50, 'walking-lunge': 12, 'machine-shoulder-press': 30, 'seated-db-shoulder-press': 14, 'pec-deck': 40, 'db-fly': 10, 'preacher-curl': 20,
  'face-away-cable-curl': 7.5, 'hammer-curl': 10, 'triceps-pushdown': 25,
};
export const scene = () => location.hash.replace(/^#\/?/, '');

export function seed(): AppData {
  const data = defaultData();
  data.settings.weightGoal = 'keep';
  let r = 11;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const gap = scene().startsWith('away') ? 23 : 2;
  const N = 27; // ends on a C day, so A is next
  const end = new Date();
  end.setHours(18, 5, 0, 0);
  for (let i = 0; i < N; i++) {
    const k = N - 1 - i;
    const at = end.getTime() - (gap + Math.floor(k / 3) * 7 + [0, 2, 4][k % 3]) * 86_400_000;
    const s = startSession(data, data.program.order[i % 3], at, `s${i}`);
    s.exercises = s.exercises.map((l) => withSuggestion(l, data.exercises.find((e) => e.id === l.exerciseId), data.sessions));
    let t = at + 5 * 60_000;
    for (const l of s.exercises) {
      const ex = data.exercises.find((e) => e.id === l.exerciseId)!;
      const { repMin, repMax } = l.target!;
      const seen = data.sessions.filter((x) => x.exercises.some((e) => e.exerciseId === l.exerciseId)).length;
      const tip = suggest(ex, l.target!, data.sessions);
      const kg = seen ? tip.kg ?? 0 : ex.bodyweight ? 0 : START[ex.id] ?? nextWeight(5, ex);
      const base = tip.kind === 'up' || !seen ? repMin + 1 : repMax - (rnd() < 0.55 ? 0 : 1);
      l.sets.forEach((x, j) => {
        t += (ex.compound ? 172 : 118) * 1000;
        Object.assign(x, { kg, reps: Math.max(repMin, base - (rnd() < 0.3 && j ? 1 : 0)), done: true, doneAt: t });
      });
    }
    s.finishedAt = s.updatedAt = t;
    data.sessions.push(s);
  }
  const day = (n: number) => dateKey(new Date(Date.now() - n * 86_400_000));
  data.settings.deloadWeeks = [weekStartKey(new Date(Date.now() - (gap + 26) * 86_400_000))];
  data.bodyweight = [30, 23, 16, 9, 2].map((n, i) => ({ date: day(n), kg: 74.6 + [0, 0.2, 0, 0.3, 0.2][i] }));
  return data;
}
