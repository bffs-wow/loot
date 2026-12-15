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

## Commands

Verified against Core Loot Manager v5.9.0 (`ConfigManager:RegisterSlash`, prefix `/clm`) and Gargul (`Classes/Commands.lua`, prefix `/gl`).

| Command | What it does | Who can run it |
|---|---|---|
| `/clm importgeneric` | Opens the **Generic Import** window. Paste the standings payload there and press Import. This is the points import — there is no `/clm import`. | CLM *trusted* profiles only (`ACL:IsTrusted`) |
| `/clm importcsv` | Opens the **item value override** importer (`itemId,base,small,medium,large,max`). Not used for standings. | CLM *trusted* profiles only |
| `/gl export` (alias `/gargul export`) | Opens Gargul's Exporter. Set format to **TMB**, copy the CSV, paste into TMB. | Officer with Gargul |
| `/gl thatsmybis` | Gargul's TMB priority importer. **Never used** — priority data must not enter Gargul. | — |

"`/epgp`" in this document means the site page, not an in-game command: `<site>/epgp` (published at `https://bffs-wow.github.io/loot/epgp`).

## Cycle

One raid night, three phases. **All data entry finishes between raids.** Nothing that feeds the site may be left to the last minutes before a pull, because TMB records reach the site only when a publish runs, and the site is what produces the importable JSON.

```
RAID N ENDS  — record everything (same night)
  1. /gl export -> TMB format -> paste into TMB    receipts recorded
  2. mark attendance in TMB (0.5 where applicable) credits recorded
  3. post-raid publish (automatic)                 snapshot refreshed
  4. verify site /epgp: timestamp is post-raid, no unpriced warning

BETWEEN RAIDS  — corrections, with room for a second publish
  5. repairs in TMB (attendance, receipts, notes)  corrections recorded
  6. pre-raid publish (scheduled, or manual run)   corrections reach the site
  7. verify site /epgp again: timestamp moved      propagation confirmed

PRE-PULL  — minutes, no administration
  8. site /epgp -> Copy JSON -> /clm importgeneric EP/GP windowed, PR live
  9. verify CLM standings: in-raid filter, PR sort
 10. announce and pull
```

Ordering rules:

- **Receipts and attendance before the post-raid publish.** A publish that runs first simply republishes the old state; the night's awards are then missing until the next one.
- **Repairs before the pre-raid publish.** A TMB edit is invisible to the site until a publish runs.
- **Publish before import, with propagation time.** The import can only be as fresh as the last completed publish. Importing at pre-pull time is fast and safe *only* because steps 1-7 already happened — it is not where data entry belongs.
- **Never import mid-raid.** It resets GP to the windowed value and erases that night's live charges if receipts are not yet in TMB.
- **One import per night.** The payload is a full snapshot; running it twice is harmless but pointless.

If any publish is missed, the cycle self-heals at the next one — the import recomputes everything from TMB, so nothing accumulates. The only cost of a missed publish is that the night's import reflects stale data.

## Propagation inside the guild

The CLM import writes ledger entries — roster create/config, profile create, `POINTS.Set` for EP and GP, item value overrides — which are transmitted on the **guild** addon channel, not the raid channel. One import therefore covers every raid group in the guild; there is no per-group import.

Two constraints come from the fact that CLM has no server:

- **Sync is live.** Entries reach clients that are online when the import is transmitted, and later clients only if a peer holding those entries is online to answer their state request. On a split night, do not import and immediately log off.
- **One importer per night.** A second import writes absolute `Set` entries too, so pasting an older payload afterwards silently rolls standings back.

Raid groups in a *different guild* are not covered by the guild channel; that case needs CLM's cross-guild sync (whisper tunneling) and is out of scope here.

## One-time setup, screen by screen

The standings import applies **roster configuration** (it calls `SetRosterConfiguration` for every key in the payload), creates the roster and profiles, and sets EP/GP. It therefore covers: point type, `minGP`, `hardCap`, `weeklyCap`, `dynamicValue`, `roundDecimals`, `roundPR`, `basePoints`, `baseSpent`, profiles, and every raider's EP/GP.

Everything below is *not* reachable from the import and must be done once by hand. Nothing else needs configuring — CLM's automatic point awards (boss kill, on-time, raid completion, interval bonuses) default to **off**, `tax` and `minimumPoints` default to 0, and decay is a manual action, not a setting.

### 1. Guild Control (WoW UI, not the addon)

