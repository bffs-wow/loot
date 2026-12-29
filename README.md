# Best Friends Loot

Angular site for the guild's WoW Forever loot system: EPGP standings, loot history, and the
officer tooling that feeds Core Loot Manager (CLM) and merges Gargul exports.

Published at https://bffs-wow.github.io/loot/home.

## How it fits together

```
TMB (attendance + loot receipts)
  │  tmb-import job → publishes assets to the gh-pages branch
  ▼
site assets: tmb-data.json, tmb-item-notes.csv, epgp-prices.json
  │  computed in the browser (epgp.math.ts)
  ▼
EP / GP / PR  →  standings, roster, raider pages, item prices
  │  officer copies from /admin
  ▼
CLM  /clm importgeneric   (standings)   and   /clm importcsv  (item overrides)
```

- **EP** = `100 × attendance credits` over the last 35 days (TMB aggregates the attendance window)
- **GP** = `100 + Σ item prices` for receipts inside the 35-day window (off-spec is free)
- **PR** = EP / GP
- prices come from `assets/epgp-prices.json` with per-item `officer_note` overrides from TMB

Design rationale and operations runbook live in:

- `CONTEXT.md` — domain glossary
- `docs/adr/0003-windowed-epgp-with-live-charging.md` — the decision record
- `docs/operations.md` — one-time setup, per-night runbook, failure table

## Routes

| Route | What it is |
|---|---|
| `/home` | compact EPGP standings (sortable/filterable) + recent loot sidebar |
| `/epgp` | full standings (sortable/filterable) and item prices, tabbed |
| `/roster` | raiders by class with `EP / GP = PR` |
| `/raider/:name` | standing, attendance, loot history with GP per receipt |
| `/zone`, `/item/:id` | browse current-tier loot and receipts |
| `/statistics` | aggregates: totals, per raid night, popular items, per class, slot mix, attendance spread |
| `/admin` | officer tools: EPGP imports, loot export merge, TMB import notes |

## Development

```sh
npm start        # dev server at http://localhost:4200/
npm run build    # production build to dist/
npm run check    # runnable math self-checks (EPGP, loot merge)
npm run deploy   # publish to gh-pages (predeploy refreshes published assets)
```

Merges to `main` deploy automatically via `.github/workflows/deploy.yml` on the BFFS self-hosted
runner. Always use `npm run deploy` locally, never `ng deploy` — the `predeploy` hook pulls the
published TMB assets from gh-pages first so a deploy cannot overwrite the importer's snapshots.

Assets under `src/assets/` that the importer owns (`tmb-data.json`, `tmb-item-notes.csv`) are
refreshed by that hook; `epgp-prices.json` is versioned in the repo.
