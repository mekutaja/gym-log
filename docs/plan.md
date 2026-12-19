# Gym Log — plan

Agreed with the owner on 19.12.2026. Each part ships on its own, in this order.

## Done
- Phase 1–3 (MVP): rotation, per-set logging, pre-fill, add-weight hint, notes, rest timer, program editor,
  offline PWA, JSON/CSV export/import, orange dark design, Back / Resume / Discard.

## 1. History (done)
- New tab. Tabs become: Today · History · Progress · Program · Settings.
- List grouped by week: "Week of 14.12 · 3 workouts · Deload". Row: "Push · Fri 18.12 · 17 sets · Bench 62.5 × 8".
  No "missed" markers.
- Open a past workout: same cards as a live workout, no rest timer, changes save immediately.
  Edit sets, notes, exercises, date/time. Day type cannot be changed. Delete at the bottom, with confirm.
- "+ Log past workout" with a date picker. Counts in the rotation by its date.

## 2. Progress dashboard
- Top: one tile per Main lift (Bench, Lat pulldown, Squat): current e1RM, change vs 4 weeks ago (↑/↓/→ %), mini chart.
- Then: workouts per week, weekly volume per day type, recent PRs, flagged exercises, all exercises.
- Ranges: 3 months (default) / 6 months / 1 year / All.
- Metric per exercise: e1RM + top set for 6–12 rep lifts; top weight + total reps for high-rep accessories
  (target repMin > 12); best reps for bodyweight.
- PRs: best e1RM and heaviest weight. Quiet "PR" badge on the set when logged.
- No streaks, no guilt.

## 3. Main / Keep / Rotate
- Main: one per day, always first, can be removed from one workout, never swapped.
- Keep: always in. Rotate: a position with 2–3 alternatives; next = least recently done. Rotates through deloads.
- Swap button in the workout for Rotate exercises only.
- Each alternative has its own sets/reps, starting from the position's target.
- Program editor: Main / Keep / Rotate switch, alternatives list.
- Existing exercises become the first alternative of their position; history kept. Dropped exercises keep history.
- New program (from `docs/research/exercise-selection.md`):

| Day | Main | Keep | Rotate |
|---|---|---|---|
| Push | Bench press | Incline DB press · Lateral raise · Overhead cable extension | Shoulder press (machine / seated DB) · Chest fly (cable / pec deck / DB) |
| Pull | Lat pulldown (neutral) | Seated cable row · Incline DB curl | Row 2 (chest-supported DB / one-arm DB / T-bar) · Rear delts (face pull / reverse pec deck) · Biceps 2 (preacher / cable / hammer) |
| Legs | Squat (full depth) | Romanian deadlift · Seated leg curl · Standing calf raise | Quad machine (leg press / hack squat / leg extension) · Single leg (Bulgarian split squat / walking lunges / step-ups) |

- Starting targets for new exercises (owner may correct): overhead extension 3×10–12, incline curl 3×10–12,
  biceps 2 alternatives 2×12, row 2 alternatives 3×10, rear delts 2×15, leg extension / hack squat 3×10–12,
  split squat / step-ups 2×10 per leg, seated leg curl 2×10–12, standing calf raise 3×10–15. Step +2.5 kg.

## 4. Suggestions
- Weights: Add (all target sets at top of range) · Hold (in range) · Repeat (missed bottom once) ·
  Drop ≈5% to plate step (missed bottom twice in a row at the same weight). None in deload weeks.
- A Rotate exercise coming back: pre-fill from its last time, "Last · 3 wk ago".
- Health flags (Progress and Program only): stalled = no e1RM gain over its last 4 sessions;
  skipped = removed or swapped away 2 times in a row.

## Backlog (next, after 1–4)
- Exercise library: suggest new alternatives per movement/muscle (content needs review).
- Bodyweight log (weekly) and protein check-in (~150–160 g/day).
- Habit check-in: sweets kept out of the house today, yes/no.
- Strava: runs and rides in the weekly view (needs a small server for the Strava login).
- Training review: weekly volume, frequency, rest, RIR, deloads, recomposition vs evidence.
  Findings in `docs/research/program-review.md`; awaiting owner decision (may change parts 3–4).
- Native iPhone wrapper (Capacitor) if the missing lock-screen timer alert and vibration become a problem.
