# LANDGUARD — Landslide Risk Intelligence & Early Warning System

**Predict. Prepare. Protect.** Smart India Hackathon 2026 · Problem Statement SIH26001 (MDoNER) · Disaster Management

A frontend-only demonstration dashboard for landslide risk monitoring across North-East India
(Sikkim, Meghalaya, Arunachal Pradesh, Assam, Nagaland, Manipur, Mizoram, Tripura).

> All telemetry, risk scores, alerts and incidents are **illustrative demonstration data**. District
> coordinates are approximate real locations. The risk score is a **simulated weighted scoring
> function**, not a trained or validated AI model. Records marked "Reference" summarise publicly
> reported events and must be verified with GSI / NDMA before any operational use.

## Requirements
- Node.js 20.19+ (or 22+) and npm

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000

## Other commands
```bash
npm run build      # type-check + production build into dist/ (enables the PWA offline cache)
npm run preview    # serve the production build
npm run typecheck  # TypeScript only
```

## Tech stack
React 19 · Vite · TypeScript · Tailwind CSS v4 · shadcn/ui (Base UI) · Leaflet + OpenStreetMap ·
Recharts · Lucide icons · TanStack Query · Inter font

## Modules
Overview · Live Risk Map · Risk Prediction · Weather Monitoring · Historical Landslides ·
Incident Reports (photo, geolocation, offline queue) · Road Connectivity · Analytics & Reports (CSV export) ·
Alert Centre · Settings (English / हिन्दी / অসমীয়া, demo role selector)

## Project structure
```
src/
  data/         local JSON demo datasets (zones, roads, weather, history, alerts, incidents)
  services/     data-access layer — swap local JSON for a real API here
  lib/          risk scoring (risk.ts), i18n, CSV export, storage helpers
  context/      app state: role, language, region, offline mode
  components/   layout, Leaflet map, shared UI
  pages/        one file per module
scripts/
  generate_demo_data.py   regenerates src/data/*.json deterministically (python3)
```

## Connecting a backend later
Services in `src/services/` read local JSON. Set `VITE_USE_BACKEND=true` (e.g. in `.env.local`) and
implement the matching `GET /api/zones`, `/api/roads`, `/api/weather`, `/api/history`, `/api/alerts`,
`/api/incidents` endpoints; the dev server proxies `/api` to http://localhost:8001.

## Data persistence
Submitted incident reports, alert acknowledgements, preferences and the activity log are stored in
the browser's localStorage (Settings → Reset demo data clears them). No SMS / email / push
notifications are sent.

## Role selector
Administrator / Field Officer / Citizen switching demonstrates role-based views only — it is **not** secure authentication.

Map data © OpenStreetMap contributors.
