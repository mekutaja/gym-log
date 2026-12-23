# Ideas

Proposals from the brainstorming captain (`.claude/agents/brainstorm-captain.md`).
Status is set by the owner only: `PROPOSED — awaiting owner`, `CHOSEN → plan`, `PARKED`, `NO (reason)`.

## Round 1 — 20.12.2026

Checked against `docs/plan.md` (done, Progress next, Suggestions, backlog). Nothing below repeats a planned item.

Ranked, best first.

### 1. Keep the screen awake during a workout
Status: `CHOSEN → plan` (20.12.2026)
- **Idea:** While a workout is in progress, hold a Screen Wake Lock so the phone doesn't lock between sets. Released on Finish / Back / Discard.
- **Why:** Removes the unlock (Face ID + swipe) before nearly every set. No new UI, no new decision.
- **Effort:** S. Logic only, no design variants.
- **Catch:** More battery over a whole workout. Works in Home Screen web apps only from iOS 18.4 (WebKit bug 254545; MDN still lists the old limitation). Must test on the iPhone. Could be a Settings switch if battery hurts.

### 2. Plate math on barbell weights
Status: `PROPOSED — awaiting owner`
- **Idea:** For barbell lifts, show what goes on each side, e.g. "Per side: 20 + 1.25". Shown only when you tap the kg field, not always.
- **Why:** No mental arithmetic with a 20 kg bar when tired. Squat and bench are both Main lifts, so it's used every workout.
- **Effort:** S. Logic is trivial; placement is visual → needs 2–3 variants. Needs bar weight (default 20 kg) and the gym's plate set in Settings.
- **Catch:** Wrong if the gym's plates differ from the defaults. Only covers `equipment: 'barbell'`.

### 3. "Short on time" trim
Status: `CHOSEN → plan` (23.12.2026, as part of "Not a normal day", round 4)
- **Idea:** One tap at the start: keep the Main lift as is, cut every other exercise to 2 sets (or drop the last 1–2 positions). Skipped positions come up first next time through the normal rotation.
- **Why:** On a busy day a 35-minute workout beats a skipped one, and the app decides what to cut instead of you deciding mid-gym.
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
- **Idea:** On Finish, a button copies a short text summary (Main lift top set, sets done, any PRs) to the clipboard, ready to paste into a Strava Weight Training activity.
- **Why:** Strava gym entries recorded by a watch show only time and calories. This makes them meaningful with one tap, no server.
- **Effort:** S. Logic + one button → design variants.
- **Catch:** Still a manual paste. Writing to Strava directly needs OAuth with write scope and a server (same blocker as the Strava backlog item).

### 6. Finish-time estimate
Status: `CHOSEN → plan` (20.12.2026)
- **Idea:** Small text in the workout header: "~25 min left · done ≈ 14:50", from your own average time per set (from `doneAt`).
- **Why:** Knowing the finish time helps decide whether to use #3 or push on.
- **Effort:** S. Logic + small visual → design variants.
- **Catch:** One more number on screen. Could be noise; maybe show only when tapped. Skip if #3 is chosen and that's enough.

### 7. Quiet lifetime milestones (fun)
Status: `CHOSEN → plan` (20.12.2026)
- **Idea:** When total lifted weight crosses a milestone (10 t, 50 t, 100 t…), one line on the finish screen: "100 t lifted since you started — about a blue whale."
- **Why:** A rare, light bit of delight with zero guilt: it only ever counts up.
- **Effort:** S. Logic + one line → design variants.
- **Catch:** Tonnage is a vanity number, not a progress measure. Must stay rare (a few times a year) or it becomes the noise you already removed once.

