# NammaBus

**Less waiting. More Bengaluru.** NammaBus is a Bengaluru bus-tracking web prototype that now reads recent BMTC vehicle positions and available live arrival predictions from a publicly documented, community-maintained transit data mirror.

## Run locally

```sh
npm ci
npm run dev
```

The Vite dev server listens on port 5173. This app makes read-only browser requests to `https://api.reclaim.city/transit/v1`; an internet connection is needed for live data.

## What works

- Shows recent BMTC vehicle GPS positions around the Silk Board–Marathahalli corridor on the map.
- Refreshes the nearby vehicle feed every 30 seconds and filters fixes older than five minutes.
- Queries live predicted arrivals for the starter routes at the selected boarding stop, refreshing about every minute.
- Supports the starter route searches `500D`, `500CA`, and `KIA-8`.
- Lets riders save trips and Home / Work stops in this browser's local storage.
- Offers in-page arrival reminders that trigger only when a live prediction crosses the chosen threshold; the page must remain open.

## Data limitations — please read

The app uses the public, community-maintained transit mirror documented at [api.reclaim.city](https://api.reclaim.city/docs/). It is **not an official BMTC integration** and may be stale, unavailable, or incomplete. Live arrivals are only shown when the source returns a matching prediction. There is no trained ML model in this version. The route geometry and stop directory are a limited corridor view; fares and complete door-to-door trip planning are not verified. Check BMTC's official channels before relying on a trip.

No user account, device location, or personal data is collected. No backend or API key is required. The source receives ordinary API requests from the browser. The code does not permanently store vehicle locations.

## Checks

```sh
npm run check
npm run build
npm run test:e2e
```

## Project structure

- `src/App.tsx` — journey UI, live refresh, saved trips and in-page reminders
- `src/live.ts` — read-only BMTC feed client and response types
- `src/components/TransitMap.tsx` — Leaflet map and live vehicle markers
- `src/data.ts` — corridor stop catalogue and route presentation metadata
- `src/index.css` — responsive styles
- `tests/app.spec.ts` — browser tests

## For your portfolio

A truthful resume bullet could be:

> Built a responsive React + TypeScript transit map prototype that consumes a community-maintained BMTC feed, plots recent vehicle positions, displays source freshness, handles missing arrival predictions, and adds browser-saved trips plus in-app reminders.

Be clear in interviews: the current version does **not** use a trained ML model or an official BMTC feed. A strong next step would be to obtain permitted historical trip data, compare ETA predictions against a simple baseline, and report error by route/time period before adding a model.

## Publish to GitHub

Create an empty repository on GitHub, then from this project folder run:

```sh
git init
git add .
git commit -m "Build NammaBus transit prototype"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/nammabus.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username. `.gitignore` excludes dependencies, build output, test results, and environment files.

## Data source and map attribution

Live transit data: [reclaim.city transit API documentation](https://api.reclaim.city/docs/) (community-maintained; see their published feed sources and licences). Basemap attribution: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright); © CARTO. NammaBus is an independent student project and is not affiliated with BMTC.