Give the officer rank the **Assistant** or **Manager** guild-rank flag. CLM's trust check is `ACL:IsTrusted()` = `ASSISTANT` or above, and both importers are gated on it — without the rank, `/clm importgeneric` and `/clm importcsv` do not appear at all.

### 2. CLM → Options → Roster → **Default slot values**

The one screen the import cannot fill. For each inventory slot, set the price in the **Base** field and leave the other four tiers at 0; award actions are then mapped to `Award for Base` so the tier never varies. Values here drive the live charge when Gargul awards.

#### Price list (official, agreed 2026-11)

Enter these in the **Base** column only; leave Small / Medium / Large / Max at 0. `epgp-prices.json` carries the identical numbers — change one, change both.

| CLM slot label | GP | Note |
|---|---|---|
| Global | 0 | fallback, never priced |
| Head | 50 | |
| Neck | 60 | |
| Shoulder | 40 | |
| Shirt | 0 | not raid loot |
| Back | 30 | cloak |
| Chest | 50 | |
| Chest (robes) | 50 | same as chest |
| Tabard | 0 | not raid loot |
| Wrist | 10 | deliberately discounted: weak slot |
| Hands | 40 | |
| Waist | 40 | |
| Legs | 50 | |
| Feet | 40 | |
| Finger | 75 | ring |
| Trinket | 100 | |
| One-Hand | 130 | |
| Main Hand | 130 | |
| Off Hand | 70 | MH + OH = 200, same as a two-hand |
| Held In Off-hand | 70 | |
| Two-Hand | 200 | |
| Shield | 70 | off-hand tier |
| Ranged | 130 | bow, gun, crossbow |
| Ranged (wands) | 65 | stat stick |
| Non-equippable | 75 | tier tokens, quest starters; other non-equippables are corrected per item in TMB |
| Bag | 0 | |
| Ammo | 0 | |
| Thrown | 65 | stat stick |
| Quiver | 0 | |
| Relic | 20 | libram, idol, totem, sigil |

Chase items and legendaries are 200 GP via a per-item `officer_note` override, not a slot price.

### 3. CLM → Integrations → **Gargul Integration**

- Toggle **on** — otherwise an award in Gargul does nothing in CLM.
- Six dropdowns. Defaults are `None`, so all six must be set:
  - `Reserved MS`, `Regular MS`, `Prioritized MS` → **Award for Base**
  - `Reserved OS`, `Regular OS`, `Prioritized OS` → **Award for Free**

Any OS case left on a priced value charges an off-spec raider GP.

### 4. CLM → Integrations → **Export**

Leave CLM's own export unused. In particular never select the `TMB` format: Gargul is the only TMB loot writer.

### 5. Gargul → `/gl export` → format

Set the export format to **TMB** (persists). Without it the CSV has no `offspec` column and TMB records every award as main-spec, so the site charges full price for off-spec loot.

### 6. TMB

- Attendance period = 5 weeks (this *is* the EP window).
- Item notes: `officer_note` = price override or `free`.
- Habits, not settings: 0.5 credit for late/early/unprepared; standby earns full credit.

### 7. Deploying the site

`npm run deploy` runs `predeploy`, which copies the published `tmb-data.json` and `tmb-item-notes.csv` from the gh-pages branch back into `src/assets/` before building. This matters because the build copies `src/assets/` into `dist/`, so a plain deploy would overwrite the importer's latest snapshot with whatever was last committed.

- The repo is public, so the fetch needs no credentials. Discord auth is only used by tmb-import when it scrapes TMB.
- The fetch failing aborts the deploy: publishing a page whose data file is missing is worse than not deploying.
- Never run `ng deploy` directly; it skips the guard.

### 8. Importer and site

See the table below — export URLs, item-notes publication, cron jobs, `tmbBaseUrl`, `currentRaids`, and the price asset.

## One-time setup

