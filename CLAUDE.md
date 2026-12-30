# Simple Gym Log — working rules

- **Design changes:** before changing how anything looks, make 2–3 variants as screenshots
  (iPhone 14 Pro, dark), show them to the owner, and apply only the one they pick or adjust.
  Nothing visual ships without that choice. Logic-only changes don't need variants.
- **Before building anything** (small fixes and follow-ups too): show the plan, ask for approval and whether the owner
  wants to add anything. Build only after a yes.
- Keep messages to the owner short.
- Push straight to `main` (owner approved); verify the Pages deploy after each push.
- **Ideas:** the `brainstorm-captain` agent proposes features into `docs/ideas.md`. It never builds.
  The owner picks; chosen ideas move to `docs/plan.md`. Record the owner's choice and reason there.
- **Tests:** before every push to `main`, run `npm test` (logic, `src/**/*.test.ts`) and `npm run test:browser`
  (taps through the app as iPhone and Android, `tests/browser/`, about a minute; add a name to run one script).
  A new feature or fixed bug gets a check there. When a script gets more checks, raise its number in `run.mjs`.
- **This repo is public.** Never put real people's workouts, names or messages in it. Tests use made-up data only.
