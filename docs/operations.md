# Operations

How the EPGP system is run raid to raid. Design rationale: [ADR 0003](adr/0003-windowed-epgp-with-live-charging.md). Vocabulary: [CONTEXT.md](../CONTEXT.md).

## Model

```
EP = 100 × attendance credits in the last 35 days      (capped at 1000)
GP = 100 + Σ item prices for receipts in the last 35 days
PR = EP / GP
```

TMB holds attendance and receipts. The site computes EP/GP/PR. Core Loot Manager imports the result and is the in-game decision table. Gargul collects rolls and awards; its award charges GP in CLM immediately.

## One-time setup

| Where | Setting |
|---|---|
| TMB | Attendance period = 5 weeks. Late / early / unprepared = 0.5 credit. Standby = full credit. |
| TMB items | `officer_note` = numeric price override (or `free`); `tier_label = S` for chase items |
| tmb-import | `EXPORT_DATA_URL` and `EXPORT_ITEMS_URL` point at the current guild; item-notes CSV copied to `assets/tmb-item-notes.csv` |
| Site | `tmbBaseUrl` and `currentRaids` match the current expansion |
| CLM roster | Point type EPGP, `minGP = 100`, `hardCap = 1000`, `weeklyCap = 200`, dynamic item values **off**, default slot values = published price list, per-item overrides for chase and legendary items |
| CLM integrations | Gargul integration **on**; every award case (reserved / prioritized / wishlisted / off-spec / regular) mapped to the **same** value tier |
| CLM | Decay never used. Auctions never used. CLM's own TMB export **off**. |

## Per raid night

**Before the first pull**

1. Mark the previous raid night's attendance in TMB (0.5 credit where applicable).
2. If the previous night's awards are not yet in TMB: `/gargul export`, then paste into TMB.
3. Confirm the site published after those changes — check the snapshot's `imported` timestamp.
4. Copy the standings payload from the site, then `/clm import` → Import.
5. Verify CLM standings: EP, GP, PR populated; filter `in raid`; sort by PR descending.
6. Announce that rolls decide interest and PR decides between rollers.

**During the raid**

1. Item drops → roll in Gargul. Note who rolled.
2. Core Loot Manager → Standings → filter `in raid` → sorted by PR.
3. The first roller found in that list wins.
4. Equal PR to two decimals → highest roll wins.
5. Award in Gargul; CLM mirrors the award and charges the fixed price, so PR re-sorts for the next drop.

**After the raid**

1. `/gargul export` → paste into TMB. Same night, every night.
2. Mark attendance (or leave for the next pre-raid step).
3. Publish runs (post-raid job). Verify the site timestamp moved.

## Repairs

Repairs are made in TMB only. TMB edits are worthless until published, and CLM edits are worthless once imported — never fix points in CLM or on the site.

| TMB repair | Effect at the next import |
|---|---|
| Attendance credit changed | EP recomputed |
| Receipt deleted | GP refunded; item leaves the window |
| Receipt added | GP charged |
| Item note / tier changed | price used for that item |
| Raid deleted | its credits and receipts leave the window |

Sequence: repair in TMB → publish → import. A repair made after the post-raid publish needs a pre-raid publish (scheduled, or `docker compose run --rm tmb-import`) before that night's import.

## Failure table

| Symptom | Cause | Fix |
|---|---|---|
| CLM PR is stale | import skipped | re-run site payload → `/clm import` |
| GP wrong after import | receipts missing in TMB | export receipts, publish, import |
| Duplicate loot rows in TMB | CLM TMB export enabled | disable it |
| Award did not charge | raider has no CLM profile | complete an import first |
| Wrong amount charged | missing item override, or award cases mapped to different tiers | fix override / mapping |
| CLM and site GP disagree | live charges between imports | expected; import resets to windowed GP |
| Site data silently old | `npm run deploy` overwrote gh-pages assets with the repo copy | re-run the importer after any deploy |

## Hard guards

- Never import mid-raid: it resets GP to the windowed value and erases that night's live charges if receipts are not yet in TMB.
- Never run decay events.
- Never use CLM auctions.
- Never import Gargul or TMB priority data (no `/gl tmb`, no prio CSV) — the decision table is CLM standings.
- Exactly one TMB loot writer: Gargul.

## Verification

After an import, spot-check one raider: EP = `100 × credits`, GP = `100 + Σ receipts in 35 days`, PR = EP/GP. If those three hold, the pipeline is consistent.

## Cron

`cron.yaml` in `bffs-wow/tmb-import` is the schedule's source of truth.

| Job | Purpose |
|---|---|
| post-raid | publish attendance and receipts after each raid night |
| pre-raid | publish overnight repairs before the next raid night |
| daily fallback | drift on non-raid days |