### Considered and dropped
- **Pick the day around cardio** (e.g. avoid Squat day after a run): a 2021 meta-analysis found no interference with hypertrophy or max strength from running or cycling (Schumann et al., Sports Med 2021), unlike the older 2012 one (Wilson et al.). Weak case, and it adds a decision. Also needs Strava data, which needs a server.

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
- **Why:** At busy times the cable stack or leg press is often taken. Today you either wait or scroll around and do things out of order; this keeps the list in the order you actually do it (and makes #2 work better).
- **Effort:** S. Logic trivial; one footer button → design variants. Main lift probably excluded (it should stay first).
- **Catch:** One more button in a footer that already has Set +/−, Note, Swap, Remove. Could live behind Swap or a long-press instead, to keep the card calm.

### 4. Supersets for accessory pairs
Status: `NO (owner not interested, 20.12.2026)`
- **Idea:** Mark two non-main exercises in a day as a pair (e.g. Lateral raise + Overhead cable extension). In the workout they alternate set by set; the rest timer runs once after each pair, not after each set.
- **Why:** Shorter workouts. A 2025 meta-analysis found supersets cut session time with no difference in hypertrophy or max strength vs normal sets, and non-competing (agonist–antagonist) pairs even allowed more reps ([Zhang et al., Sports Med 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12011898/)). Pairs well with the finish-time estimate.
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
- **Lighter pre-fill after a long break:** the deload logic already covers stalls. Would add a message that can read as guilt.
- **Backup reminder on the finish screen:** Settings already shows backup age; a prompt after workouts is the kind of noise you removed once. Still worth an occasional manual backup, since data lives only on the phone.
- **Vibration at rest end:** iOS Safari has no Vibration API (already noted in `restTimer.ts`); needs the native wrapper in the backlog.

## Round 3 — 22.12.2026

Asked for: "some more cool changes". Checked against rounds 1–2, `docs/plan.md` and `src/`. Also left out: everything in the
"Last time | Today" box being built now. More visual than earlier rounds, but no new tabs and nothing to fill in.

Ranked, best first.

### 1. Workout bar split by exercise
Status: `NO (owner, 22.12.2026)`
- **Idea:** Split the progress bar at the top of the workout into one piece per exercise. Each piece fills as its sets are logged, the current one is brighter, and a tap jumps to that exercise.
- **Why:** You see at a glance what's done, skipped and left. It is the same look you picked for the interval timer's round bar. If a machine is taken and you go out of order, one tap gets you back.
- **Effort:** S. Replaces the current bar, adds no space → design variants. The jump can reuse the auto-scroll.
- **Catch:** The bar sits at the top, so it's off screen once you scroll. Pinning it would make it more useful but takes a strip of screen; show both as variants. With 8–9 exercises the pieces are narrow, so the tap area must be taller than the bar.

### 2. Big rest view
Status: `CHOSEN → plan, built (22.12.2026; also: tap an exercise to open it big)`
- **Idea:** Tap the rest bar to open a full-screen countdown ring with the next set under it: exercise, set 2 of 3, kg × reps. It closes by itself when rest ends, or on a tap.
- **Why:** You can read it with the phone on the floor or bench. It answers "how long, and what then?" in one look. Matches the interval timer's ring.
- **Effort:** S–M. Rest timer + one overlay → design variants. The ring style exists; the rest bar must be told what the next set is.
- **Catch:** Covers the cards, so it only opens on a tap, never by itself. The small bar may already be enough.

### 3. Fix the weight mid-exercise
Status: `CHOSEN → plan, built (22.12.2026)`
- **Idea:** If the first set lands at least 2 reps outside the target range, offer one weight step down or up for the sets left: "Next sets: 20 kg?" One tap accepts, ignoring it changes nothing.
- **Why:** Many weights are still first guesses. This corrects a wrong guess today instead of next week. It shows nothing when the weight was about right.
- **Effort:** S–M. Logic + one line on the card → design variants. Off in deload weeks.
- **Catch:** The 2-rep threshold is my rule of thumb, **unverified**. Evidence for adjusting load by performance is mixed: a 2022 meta-analysis found strength gains similar to preset loads ([Hickmott et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC8762534/)), a 2021 one in athletes favoured adjusting ([Zhang et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC7994759/)). Neither tested this rule, so the case is convenience, not faster growth. Must agree with the Drop / Repeat rules in the plan.

### 4. Finish screen where today's muscles light up (fun)
Status: `NO for now (owner, 22.12.2026: full-body days would all look alike)`
- **Idea:** After Finish, show the body map with only today's muscles, lighting up one by one in about a second, plus time and sets. One "Done" button.
- **Why:** Finishing now gives only a small toast. This is a nicer end and shows what you just trained. The planned lifetime milestones need a finish screen anyway.
- **Effort:** M. New screen, body map reused for one workout → design variants. Best built together with the milestones.
- **Catch:** One extra tap at the end of every workout, and the effect may wear off. A full-body day lights up most of the body, so A, B and C will look alike. No comparisons or scores on it.

### 5. Finished exercises fold up
Status: `CHOSEN → plan, built (22.12.2026; tapping a folded one opens it again)`
- **Idea:** When every set of an exercise is logged, its card shrinks to one line: "✓ Lateral raise · 3 sets". Tap to open it again.
- **Why:** The page gets shorter as you go, so what's left stands out.
- **Effort:** M. Live workout only → design variants.
- **Catch:** Folding moves the page under your thumb and has to work with the auto-scroll. Fixing a typo in the last set takes one more tap. The auto-scroll already solves part of this, and #1 may solve the rest.

### 6. Muscle preview on "Up next"
Status: `NO (owner, 22.12.2026)`
- **Idea:** A small body figure on the Today start card, with the muscles that workout will train coloured in.
- **Why:** Shows what's coming faster than two exercise names and "+7 more", and makes the start card look better.
- **Effort:** S–M. Body map and muscle data exist; needs a small version without labels → design variants.
- **Catch:** Mostly decoration: all three days are full body, so the figures will look similar. Today already has a big body map further down. Skip it if #4 is chosen.

### Considered and dropped
- **A small tap you can feel when a set is logged:** the web workaround for iPhone haptics reportedly stopped working in iOS 26.5 ([ios-haptics](https://unpkg.com/ios-haptics@3.1.1/README.md)). Needs the native wrapper in the backlog.
- **"+2 reps vs last time" after each exercise:** the Last time box already shows both numbers, and a quiet PR badge is planned. A third signal would be noise.
- **A colour per day (A/B/C):** pretty, but you'd have to learn what the colours mean, and it weakens the orange that marks what to tap.

## Round 4 — 23.12.2026

Asked for: exciting ideas that solve real problems for people. Before this, five themed logging screens (3D barbell, thermal body,
marble jar, giant type, cash register) were prototyped and all declined ("this sucks"): themes around logging don't help.

### 1. Not a normal day
Status: `CHOSEN → plan` (23.12.2026: "these are really cool", layout A; plan 3h)
- **Idea:** Refit today's workout when time is short, something hurts, equipment is missing or taken, or after weeks off.
- **Why:** The plan is fine, but the day often isn't. The app decides what to change and shows why.
- **Effort:** L in total, in four steps.
- **Catch:** Comeback percentages, cutting order and the joint table are own rules, not measured.

### 2. "Why am I stuck?"
Status: `PROPOSED — awaiting owner`
- **Idea:** A stalled lift shows one likely reason from the log (such as shorter rests) and one thing to try for 3 workouts.
- **Why:** The app can already tell that a lift stalled, but not what to do about it. Fits the Progress page.
- **Effort:** M–L.
- **Catch:** Patterns, not proof. With little history it must say it doesn't know.

### 3. Two people, one phone
Status: `PROPOSED — awaiting owner`
- **Idea:** The big exercise screen takes turns between you and a friend, each with their own weights.
- **Why:** Training together now means two apps, or one person not logging.
- **Effort:** L.
- **Catch:** Storage assumes one person. No use if you train alone.

## Round 5: simpler and more satisfying (23.12.2026)
Asked for by the owner: easier to use, visibly satisfying. Owner likes all except 4 (23.12.2026): 1, 2, 3 and 5
`CHOSEN → plan` 3k, 4 `NO`.

1. **A finish worth reaching.** Now finishing shows one line of text. Instead: a short summary with sets, time, muscles lit up on
   the body, and what went up since last time. Small. *Recommended first.*
2. **A new best, seen at once.** The quiet PR badge planned with the Progress page, built earlier: the set's tile lights up only on
   a real new best. Not "+2 reps" on every set, which was dropped before as noise. Small.
3. **Plain words.** "Deload" -> "Lighter week", "Compound / Isolation" -> "Big lift / Small lift", "Rotate" -> "Takes turns". Small,
   and it matters most for new people.
4. **Open straight into the exercise.** Start goes to the first exercise shown big, the list one tap away. Fewer taps, one thing
   on screen. Small, but changes a habit.
5. **Quieter cards.** Set +/-, Note, Swap and Remove sit under every exercise and are rarely used. Move them behind one "..."
   button. Medium.
