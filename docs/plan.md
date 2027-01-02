# Simple Gym Log — plan

Agreed with the owner on 19.12.2026. Each part ships on its own, in this order.

## Working agreement
- Design changes: 2–3 variants as screenshots first; the owner picks or adjusts before anything ships (agreed 20.12.2026).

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

## 2. Training basics (done)
- Bodyweight log on Today, weekly rate.
- Rest by exercise type: compound 150 s, isolation 90 s.
- Optional "reps left" chip per set (off by default, Settings).
- Deload when 2 key lifts stall, not before 6 weeks; suggested at 8 weeks. Manual toggle in Settings.

## 3. Full body A/B/C with Main / Keep / Rotate (done)
- Main: one per day, always first, can be removed from one workout, never swapped.
- Keep: always in. Rotate: a position with 2–3 alternatives; next = least recently done. Rotates through deloads.
- Swap button in the workout for Rotate exercises only.
- Each alternative has its own sets/reps, starting from the position's target.
- Program editor: Main / Keep / Rotate switch, alternatives list.
- Existing exercises become the first alternative of their position; history kept. Dropped exercises keep history.
- Split changes from PPL to full body A/B/C, rotating (each muscle ~2x/week at 3 workouts/week).
  Decided 19.12.2026 per `docs/research/program-review.md` (owner asked me to choose).
- Old Push/Pull/Legs history is kept and still shown.

| Day | Main | Keep / Rotate (3 sets each) |
|---|---|---|
| A | Bench press 3×6–10 | Seated cable row 3×10–12 · Romanian deadlift 3×8–10 · Quad machine (leg press / hack squat / leg extension) 3×10–12 · Lateral raise 3×12–15 · Overhead cable extension 3×10–12 · Incline DB curl 3×10–12 |
| B | Squat 3×6–8 | Incline DB press 3×8–10 · Seated leg curl 3×10–12 · Row 2 (chest-supported / one-arm DB / T-bar) 3×10 · Rear delts (face pull / reverse pec deck) 3×15 · Lateral raise 3×12–15 · Standing calf raise 3×10–15 |
| C | Lat pulldown 3×8–12 | Single leg (split squat / lunges / step-ups) 3×10/leg · Shoulder press (machine / seated DB) 3×10 · Chest fly (cable / pec deck / DB) 3×12 · Biceps 2 (preacher / cable / hammer) 3×12 · Standing calf raise 3×10–15 |

- ~21 sets per workout to start; add sets later if recovery is fine.

## 3b. Core + interval timer (done)
- One rotating core position per day: A cable crunch / ab wheel / decline sit-up, B Pallof press / woodchop / dead bug,
  C hanging knee raise / lying leg raise / reverse crunch. Added once to existing programs (program version 2).
- Fun KB/BOSU circuits were built (variant A), then removed 20.12.2026: too noisy. Kept only a plain interval timer
  (work / rest / rounds, remembered). Design chosen 20.12.2026: "Timer" button by the Today title, B tiles + ring,
  C round-timeline bar ("x of n rounds done", time left). Stop / big pause / Skip, beeps. Logs nothing.
  Old fun sessions still show in history. Prototype variants on local branch `prototype/fun-session`.

## 3c. Exercises fitted to the owner's gym (done)
Decided 21.12.2026 with the owner, exercise by exercise. Program version 3 applies it once to the saved program;
owner edits elsewhere stay, all history stays.
- A: Romanian deadlift → DB Romanian deadlift (new exercise; owner does RDLs with dumbbells).
  Core A → Russian twist (kettlebell) / side bend (plate or DB): owner dislikes cable crunch, ab wheel, decline sit-up
  and wants obliques.
- B: Row 2 → seated chest-supported row (machine) / wide-grip cable row. Gym has no T-bar row; owner doesn't want DB rows.
  Rear delts → one-arm cable rear delt fly / reverse pec deck / bent-over DB reverse fly, 3×12–15. Face pull dropped.
- C: Chest fly → pec deck / DB fly. Cable fly dropped: it ties up the whole cable machine.
  Core C adds heel taps (simple oblique option).
- Unchanged: bench, squat, lat pulldown, quad machines, lateral raise, overhead cable extension, incline DB curl,
  incline DB press, seated leg curl, calf raise, Core B (owner will try them), single leg, shoulder press, Biceps 2.
- Per-side label: "/ leg" for leg exercises, "/ side" for the rest (was "/ leg" everywhere). Owner picked
  variant B of three (A "/ side" everywhere, C "each side") on 21.12.2026: most exact, still short.

