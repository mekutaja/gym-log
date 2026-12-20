# gym-log

Personal gym logging PWA: full body A / B / C rotation (Main / Keep / Rotate exercises), per-set kg and reps, rest timer, offline, export.
Built for one-handed use on an iPhone 14 Pro between sets.

Live: https://mekutaja.github.io/gym-log/ (Safari → Share → Add to Home Screen)

## Stack

- Vanilla TypeScript + Vite, no UI framework
- `vite-plugin-pwa` (Workbox) for offline caching. Updates wait for a tap; they never reload mid-session.
- Data stays on the phone (IndexedDB). Back up with JSON export; nothing is sent to a server.
- Vitest for the logic

## Commands

```sh
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run build      # typecheck + production build into dist/
npm run preview    # serve dist/ at http://localhost:4173/gym-log/
node scripts/make-icons.mjs   # re-render PNG icons from public/icons/favicon.svg (needs Playwright)
```

## Deploy

Every push to `main` runs tests, builds, and deploys to GitHub Pages (`.github/workflows/deploy.yml`).
One-time setup: repo Settings → Pages → Source: **GitHub Actions**.

## Conventions

- Metric units. Dates shown as d.m, grouped in Europe/Tallinn time. Weeks start Monday.

## Training rules (src/domain)

- **Rotation:** the next day follows the most recently *logged* session (at least one set ✓), whenever that was. Opening and abandoning a session doesn't move the rotation.
- **Pre-fill:** each set's kg comes from the same set last time (or the last logged set if there were fewer). Reps start empty.
- **Fill forward:** typing kg in a set copies it into later sets that are not yet logged and have no reps typed.
- **Add weight ↑:** every target set last time reached the top of the rep range → lightest of those sets + the exercise's increment (+2.5 kg upper, +5 kg lower; leg curl and calf raises +2.5). Never fires for one-offs or bodyweight, or during a deload week.
- **Deload:** every 4th week (Mon–Sun, Tallinn), counted from the setting or from the week of the first logged session. Each exercise starts with one set fewer (min 1).
- **e1RM:** Epley, kg × (1 + reps/30). Top set = heaviest logged set.
- **Storage:** IndexedDB, every change saved straight away. JSON backup = everything (all-or-nothing import, validated). CSV = one row per logged set; imports match exercises by name.

## iPhone limits

- No vibration API on iOS: the rest timer ends with a sound and a screen flash, only while the app is open.
- Safari may clear site data; the app requests persistent storage, but export backups are the real safety net.
