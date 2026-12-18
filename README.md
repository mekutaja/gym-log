# gym-log

Personal gym logging PWA: Push / Pull / Legs rotation, per-set kg and reps, rest timer, offline, export.
Built for one-handed use on an iPhone between sets.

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

## iPhone limits

- No vibration API on iOS: the rest timer ends with a sound and a screen flash, only while the app is open.
- Safari may clear site data; the app requests persistent storage, but export backups are the real safety net.
