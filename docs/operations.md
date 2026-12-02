# Operations

How the EPGP system is run raid to raid. Design rationale: [ADR 0003](adr/0003-windowed-epgp-with-live-charging.md). Vocabulary: [CONTEXT.md](../CONTEXT.md).

## Model

```
EP = 100 × (attendance_percentage × raid_count)     capped at 1000
GP = 100 + Σ item prices for main-spec receipts in the last 35 days
     (off-spec awards and `free` note overrides charge 0)
PR = EP / GP
```

TMB holds attendance and receipts and does the EP windowing itself: its export carries only aggregate credits over TMB's configured attendance period, with half credit already expressed as a fractional percentage (e.g. 8.5 credits). The site therefore re-windows **GP only**, from receipt dates. The site computes EP, GP and PR and emits the standings payload. CLM imports it and, from then on, is the in-game decision table. Gargul collects rolls and awards; each award is mirrored into CLM, which charges the item's fixed price so GP and PR move immediately.

## Cycle

One raid night, three phases. The ordering matters more than the individual clicks:

```
RAID N ENDS
  1. /gargul export  ->  paste into TMB            receipts recorded
  2. mark attendance in TMB                         credits recorded
  3. post-raid publish (automatic)                  site snapshot refreshed

BETWEEN RAIDS  (N and N+1)
  4. repairs in TMB (attendance, receipts, notes)   corrections recorded
  5. pre-raid publish (scheduled, or manual run)    corrections reach the site
  6. verify /epgp: imported timestamp moved, no unpriced-receipt warning

RAID N+1 STARTS
  7. /epgp -> Copy import JSON -> /clm import       EP/GP windowed, PR live
  8. verify CLM standings: in-raid filter, PR sort
  9. rolls in Gargul, award by CLM standings, CLM charges live
```

Ordering rules:

- **Receipts before publish.** A publish that runs before `/gargul export` + the TMB paste simply republishes the old state; the night's awards are then missing until the next run.
- **Repairs before the pre-raid publish.** A TMB edit is invisible to both the site and CLM until a publish runs.
- **Publish before import.** The import must be built from the repaired snapshot, not the one published straight after the raid.
- **Import before the first pull, never during the raid.** Importing mid-raid resets GP to the windowed value and erases that night's live charges if receipts are not yet in TMB.
- **One import per night.** The payload is a full snapshot; running it twice in a night is harmless but pointless.

If any publish is missed, the cycle still self-heals at the next one — the import recomputes everything from TMB, so nothing accumulates.

## One-time setup