| Where | Setting |
|---|---|
| TMB | Attendance period = 5 weeks. Late / early / unprepared = 0.5 credit. Standby = full credit. |
| TMB items | `officer_note` = numeric price override (e.g. `250`), or `free` / `nocost` to charge 0. These win over the slot table. No tier or chase labels are used. |
| tmb-import | `EXPORT_DATA_URL` and `EXPORT_ITEMS_URL` point at the current guild; item-notes CSV published as `assets/tmb-item-notes.csv` |
| Site | `tmbBaseUrl` = current guild; `currentRaids` = the **officially raided** instances. Browsing is filtered to these, so historical tiers disappear from the Raids dropdown while old items still resolve by id. Entries must match TMB's `instance_name` exactly, and a new tier only shows once TMB knows its loot (discovered from imports). |
| Price table | `assets/epgp-prices.json` — slot id → GP. See [Changing a price](#changing-a-price). |
| CLM roster | Point type EPGP, `minGP = 100`, `hardCap = 1000`, `weeklyCap = 200`, dynamic item values **off**, default slot values = the same prices as `epgp-prices.json` |
| CLM integrations | Gargul integration **on**. Main-spec cases (reserved / prioritized / wishlisted / regular) map to the priced tier; **both off-spec cases map to `Award for free`**, which charges 0 GP. Price never varies by main-spec case. |
| CLM | Decay never used. Auctions never used. CLM's own TMB export **off**. |

The standings payload also carries roster config (`minGP`, `hardCap`, `weeklyCap`, `dynamicValue`, `roundPR`), so the first import configures CLM as well as seeding it.

## Per raid night

Mirrors [Cycle](#cycle). Order matters: the after-raid phase is the one that must never slip.

### After the raid (same night)

1. `/gl export` → format **TMB** → copy → paste into TMB. Receipts must be in TMB before the post-raid publish runs.
2. Mark attendance in TMB, 0.5 credit where a raider was late, left early, or was unprepared.
3. Let the post-raid publish complete, then check the site's EPGP page: the snapshot `imported` timestamp must be newer than your edits, and no unpriced-receipt warning should be present.
4. If the publish has not run or the timestamp is older than the edits, run the importer manually — do not leave it for the next night.

### Between raids

5. Repairs in TMB only (attendance credit, receipts, `officer_note` prices). Never edit points in CLM or on the site.
6. Pre-raid publish pushes the repairs to the site.
7. Re-check the site's EPGP page: timestamp moved, no unpriced receipts, standings look sane.

### Pre-pull (minutes)

No administration happens here — everything is already recorded and published. This phase only moves numbers into the game.

**One thing decides whether tonight's awards are recorded at all:** CLM must have a **raid created and in progress** for the roster. Nothing auto-creates one — it comes from the Raid panel in CLM. Without it, every Gargul award is dropped (`RaidManager:GetProfileRaid` returns nil) with a debug-only message, and loot silently never reaches CLM.

**One CLM raid per concurrent WoW raid group — required for live GP.** A CLM raid mirrors the WoW raid roster of its *owner*: an assistant who is raid leader or master looter (`IsRaidOwner`). On roster changes the owner's client diffs the live WoW roster against the CLM raid and adds joiners / drops leavers. A profile belongs to only one CLM raid at a time, and leavers become *standby*, not raid members — and the Gargul mirror requires `GetProfileRaid`, so a group without its own CLM raid gets **no live GP updates** that night (its loot still reaches TMB via `/gl export` and prices correctly at the next import).

Split-night procedure:
1. **40-man start:** the raid leader/ML (an assistant) opens CLM → Raids, creates a raid on roster `Main`, starts it while in the WoW raid. All 40 join the CLM raid.
2. **Split into 20s:** the group that still contains the original owner stays on that CLM raid (leavers drop off automatically). Each *other* group needs its own assistant (raid leader/ML, **not** the 40-raid's owner — a client can own only one active CLM raid) to create and start a second CLM raid while in their group.
3. **Further splits / merges:** same rule per concurrent group; after a re-merge the surviving owner's roster update re-adds everyone, and the spare raid can be ended.
4. **End of night:** each raid owner ends their CLM raid.

1. On the site's EPGP page, press **Copy import JSON**, then in game: `/clm importgeneric` → paste into the *Input JSON exported standings* box → Import.
2. Verify CLM standings: EP, GP, PR populated; filter `in raid`; sort by PR descending.
3. Announce: rolls decide interest, PR decides between rollers. Pull.

### During the raid

1. Item drops → roll in Gargul. Note who rolled.
2. Core Loot Manager → Standings → filter `in raid` → sorted by PR.
3. The first roller found in that list wins.
4. Equal PR to two decimals → highest roll wins.
5. Award in Gargul; CLM mirrors the award and charges the fixed price, so PR re-sorts for the next drop. Off-spec awards charge nothing.

The Gargul priority list is **not** used to rank raiders: it is a snapshot and would drift after the first award of the night. CLM standings are live.

## Repairs

Matches [Cycle](#cycle) steps 5-7. Repairs are made in TMB only. TMB edits are worthless until published, and CLM edits are worthless once imported — never fix points in CLM or on the site.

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

The default slot prices deliberately live in **two places**, and both must be changed together:

1. `assets/epgp-prices.json` on the **gh-pages** branch — drives the site's EPGP calculation. Editing takes effect on the next page load, no rebuild.
2. CLM roster → **Default slot values** — drives the live charge when Gargul awards.

This duplication is accepted, not accidental. CLM's standings import sets roster configuration but **not** item values, and default slot values have no import channel at all. The workaround — generating a `/clm importcsv` override row for every known item so defaults become importable — is rejected: hundreds of per-item override entries cause in-game performance problems (the same pathology we hit with Gargul priority lists).

So after changing either side, verify the other by reading the current table: `/admin?section=egpg-tools` prints the effective slot prices straight from `epgp-prices.json`, which is the list to mirror into CLM. Drift shows up as live PR disagreeing with the next import's PR.

### Item value overrides (`/clm importcsv`)

Not part of the nightly cycle. Run it only when the override set changes:

- a new phase or chase list introduces items whose price is not their slot price
- a durable price correction (one-off refunds belong in TMB `officer_note`, not here)
- a roster was recreated — overrides live in roster state, not in the standings payload

Re-running the same file is harmless: rows whose five tier values already match are skipped. Any row that does change adds one ledger entry per item, guild-synced.

Row format requires **all five tiers**, so repeat the price across all of them:

```
itemId,base,small,medium,large,max
22632,200,200,200,200,200
```

That way a mis-mapped award case cannot charge a different amount. Every override must also exist on the site side (`epgp-prices.json` or an `officer_note`), or live and imported GP diverge until the next import.

## Multi-stage items (legendaries)

A legendary is charged **once, on the final object**, not per component. Components are free, so a raider is never billed for progress toward a reward they may not finish — and, more importantly, component charges would expire out of the 35-day window long before the legendary lands, hiding the cost entirely.

Implementation is data-only; no code path changes:

| Item | Id | `officer_note` |
|---|---|---|
| Splinter of Atiesh (component ×40) | 22726 | `free` |
| Atiesh, Greatstaff of the Guardian (final) | 22630 / 22631 / 22632 | `200` |
| Bindings of the Windseeker (left / right) | 18563 / 18564 | `free` |
| Thunderfury, Blessed Blade of the Windseeker (final) | 19019 | `200` |
| Eye of Sulfuras (component) | 17204 | `free` |
| Sulfuron Ingot (component) | 17203 | `free` |
| Sulfuras, Hand of Ragnaros (final) | 17182 | `200` |

Recipient selection for legendaries is a loot-council call; the 200 GP charge still applies, so an LC award does not bypass cost.

Both sides read the same notes: the site prices the receipt from `officer_note`, and **Copy override CSV** on `/epgp` emits the matching `/clm importcsv` rows (0 for components, 200 for the final object), so the live charge and the imported GP agree.

Tier tokens are a different case and are *not* free: the token is the priced item (75), and the piece it is exchanged for carries no receipt.

## Failure table

| Symptom | Cause | Fix |
|---|---|---|
| CLM PR is stale | import skipped | re-run the site payload → `/clm importgeneric` |
| Import at pre-pull used stale data | data entry done after the last publish, or publish skipped | run the importer manually, verify the site's EPGP timestamp, import again |
| GP wrong after import | receipts missing in TMB | export receipts, publish, import |
| Duplicate loot rows in TMB | CLM TMB export enabled | disable it |
| Award did not charge | raider has no CLM profile | complete an import first |
| Award produced no CLM record at all | no active CLM raid for the roster | create/start the raid in CLM's Raid panel before pulling |
| Award produced no CLM record at all | Gargul integration off, or the award case is still `None` | Integrations → Gargul Integration: enable, map all six cases |
| Award produced no CLM record at all | award not broadcast | officer must be ML/assist (or a solo award) so Gargul broadcasts |
| GP on the site never moves despite receipts | receipt dates not read (older builds) | fixed: dates live at `pivot.received_at` |
| Wrong amount charged | missing slot price, missing item override, or award cases mapped to different tiers | fix price / mapping |
| CLM and site GP disagree | live charges between imports | expected; import resets to windowed GP |
| Site `/epgp` shows unpriced receipts | slot id absent from `epgp-prices.json` | add the slot or an `officer_note` override |
| Site data silently old | deploy ran without the guard (e.g. `ng deploy` directly) | use `npm run deploy`, which refreshes assets from gh-pages first; then re-run the importer if needed |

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