## 3d. Core trimmed by evidence (done)
Decided 21.12.2026 from `docs/research/core.md` (owner agreed to my suggestion). Program version 4, applied once.
- Core A: side bend only (Russian twist dropped: no study found, hard to load).
- Core B: cable woodchop only (Pallof press and dead bug dropped: too easy to build muscle).
- Core C unchanged, heel taps kept (owner's choice).

## 3e. Picks from Jeff Nippard's tiers (done)
Decided 22.12.2026 day by day with the owner, from `docs/research/nippard-tiers.md`. Program version 5, applied once.
- A: lateral raise with one-arm cable instead of dumbbells. B keeps dumbbells, so the two can be compared.
- B: machine chest press rotates with incline DB press (3×8–10).
- C: step-ups dropped (weakest of the three for quads); triceps pushdown (straight bar) 3×10–12 added after the
  curls, because triceps had only 3 direct sets per round.
- Second round, same day (program version 6, applied once):
  - B: reverse pec deck dropped (owner doesn't think the gym has one); bent-over DB reverse fly stays.
  - B: DB lateral raise → leaning, one arm at a time.
  - C: split squat dropped (owner dislikes it); walking lunge is now every time.
  - C: cable curl → face-away cable curl.
  - A: overhead cable extension with a straight bar (renamed, same history).
  - Owner's leg press is the angled 45° one: stays.
- Third round (program version 7): A: 45° back extension takes turns with side bend, 3×10–15. Nothing trained the
  lower back directly. Owner skipped the other S tier exercises. Pec deck on C stays: the gym has one.

## 3f. Suggested weights and bigger workout screens (done)
Built together on 22.12.2026; the owner picked each design from pictures.
- "Last time | Today" box on every exercise (variant C of three, plus date and "3 days ago", owner's idea). Weights are
  filled in. Rules in `src/domain/suggest.ts`: up one step when every set hit the top · one weight for all sets when
  only one was heavier · same otherwise · about 5% down after two misses in a row · a careful guess from a similar
  exercise the first time (own rough ratios, not measured) · no number if nothing similar is logged. None in deload weeks.
- Tap an exercise: it opens on the whole screen, one set at a time (variant B). The next exercise opens by itself.
- Tap the rest bar: whole-screen timer that drains (variant B). Closes when rest ends.
- First set 2+ reps outside the range: offer a better weight for the rest (variant A, under the set). Rule of thumb.
- Finished exercises go into one list at the top (variant B); tap one to open it there.
- With "Track reps left" on, the last set waits for that tap before moving on.
- Not chosen: progress bar in pieces, finish screen with muscles, muscle picture on the start card.

## 3g. Weight goal and weekly weigh-in (done)
Decided 22.12.2026, so people other than the owner can use the app.
- Lose / Keep / Gain, asked once after the first weigh-in (variant C of three: in Settings, under the weight, asked once).
  Changed later from the Weight box. No goal: the weekly change is shown without judging.
- After 7 days without a weigh-in the Weight box turns orange (variant A; the other was a box to type it in).
  Owner's reason: it shouldn't be a chore. So no daily/monthly choice; weighing more or less often is fine.
- Only shows inside the app: real phone notifications need a server.
- Gain target 0.25–0.5% of bodyweight a week (Iraki 2019 review, abstract only). "Same" is ±0.25 kg, a rule of thumb.
- The three boxes on Today are back in one row, as meant.

## 3h. Not a normal day (chosen 23.12.2026, done)
Owner, after playing the prototype: "these are really cool". Layout A of two (every change shown with its reason;
B was one quick sheet with the result as a sentence). Changes one workout, never the program.
Prototype code: branch `claude/inspiring-einstein-ntn4c0`. It runs on made-up data and saves nothing, so it is a
reference, not something to merge. Scope and rules below: owner's answers, 23.12.2026.
Each step ships on its own, so the owner can try it at the gym while the next is built. Goes before Progress.

### Step 1: Can't do this one, e.g. machine taken (done)
Happens to the owner, so it goes first.
- Up to three stand-ins, weight filled in from own history, else a guess marked as one. Today only.
- A Main lift may be swapped too, but only when the owner taps it. Next time it is back.
- Every program exercise has a stand-in. Order: same movement, other equipment than the taken one, Nippard tier
  (`docs/research/nippard-tiers.md`), done before. Program exercises stay as they are.
- Never offered: what the owner rejected (split squat, step-ups, DB rows, cable fly, cable crunch, ab wheel, decline sit-up,
  skull crusher) or the gym lacks. Skull crusher is in the catalog for others.
- Gym has: Smith machine, hip abduction, preacher bench, EZ bar.
- Logged sets stay; the stand-in gets the sets left. Can be switched back. Owner will mostly finish what they started.
- Swapping often doesn't change the program, and the app doesn't ask (maybe later).
- Fewer sets than planned never earn a heavier weight.
- Logic: `src/domain/standIn.ts`, look: `src/ui/standIn.ts`. Owner picked A of three (23.12.2026): a quiet button under
  Log set that opens a sheet. B was an icon at the top, C opened in place under the name.
- Still to do: try it on the iPhone at the gym.

### Step 2: Something hurts (done)
**Removed 30.12.2026** (owner: "the user can just swap exercises and that's it"). The rest of this section is history. See 3u.

Built 23.12.2026 on layout A. `src/domain/joints.ts`, `refit()` in `src/domain/standIn.ts`, `src/ui/hurts.ts`.
- "Something hurts?" under the start card, and inside "Can't do this one" during a workout. Pick the spot, see every change,
  put any original back, start. Main lifts too. Picked by hand each workout: easier to select than to forget to deselect.
- No exercise for that muscle avoids the spot: a different muscle instead, said plainly, one extra per muscle at most.
- Any day: the day is chosen on top of "What hurts?" (owner picked A of three; B was a button per day, C spot first).
- What was remembered is listed in Settings with "Forget" (owner picked A of two; B was under the picked spot).
- Graded table (a lot / some / little): only "a lot" is swapped. Why: `docs/research/joints.md`.
- "Always fine for me" and "This hurts too" are remembered per spot, and kept in backups.
- Never says "safe", never diagnoses. Always shows: sharp, sudden or lasting pain, stop and see a professional.
- Before other people use the app: a physio or trainer checks the table.

### Step 3: Short on time (done)
Built in the night of 23.-24.12.2026, look picked by me. `src/domain/fit.ts`, `src/ui/short.ts`.
- "Short on time?" on Today (any day) and under the progress bar in a workout. A slider from 10 minutes up to all of it.
- Own pace over the last 10 workouts; during a workout the same pace as "min left".
- Sets go first; an exercise goes only when all others are down to one set (the day's first exercise keeps two).
  Order: later sets, and muscles that already had work this week. Weights stay. This order is our own rule, not from a study.
  Changed 31.12.2026, see 3x.
- Can always be undone: what was cut is kept with the workout (`Session.cut`), and goes to a stand-in if one was swapped in.
- Not done: tried on the owner's own data (no backup yet), the studies read in full (blocked here), the iPhone test.

## 3i. Change an exercise for good (done 23.12.2026)
Owner: "I cannot do regular squat, but I can smith machine squat", so it should become the Main lift and stay.
Before, the Program screen could only edit or remove a Main or Keep exercise. This ended "Main is never swapped".

- **In a workout:** after picking a stand-in, choose "Today only" or "From now on". Today only stays the default.
- **In Program:** every exercise gets "Replace": the same stand-ins first, then search the whole list, then add your own.
- What carries over: the place, the role (Main stays Main) and the number of sets. Reps: the new exercise's own if it has
  them in the program, else the old ones. Weight: its own history, else a guess marked as one.
- Rotate: only that one exercise is replaced, the others keep taking turns.
- Nothing is lost: history stays, and the replaced exercise is first in the list, so going back is one tap.
- Already in that day: not offered. The same exercise on two days: only that day changes.
- Main lifts decide when a lighter week is suggested (`mainLifts`): a new Main starts from its own history.
- "Something hurts" swaps stay for today only. A lasting problem is what "From now on" is for.
- The same swap three times on a day: the app asks once whether to make it permanent (owner: yes, 23.12.2026; earlier
  answer was never). Days when something hurt don't count.
- `src/domain/replace.ts`, `src/ui/standIn.ts`. Owner picked B of three: a "Today only / From now on" switch on top of the list.
  A asked after every swap, C had a button afterwards.

## 3j. An app for anyone (planned 23.12.2026)
Owner: "I am the user, but another person could make this their app, because it should be." Name: **Simple Gym Log**.
Each person's data stays on their own phone; no account needed. In this order:

1. **Nothing about the owner in the code** (done 24.12.2026). "Never offer" is per person; phones from before keep what was
   never offered. Times follow the phone. Still to do: a place to change "never offer".
2. **First screen: which plan** (done 24.12.2026). Full body, Upper / Lower, Push / Pull / Legs or "My own days".
   Owner picked B of three, "the plain list where one tap picks the plan"; A was cards with the week, C tabs with exercises.
   `src/domain/plans.ts`, `src/ui/plan.ts`. Research: `docs/research/splits.md`.
   Dropped: questions about equipment, days a week and known lifts. Owner: "getting too far from the name", it is a simple
   gym log.
   **Change the plan, name own days** (done 24.12.2026). Owner picked "B2": B, a "Change plan" button at the top of Program
   with the list from below (others: A under the exercises, C in Settings); and 2, tap ready names in the order you train
   (others: 1 type them, 3 edit in Program). The plan you leave is kept with its changes. Up to nine own days; a removed
   day's workouts keep its name in History. Any day starts from Today: the next one big, the others one tap below it.
3. **Own exercises count fully** (built 30.12.2026). The form asks for the muscle, then "How does it move?" when that muscle has more than one
   way. Owner picked A of three: the menu stays, buttons under it (B all muscles as buttons, longer; C "What is it most
   like?", one question but a list to scroll). Own exercises get swaps and are offered as swaps; helper muscles count half once
   the movement is known. Added earlier: swaps go by the muscle, and both can be set in Program. History stays.
   `src/domain/ownMoves.ts`, `src/ui/ownFields.ts`.
   After QA (owner: fix all): a changed muscle must be answered in full before Save; big-lift movements keep heavy reps;
   leg extension has its own movement with squats as related; the main muscle counts before the movement where an own
   exercise is involved; built-in raises and shrugs have swaps too. "Something hurts" is gone (3u), so nothing for it.
4. kg or lb.
5. **Feedback button** in Settings, so testers can write with what they were doing. Never sends workouts by itself.
6. **Before sharing widely:** joint table checked by a professional, short privacy and health notes.

A few friends can test after 1-3; until then they get the owner's gym and program.

## 3k. Simpler and more satisfying (chosen 23.12.2026, ideas round 5)
Owner likes all but one. For the night of 23.-24.12.2026 the owner let me pick the looks myself.
1. Finish screen (done): sets, minutes, what went up since last time, and the muscles of that workout lit on the body.
   Minutes run to the last set, so a late Finish doesn't count. `src/domain/records.ts`, `src/ui/finish.ts`.
2. New best (done): the set lights up only when it beats every set before it: a higher estimated max, or a heavier weight for the
   planned reps; bodyweight by reps. Never on the first workout with an exercise.
3. Plain words (done): lighter week, big lift / small lift. Rotate stays Rotate (owner put it back).
4. Set +/-, Note, Swap and Remove are behind "..." on the card (done). Past workouts still show them, there you came to edit.
- Declined: Start opening straight into the first exercise.

## 3l. Muscle or Strength (done 25.12.2026)
Owner: "I want to implement strength building and muscle building". Chose one goal at a time (not both at once, not
alternating), and layout B of three: a switch at the top of Program (A was on Today, C in Settings).
- Muscle: the program as written. Strength: main lift 4 × 3–5, other big lifts 3 × 5–8, big rest at least 180 s,
  small lifts unchanged. Own rule of thumb; the owner saw the numbers and picked B without changing them.
- Applied when a workout is made (`src/domain/training.ts`); the program keeps its own numbers.
- A new rep range outside the old one: the weight is worked out again from last time (`suggest.ts`).

## 3m. Rest timer opens full screen (done 26.12.2026)
Owner's request, with a switch in Settings. Layout B of three: a switch inside Rest timer (A was its own box,
C a Small / Full screen choice). Off by default (my choice). Stays small when a better-weight offer needs a tap.

## 3n. Reps left on the full-screen timer (done 26.12.2026)
Owner: it could be forgotten otherwise. Layout C of three: under the time, "Next" stays (A above the timer buttons,
B a big question in place of "Next"). Only with "Track reps left" on.
- Suggested weights use the number (owner picked this first of four ideas): 0 left on a top set keeps the weight once;
  3+ left on every set goes up before the top of the range. Rules of thumb. Not built: fix mid-workout, spot
  tiredness, count reps left in the strength estimate.

## 3o. Ready for the first friends (done 29.12.2026)
From going through the app as a new user. Owner picked from three pictures each: 1B, 2A + the button from 2C, 3A, 4A.
- **Add to Home Screen** is a full page before the plan (A strip on Today, C sheet). iPhone and Android steps; not shown on a
  computer or once opened from the Home Screen. Why: on iPhone the browser and the Home Screen app keep separate workouts.
- **First time with an exercise, reps are asked for**, not filled in with the lowest of the range (B was number buttons).
  From the second time, one tap logs last time's reps as before. With both entered the button says "Log 40 kg × 8".
- **No weight:** "Enter the weight first" under the box (B grey button, C "kg?" in the box). The keyboard no longer opens by
  itself then, it would cover the message.
- **Own days** offer five popular exercises to tap until the day has six (B three filled in, C full list).
  `src/domain/popular.ts`, our own pick, not from a study.
- **A day without exercises** can't be started: the button says "Add exercises" and opens that day in Program.
- Left for the friends to judge: no pictures of exercises, the words Full weeks / Keep / Rotate, a busy Today on day one.
- Still to test on a real iPhone: the Home Screen steps.

## 3p. Android (29.12.2026)
Run through on two simulated Android phones. Not yet on a real one: keyboard with the rest timer, vibration, install.
- **Back button** (done, logic only): closes what is open, top first, then the workout to Today, then leaves the app.
  `src/lib/back.ts`; a close button takes part by having `data-back`. Android only, the iPhone app is untouched.

- **Long weights** such as 102.5 get a slightly smaller number when the box is narrow (owner picked A of three; B a wider kg
  box, C small decimals).

## 3q. Start over (done 29.12.2026)
Owner's request: reset, so you start from the beginning. Its own box at the bottom of Settings (B of three; A a red line,
C inside Backup), then a full page that lists what goes, with "Back up first" (B of three; A a sheet, rejected because the two
buttons were too close together, C type "delete"). Everything on the phone goes, then the first screen. `src/ui/startOver.ts`.

## 3r. Exercise list (done 29.12.2026)
The first friend's feedback: too few exercises, and they should be grouped, so a back day shows back only. Owner picked A of
three: groups on top, list below (B pick a group first, one tap more; C tap the muscle on the body, takes half the screen).
- "Add exercise" in Program and in a workout opens the list. Groups come from the day's name (`src/domain/groups.ts`); Pull never
  offers chest or triceps (owner). All shows everything, search looks everywhere and knows other names ("one hand" = "one-arm").
  Done before comes first, with the last top set. Own exercises ask for a muscle, so they count on the map.
- 27 new exercises, 113 in all: the six from the friend's log, and common machine and cable ones. Muscles checked against ExRx,
  with fitness sites for pendulum squat, reverse lunge and low-to-high fly. Joint load is our own judgement, like the rest.
  Hanging leg raise counts for abs like the knee raise; ExRx has the hip flexors as its main muscle.
- Searching puts what was just removed first, then what was done before, and what the day already has last (owner, 29.12.2026).
- Left out: assisted pull-up, because more kg means easier there and the weight advice would point the wrong way.
- Hip adduction works the inner thigh, which is not on the map: listed under Legs, shown as not counted.
- Renamed: One-arm lat pulldown, Hip abduction (knees out), Hip adduction (knees in). Old names still import.

## 3s. Move and remove rows in Program (done 29.12.2026)
Owner's request: hold to drag an exercise up or down, swipe left for a remove button, without opening it. Picked B of three:
a handle on the right and a round bin (A no arrows and a wide "Remove", C keep the arrows). `src/ui/rows.ts`.
The handle moves it at once; anywhere else on the row, hold for a second (owner, 30.12.2026: 0.4 s was too quick; two seconds, also on the handle, felt like moving was gone). A small slip of the finger doesn't cancel the hold. An orange line draws itself around the row meanwhile, because iPhone web apps can't vibrate during a hold: owner first saw three fills (soft, full, whole row), wanted it around the row, and picked B of three lines (from the top both ways; A one line, C thick and glowing). The Main lift has no handle and stays first. Removing asks nothing
and has Undo; the exercises of a rotation can be swiped away too, but not moved: the one done longest ago goes next, so order has no point (owner). A long hold never opens an exercise. Adding it again later brings back its sets and reps (owner asked). "Move up" and "Move down" are inside the opened exercise, for anyone who can't drag.

## 3t. One exercise list everywhere in Program (done 30.12.2026)
Replace and "Add to this rotation" open the exercise list, instead of a text box with suggestions on the keyboard. It opens on
the exercise's muscle group with similar ones first. Owner picked C of three (search and groups; A pop-down, B no groups), and
then C of three for the group buttons: thin outline (A text with a line, B one bar). "Looks nice and clean, others agreed".
Search forgives typing slips when nothing fits as typed. The tab bar hides while the keyboard is up, because iOS pushes it to
the middle of the screen (`src/lib/sheets.ts`).
A QA agent tested it (owner asked): Undo behind an open list, weak typo help, early let-go, long names and double taps fixed. Everyday words
("calves", "core", "barbell squat") work in search.

## 3u. Start empty, own days, filters, full swap list (built 30.12.2026)
Why: a friend's feedback, the plans had other exercises than theirs, so most had to be removed first.
- First start: pick how you train, set up "Your days", every day starts empty. Owner's answers: "Fill it for me" stays as a
  small button on an empty day; no popular-five suggestions; a second Push starts empty.
- Your days: owner picked 14A (list with +, x and a handle; B counted each day, C tapped again). + makes Push A and Push B.
  Same screen from the + by the day tabs in Program and from "Change plan" on the plan in use. Tap a name to rename.
- Empty day: owner picked 15A (just the buttons; B a card, C one + per muscle).
- Exercise list: owner picked 16C (muscle chips and equipment chips; A had muscles only, B a muscle menu first).
  Bodyweight exercises show under Any only.
- Swapping in a workout: owner picked 17C ("Search all exercises" on top; A a button below, B a row below).
- "Something hurts" removed everywhere. Old backups with it still load, and its saved notes are kept in the data.
- People already using the app keep their plan and exercises.
- QA found 12 problems, and 5 smaller ones in the recheck; all fixed the same day (owner's yes). Worth knowing: a program remembers its plan (`Program.plan`) when
  its days don't show it, so someone's own days are never overwritten; `src/lib/doubleTap.ts` throws away the second tap when
  a list closes or a row disappears; the weekly number goes down again with the days.
- Seen, not changed: with one day in the plan, Today still says "Or pick another day"; Escape doesn't close "Third time instead of".
- Logic: `src/domain/plans.ts` (days), `src/domain/fill.ts` (ready-made days; the second Push/Pull/Legs/Upper are our own
  choice from the catalog, not from a study), `src/domain/groups.ts` (`bySection`, `kindOf`).

## 3v. Browser tests in the repo (30.12.2026)
Owner's choice, so the project's other sessions can use them: `tests/browser/`, run with `npm run test:browser`. Run by hand,
not on every publish, so publishing stays fast. Data is made up; a friend's real log was used before and stays out of the repo.

## 3w. Delts, thighs and missing exercises (built 30.12.2026)
- **Delts:** "Shoulders" in the exercise list became "Delts", front, side and rear together, on Push too. Each exercise there has a
  small tag: Front, Side or Rear, from its first muscle. Owner picked B of three (A headings, C a second row of buttons).
  Pull keeps its Rear delts button, without tags. A day called Shoulders keeps its name.
- **Inner thigh and Outer thigh** (owner added the second) have a button each on leg days: Hip adduction and Hip abduction.
  Abduction still counts for the glutes on the muscle map and stays under Glutes too; adduction is still not on the map.
- **Deadlift** is also listed under Back. It counts for the same muscles as before.
- **New, because weights differ between machines** (owner: yes): Low row machine, Upper back machine, Pulldown machine.
- **New, missing:** Rope biceps curl, Belt squat, One-leg extension, Calf raise on hack squat. 120 in all. Muscles and swaps are
  taken from the exercises they are most like, not looked up. No guessed first weight.
- **Names** (owner: "just use the most understandable one"): the two shoulder press machines are Machine shoulder press; multi fly
  and delts machine are Machine lateral raise. Search knows these and other everyday gym names.
- Later, maybe: a place in a day that says "any chest exercise". Needs its own plan.

## 3x. Short on time: big lifts keep three sets (built 31.12.2026, owner: "ok qa and if ok then build")
Owner asked: is one set of everything better than three sets of the bigger lifts when time is short? Improves 3h step 3.
**Owner's choice, 31.12.2026: "I want the big lifts to get three and drop the smaller ones."** This replaces "most exercises stay"
(3h step 3). Suggested first and not chosen: two sets each for the big lifts.

**Before this.** Sets went first and an exercise went only when all others were down to one set, so around 30 minutes
it became one set of nearly everything. Full body A, no history yet, times from the app's own estimate:

| Time | Before | Now |
|---|---|---|
| 45 min | Bench 3, row 3, RDL 2, curl 2, one each of leg press, lateral raise, triceps, side bend | Bench, row, leg press, RDL 3 each, one set each of two small lifts |
| 30 min | Bench 2, one of each of the other seven | Bench, row, leg press 3 each |
| 20 min | Bench 2, row 1, RDL 1, curl 1 | Bench 3, row 3 |
| 10 min | Bench 2 | Bench 3 |

**Rules**
1. Small lifts lose sets first, then go out one by one, before a big lift goes under three sets. The small lift that stays longest is
   the one whose muscle had the least work this week, as today.
2. A big lift planned with more than three sets (Strength's main lift has four) goes down to three before small lifts go out. One planned
   with fewer, as in a lighter week, keeps what was planned.
3. When three sets of every big lift don't fit, whole big lifts go out. The day's first exercise always stays. Then a push, a pull and a leg
   lift come before a second one of the same kind, and after that the muscle with the least work this week. Time left over
   goes to one or two sets of the next big lift.
   **Leg press before Romanian deadlift** (owner, 31.12.2026: "I would rather have bench row leg press than rdl"). So among leg lifts the
   squat kind (squat, leg press, hack squat) comes before the deadlift kind. On weeks when it is leg extension's turn, a small lift, RDL stays.
   If hamstrings had under three sets in the last 7 days (with at least one workout in them), RDL takes the leg press's place that once.
   Suggested by me and part of what the owner said to build.
   Why: with every workout of a week cut to 30 minutes, A loses RDL and B loses leg curl, and only lunges on C are left, which count half
   (1.5 sets). With only A cut short, leg curl on B still gives three sets, plus the lunges.
4. Days with small lifts only, such as an arm day: today's rule stays.
5. Unchanged: weights, own pace, logged sets, undo, using it in the middle of a workout.

**What counts as a big lift.** The app has this already (`compound` in `src/domain/defaults.ts`); it also gives the longer rest.
Big: moves two or more joints, so several large muscles work at once and it takes more weight. Small: moves one joint, mostly one muscle.
- Push: bench, incline and other chest presses, shoulder presses, dips, push-ups.
- Pull: pulldowns, pull-ups, chin-ups, rows.
- Legs: squats, leg press, hack squat, lunges, split squat, step-ups, deadlifts, Romanian deadlift, good morning, hip thrust.
- Small: flies, raises, curls, triceps extensions, leg curl, leg extension, calves, core, shrugs, back extension, straight-arm pulldown,
  upright row.
- Anyone can change it per exercise: Program, open the exercise, "Big lift" or "Small lift".

**Replacing and adding** (checked in the code 31.12.2026)
- Both keep working. A replacement for good counts as what it is: leg press to leg extension becomes a small lift.
- A stand-in for today only takes the big lift's place, so bench swapped for pec deck isn't dropped as a small one.
- Adding during a shortened workout never cuts anything by itself. Moving the slider afterwards counts the new exercise too.
- Fixed: **own exercises always started as small**. They now count as big when the movement is (press, row, squat…), unless the person
  chose Small. This also gives them the longer rest, and heavy reps in Strength.
- Fixed: adding back an exercise that was cut for time gave it its sets twice once the workout was made longer. Now what was cut
  comes back as it was. A removed exercise also no longer returns that way.
- Strength rests 3 minutes on big lifts, so less fits: at 30 minutes full body A has bench 3, row 3, leg press 2, and at 10 minutes
  the first exercise goes to two sets.

**Look.** The same screen and slider. Only the grey sentence at the bottom changes, to say big lifts come first.

**Not included.** Alternating two exercises (supersets) saves time, but the owner said no to it on 20.12.2026.

**Why.** Full texts not all read; summaries checked 31.12.2026.
- Iversen 2021, review (PMC8449772): when time is short, put lifts that work many muscles first: one leg press type, one pull,
  one push. At least 4 sets per muscle a week.
- Ralston 2017, meta-analysis (PMC5684266): more weekly sets gave somewhat more strength (effect 0.18 on big lifts, small).
- Hermann 2025 (PubMed 40249908): 42 trained people did one set of 9 exercises twice a week for 8 weeks and still gained.
  So one set of everything is not wasted. It had no group doing more sets, so it doesn't show which is better.
- No study found that compares the two for a single short workout. Three sets is the owner's choice.

**Code:** `src/domain/fit.ts`, `isCompound` in `src/domain/training.ts`, `tests/browser/short-on-time.cjs`.
Not done: the owner's own iPhone test.

## 3y. 3D body on Today (built 01.01.2027)
- A 3D body replaces the flat picture on Today. Drag to turn, Front / Side / Back buttons, tap a muscle to find it in the list.
- Owner picked: orange, a marble head with a laurel crown, "Muscle lines" (dark furrows) over a plain statue, and
  layout 3 "Body and list" over one big body with labels and over front and back side by side.
- The list shows every muscle with its sets, most first. Counting is unchanged.
- Shared part: `src/body3d/`, one canvas for the whole app. Any colour per muscle can be set from outside.
- About 1.7 MB once, then offline. Phones without 3D keep the flat picture, in orange.
- Next, each after a yes: finish screen, then the exercise view. Machines there follow Technogym Pure
  Strength, because the owner's gym has mostly those.

## 4. Progress screen (built 31.12.2026)
- A tab between History and Program. The owner wants to see mainly whether lifts go up, hold or go down.
- Order, top to bottom: time buttons, then and now (E), your body (F), ready for more weight (D), same weight for a
  long time (I), links to the month report (G) and new bests (H). Tapping a muscle opens its exercises as bars (B).
- 02.01.2027: the 3D body replaces the flat picture, green / grey / red. Owner picked layout 2 "Body and list" over the
  body alone with a muscle card and over numbers pointing at the body. Each muscle shows the typical change of its
  exercises that went its way. Tap one and its exercises open below; from the list he also turns to it. The bars stay flat.
  Drawing and loading are shared with Today (`src/ui/bodyStage.ts`).
- Owner picked E first, then D, F, B, G, H, because the workout already shows last time's numbers. The body moved up
  so that everything that follows the chosen time sits together.
- Time: four buttons, 4 weeks / 3 months (default) / 6 months / Year. Owner: "four buttons is fine for now".
  Not chosen: any two months, slide to any day.
- Then = the last 4 workouts of an exercise before that date (12 weeks back at most), now = the last 4 since. Typical
  result is the median. Better or weaker from 5%, and the latest workout has to agree. At least 2 workouts on each side.
  A shorter log is compared with the first workouts. Lighter weeks are left out. Rules of thumb, in `progress.ts`.
- Ready for more weight uses the workout's own suggestion, so both say the same number.
- Left out: forecast, weekdays and rest days (no clear effect), workouts per week, streaks. Maybe later: what works for
  you (J), your time (K).

## 5. Suggestions
- Weights and first-time guesses: done, see 3f.
- Health flags (Progress and Program only): stalled = no e1RM gain over its last 4 sessions;
  skipped = removed or swapped away 2 times in a row.

## 6. Small wins (chosen 20.12.2026, from ideas rounds 1–2)
- Built 20.12.2026: keep screen awake, jump to next exercise, finish-time estimate. Keep-awake still to test on the iPhone.
- Finish-time design chosen 20.12.2026: variant A, a quiet line under the progress bar ("~40 min left · done ≈ 20:36").
  Not chosen: B (under the Finish button), C (tap to show). Shows from 2 logged sets. Prototype on local branch `prototype/finish-time`.
- Keep screen awake during a workout (Screen Wake Lock, released on Finish / Back / Discard). Logic only.
  Test on the iPhone (Home Screen apps need iOS 18.4+). Owner: "pretty good".
  Owner asked about showing the workout on the lock screen: a web app can't (that needs a Live Activity,
  i.e. the native wrapper in the backlog). Keep-awake means the phone doesn't lock mid-workout anyway.
- Finish-time estimate: "~25 min left · done ≈ 20:50" from own pace per set. Design variants first. Owner: liked it.
- Quiet lifetime milestones on the finish screen (10 t, 50 t, 100 t…), rare, only counts up.
  Design variants first. Owner: "a fun addition".
- Jump to next exercise: after the last set of an exercise is logged, scroll to the next unfinished one.
  Logic only. Owner: "sounds cool" (round 2; the other round 2 ideas declined).

## 7. Swipe to set kg and reps (owner's idea, 20.12.2026)
- Owner: "then I don't need to type the numbers". Design chosen 20.12.2026: variant B, swipe on the box.
  Not chosen: A (wheel sheet), C (sideways chips).
- The next set to do in each exercise gets taller boxes with the value above/below shown faintly.
  Drag down = higher, like a wheel. Steps: the exercise's own increment (2.5 / 5 kg), reps by 1.
  Tap still types. A one-time hint "Swipe up or down · tap to type" until the first swipe.
- Built 20.12.2026. Catch: a drag that starts on those two boxes changes the value instead of scrolling the page.

## Backlog (after 1–5)
- Comeback weights (rarely happens to the owner, 23.12.2026). Decided for when it's built: 14+ days without any workout counts,
  not per exercise; the app fills in the lighter weight, changeable. 14+ days about 10% lighter, 28+ 20% and one set fewer,
  56+ 30% and one set fewer (rule of thumb). Not a stall, no deload suggested right after, and climbing back goes faster.
- No gym today: dumbbells only or nothing (rarely happens to the owner, 23.12.2026).
- Exercise library: suggest new alternatives per movement/muscle (content needs review).
- Protein check-in (g/kg target per review).
- Habit check-in: sweets kept out of the house today, yes/no.
- Strava: runs and rides in the weekly view (needs a small server for the Strava login).
- Native iPhone wrapper (Capacitor) if the missing lock-screen timer alert and vibration become a problem.
  Would also allow a lock-screen Live Activity (current set, rest timer, finish time).

## Weight steps (26.12.2026, owner)
- Cables keep 2.5 kg steps (10, 12.5, 15). A 5 kg step was tried and rejected the same day.
- Dumbbells under 10 kg: 1, 2, 2.5, 3, 4, 5, 6, 7, 7.5, 8, 9, 10. From 10 kg up, 2 kg steps as before.
- Popular lifts added for other people's gyms; offered as swaps only after the usual ones, until done once.
- "That was light/heavy" box (27.12.2026): owner picked a slim strip with a small swipe wheel and "Use". Rejected:
  bigger wheels (too bulky) and filling the weight in without a tap ("no decisions on behalf of the user").

## Smarter suggestions (27.12.2026, owner picked goal A and break B)
- Weight stays: "Today 60 kg × 9". One rep over the weakest set; two if every set had 2+ reps left; the same with 0 left.
- 3+ weeks since an exercise: the slim strip offers about 10% less (rule of thumb). Only used if tapped.
