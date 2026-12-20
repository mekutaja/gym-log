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

## Round 2 — 20.12.2026

Checked against round 1, `docs/plan.md` (done, Progress next, Suggestions, Small wins, backlog) and `src/`. Nothing below repeats them.
Lock screen display is not re-proposed: it needs the native wrapper already in the backlog.
Leaning on what the owner liked in round 1: quiet, practical, small, plus one light fun one.

Ranked, best first.

### 1. Last time's note shows up next time
Status: `NO (owner not interested, 20.12.2026)`
- **Idea:** If an exercise had a note last time, show it under the "Last" line, dimmed: "Note: seat 4, pin 7" or "wrist felt off". Read-only; today's note starts empty as now.
- **Why:** Notes are written today but never seen again during the next workout. Machine settings (seat height, cable pin, bench angle) and niggles are exactly what you want to know before the first set, not after digging in History.
- **Effort:** S. Data is already there (`lastLog(...).note`). One dimmed line → design variants.
- **Catch:** Old notes can go stale ("wrist off" shown again after it healed). Shows only the most recent note, so writing a new one or leaving it blank once makes it go away.

### 2. Jump to the next exercise when one is done
Status: `CHOSEN → plan` (20.12.2026)
- **Idea:** When the last set of a card is logged in a live workout, smoothly scroll the next unfinished card to the top.
- **Why:** Removes a scroll-and-find after every exercise (7–8 times a workout), with sweaty hands. No new UI and no decision.
- **Effort:** S. Logic only, no design variants.
- **Catch:** Surprising if you're out of order or going back to fix a set; only fires on the tap that finishes a card, never while editing History. Must not fight the rest timer or the keyboard. Test on the iPhone.

### 3. "Later" for a busy machine
Status: `NO (owner not interested, 20.12.2026)`
- **Idea:** One button in a card's footer that moves the exercise to the end of today's list. Nothing logged, rotation untouched.
- **Why:** At ~19:30–20:00 the cable stack or leg press is often taken. Today you either wait or scroll around and do things out of order; this keeps the list in the order you actually do it (and makes #2 work better).
- **Effort:** S. Logic trivial; one footer button → design variants. Main lift probably excluded (it should stay first).
- **Catch:** One more button in a footer that already has Set +/−, Note, Swap, Remove. Could live behind Swap or a long-press instead, to keep the card calm.

### 4. Supersets for accessory pairs
Status: `NO (owner not interested, 20.12.2026)`
- **Idea:** Mark two non-main exercises in a day as a pair (e.g. Lateral raise + Overhead cable extension). In the workout they alternate set by set; the rest timer runs once after each pair, not after each set.
- **Why:** Evening sessions are long. A 2025 meta-analysis found supersets cut session time with no difference in hypertrophy or max strength vs normal sets, and non-competing (agonist–antagonist) pairs even allowed more reps ([Zhang et al., Sports Med 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12011898/)). Pairs well with the finish-time estimate.
- **Effort:** M. Program editor (pairing) + workout cards (grouped display) + rest timer logic → design variants.
- **Catch:** Same review: more perceived effort and muscle damage. Same-muscle pairs lower volume, so only pair non-competing muscles. Needs two stations free at once, harder in a busy gym. Biggest item in this round.

### 5. Strength vs bodyweight on the Main lifts
Status: `NO (owner not interested, 20.12.2026)`
- **Idea:** In the planned Progress tiles, one small extra line per Main lift: e1RM ÷ bodyweight, e.g. "Bench 0.95× BW, ↑ from 0.88×".
- **Why:** On a cut, the raw e1RM can stay flat while you get lighter. Ratio going up tells you the cut is working without losing strength, using bodyweight data you already log.
- **Effort:** S, but only once Progress (#4 in plan) is built. Logic + one line → design variants.
- **Catch:** "Holding strength while losing weight means muscle is kept" is a common rule of thumb, **unverified** as a reliable proxy. Needs a bodyweight near each date; quiet when there isn't one. One more number on a tile, so could be tap-to-show.

### 6. Year in gym (fun)
Status: `NO (owner not interested, 20.12.2026)`
- **Idea:** From 31.12 to mid-January, one dismissible card at the top of History: workouts this year, heaviest set per Main lift, biggest e1RM jump, most-used Rotate exercise. Shown once a year, then gone.
- **Why:** A light look back with zero guilt: it only lists what happened, no "missed" anything.
- **Effort:** S–M. Logic from existing sessions + one card → design variants.
- **Catch:** This year it would only cover the weeks the app has been in use, so it might be thin; could wait until December 2027. Overlaps slightly with lifetime milestones; must stay once a year to avoid becoming noise.

### Considered and dropped
- **Lighter pre-fill after a long break:** gaps between gym sessions are rarely long enough to matter, and the deload logic already covers stalls. Would add a message that can read as guilt.
- **Backup reminder on the finish screen:** Settings already shows backup age; a prompt after workouts is the kind of noise you removed once. Still worth an occasional manual backup, since data lives only on the phone.
- **Vibration at rest end:** iOS Safari has no Vibration API (already noted in `restTimer.ts`); needs the native wrapper in the backlog.
