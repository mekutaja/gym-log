# Ideas

Proposals from the brainstorming captain (`.claude/agents/brainstorm-captain.md`).
Status is set by the owner only: `PROPOSED — awaiting owner`, `CHOSEN → plan`, `PARKED`, `NO (reason)`.

## Round 1 — 20.12.2026

Checked against `docs/plan.md` (done, Progress next, Suggestions, backlog). Nothing below repeats a planned item.
Strava context used: gym sessions mostly start ~19:30–20:00 and last 50–85 min; club run is Wednesday evening.

Ranked, best first.

### 1. Keep the screen awake during a workout
Status: `CHOSEN → plan` (20.12.2026)
- **Idea:** While a workout is in progress, hold a Screen Wake Lock so the phone doesn't lock between sets. Released on Finish / Back / Discard.
- **Why:** Removes the unlock (Face ID + swipe) before nearly every set. No new UI, no new decision.
- **Effort:** S. Logic only, no design variants.
- **Catch:** More battery over a 60–85 min session. Works in Home Screen web apps only from iOS 18.4 (WebKit bug 254545; MDN still lists the old limitation). Must test on the iPhone. Could be a Settings switch if battery hurts.

### 2. Plate math on barbell weights
Status: `PROPOSED — awaiting owner`
- **Idea:** For barbell lifts, show what goes on each side, e.g. "Per side: 20 + 1.25". Shown only when you tap the kg field, not always.
- **Why:** No mental arithmetic with a 20 kg bar when tired. Squat and bench are both Main lifts, so it's used every workout.
- **Effort:** S. Logic is trivial; placement is visual → needs 2–3 variants. Needs bar weight (default 20 kg) and the gym's plate set in Settings.
- **Catch:** Wrong if the gym's plates differ from the defaults. Only covers `equipment: 'barbell'`.

### 3. "Short on time" trim
Status: `PROPOSED — awaiting owner`
- **Idea:** One tap at the start: keep the Main lift as is, cut every other exercise to 2 sets (or drop the last 1–2 positions). Skipped positions come up first next time through the normal rotation.
- **Why:** Evening sessions run 50–85 min. On a busy day a 35-minute workout beats a skipped one, and the app decides what to cut instead of you deciding mid-gym.
- **Effort:** M. Logic (session builder) + one button → design variants.
- **Catch:** Which cut is best is a judgment call; "2 hard sets keep most of the stimulus" is **unverified** for this exact setup. Mustn't feel like a "lesser" workout: no badge, no marker in History.

### 4. Warm-up ramp for the Main lift
Status: `PROPOSED — awaiting owner`
- **Idea:** One quiet line above the Main lift's first set: "Warm-up: 20×10 · 40×5 · 50×3 · 57.5×1", computed from today's pre-filled weight and rounded to plate steps. Not logged.
- **Why:** One less thing to work out on bench/squat days; you start working sets warmed up instead of guessing.
- **Effort:** S. Logic + one line of UI → design variants.
- **Catch:** The ramp percentages (~bar, 50/70/85 %) are common practice, **unverified** as optimal. One more line on the card; Main lift only to keep it quiet.

### 5. "Copy for Strava" summary
Status: `PROPOSED — awaiting owner`
- **Idea:** On Finish, a button copies a short text summary (Main lift top set, sets done, any PRs) to the clipboard, ready to paste into the Strava Weight Training activity your watch already records.
- **Why:** Your Strava gym entries show only time and calories. This makes them meaningful with one tap, no server.
- **Effort:** S. Logic + one button → design variants.
- **Catch:** Still a manual paste. Writing to Strava directly needs OAuth with write scope and a server (same blocker as the Strava backlog item).

### 6. Finish-time estimate
Status: `CHOSEN → plan` (20.12.2026)
- **Idea:** Small text in the workout header: "~25 min left · done ≈ 20:50", from your own average time per set (from `doneAt`).
- **Why:** Evening sessions end late; knowing the finish time helps decide whether to use #3 or push on.
- **Effort:** S. Logic + small visual → design variants.
- **Catch:** One more number on screen. Could be noise; maybe show only when tapped. Skip if #3 is chosen and that's enough.

### 7. Quiet lifetime milestones (fun)
Status: `CHOSEN → plan` (20.12.2026)
- **Idea:** When total lifted weight crosses a milestone (10 t, 50 t, 100 t…), one line on the finish screen: "100 t lifted since you started — about a blue whale."
- **Why:** A rare, light bit of delight with zero guilt: it only ever counts up.
- **Effort:** S. Logic + one line → design variants.
- **Catch:** Tonnage is a vanity number, not a progress measure. Must stay rare (a few times a year) or it becomes the noise you already removed once.

### Considered and dropped
- **Pick the day around club runs** (e.g. avoid Squat day after Wednesday's run): a 2021 meta-analysis found no interference with hypertrophy or max strength from running or cycling (Schumann et al., Sports Med 2021), unlike the older 2012 one (Wilson et al.). Weak case, and it adds a decision. Also needs Strava data, which needs a server.
