import { seed } from '../lab';
import { newId } from '../store';
import { startSession } from './sessionBuilder';
import { withSuggestion } from './suggest';
import type { DayType } from './types';
(globalThis as { location?: unknown }).location ??= { hash: '' };
export function seedAt(d: DayType) { const data = seed(); const s = startSession(data, d, Date.now(), newId()); s.exercises = s.exercises.map((l) => withSuggestion(l, data.exercises.find((e) => e.id === l.exerciseId), data.sessions)); return { data, s }; }