| Where | Setting |
|---|---|
| TMB | Attendance period = 5 weeks. Late / early / unprepared = 0.5 credit. Standby = full credit. |
| TMB items | `officer_note` = numeric price override (e.g. `250`), or `free` / `nocost` to charge 0. These win over the slot table. No tier or chase labels are used. |
| tmb-import | `EXPORT_DATA_URL` and `EXPORT_ITEMS_URL` point at the current guild; item-notes CSV published as `assets/tmb-item-notes.csv` |
| Site | `tmbBaseUrl` and `currentRaids` match the current expansion |
| Price table | `assets/epgp-prices.json` — slot id → GP. See [Changing a price](#changing-a-price). |
| CLM roster | Point type EPGP, `minGP = 100`, `hardCap = 1000`, `weeklyCap = 200`, dynamic item values **off**, default slot values = the same prices as `epgp-prices.json` |
| CLM integrations | Gargul integration **on**. Main-spec cases (reserved / prioritized / wishlisted / regular) map to the priced tier; **both off-spec cases map to `Award for free`**, which charges 0 GP. Price never varies by main-spec case. |
| CLM | Decay never used. Auctions never used. CLM's own TMB export **off**. |

The standings payload also carries roster config (`minGP`, `hardCap`, `weeklyCap`, `dynamicValue`, `roundPR`), so the first import configures CLM as well as seeding it.

## Per raid night

Same steps as [Cycle](#cycle), stated in full.

**Before the first pull**

1. Mark the previous raid night's attendance in TMB (0.5 credit where applicable).
2. If the previous night's awards are not yet in TMB: `/gargul export`, then paste into TMB.
3. Confirm the site published after those changes — the `/epgp` header shows the snapshot's `imported` timestamp.
4. On `/epgp`, press **Copy import JSON**, then in game: `/clm import` → paste → Import.
5. Verify CLM standings: EP, GP, PR populated; filter `in raid`; sort by PR descending.
6. If `/epgp` shows an **unpriced receipt** warning, fix that slot in `epgp-prices.json` or add an `officer_note` for the item before the raid.
7. Announce that rolls decide interest and PR decides between rollers.

**During the raid**

Off-spec awards are free: no GP, no PR change. Gargul flags the award off-spec and CLM's integration maps it to `Award for free`; the site excludes off-spec receipts (`pivot.is_offspec = 1`) from GP on the next import, so live and imported values agree.

1. Item drops → roll in Gargul. Note who rolled.
2. Core Loot Manager → Standings → filter `in raid` → sorted by PR.
3. The first roller found in that list wins.
4. Equal PR to two decimals → highest roll wins.
5. Award in Gargul; CLM mirrors the award and charges the fixed price, so PR re-sorts for the next drop.

The Gargul priority list is **not** used to rank raiders: it is a snapshot and would drift after the first award of the night. CLM standings are live.

**After the raid**

1. `/gargul export` → paste into TMB. Same night, every night.
2. Mark attendance (or leave for the next pre-raid step).
3. Publish runs (post-raid job). Verify the site timestamp moved.

## Repairs

Matches [Cycle](#cycle) step 4. Repairs are made in TMB only. TMB edits are worthless until published, and CLM edits are worthless once imported — never fix points in CLM or on the site.

| TMB repair | Effect at the next import |
|---|---|
| Attendance credit changed | EP recomputed |
| Receipt deleted | GP refunded; item leaves the window |
| Receipt added | GP charged |
| `officer_note` changed | price used for that item (`free` → 0 GP) |
| Receipt flagged/unflagged off-spec | excluded from / included in GP |
| Raid deleted | its credits and receipts leave the window |

Sequence: repair in TMB → publish → import. A repair made after the post-raid publish needs a pre-raid publish (scheduled, or `docker compose run --rm tmb-import`) before that night's import.

## Changing a price

Prices exist twice and both must be changed together:

1. `assets/epgp-prices.json` on the **gh-pages** branch — drives the `/epgp` calculation. Editing there takes effect on the next page load, no rebuild.
2. CLM roster → **Default slot values** — drives the live charge when Gargul awards.

If they drift, the PR raiders see during a raid differs from the PR the next import computes. For a single awkward item, prefer a TMB `officer_note` override: it changes only the site side, so use it for refunds and one-offs rather than for durable pricing. (Drift tracking: issue #20.)

## Failure table

| Symptom | Cause | Fix |
|---|---|---|
| CLM PR is stale | import skipped | re-run `/epgp` payload → `/clm import` |
| GP wrong after import | receipts missing in TMB | export receipts, publish, import |
| Duplicate loot rows in TMB | CLM TMB export enabled | disable it |
| Award did not charge | raider has no CLM profile | complete an import first |
| Wrong amount charged | missing slot price, missing item override, or award cases mapped to different tiers | fix price / mapping |
| CLM and site GP disagree | live charges between imports | expected; import resets to windowed GP |
| `/epgp` shows unpriced receipts | slot id absent from `epgp-prices.json` | add the slot or an `officer_note` override |
| Site data silently old | `npm run deploy` overwrote gh-pages assets with the repo copy | re-run the importer after any deploy |

## Hard guards

- Never import mid-raid: it resets GP to the windowed value and erases that night's live charges if receipts are not yet in TMB.
- Never run decay events.
- Never use CLM auctions.
- Never import priority data into Gargul (no `/gl tmb`, no prio CSV) — the decision table is CLM standings.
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
