# Best Friends Loot Context

Domain glossary for the guild's EPGP (Effort Points / Gear Points) loot system on WoW Forever, where both EP and GP forget after five weeks.

## Language

### Roster & Standings

**Raider**:
An active guild member participating in or on standby for official raids.
_Avoid_: Core raider, member

**Recruit**:
A prospective raider in trial status.
_Avoid_: Trial, initiate, pug

**Standby Raider**:
A raider who was benched on a raid night; earns full attendance credit, identical to an active raider.
_Avoid_: Bench, alternate, backup

**Priority Rating (PR)**:
The ratio of windowed Effort Points to windowed Gear Points (EP / GP); the sole ordering used to choose between interested raiders.
_Avoid_: DKP, roll score, rank

**Raid Night**:
The unit of attendance and of the publish/import cycle: officers mark attendance, publish, and import once per raid night.
_Avoid_: Raid, reset, lockout

### Effort Points (EP)

**Effort Points (EP)**:
`100 × attendance credits` earned within the window; full credit for attendance or standby, half credit for late arrival, early departure, or unpreparedness.
_Avoid_: DKP, attendance score, karma

**Attendance Credit**:
The fractional raid credit recorded in TMB (0.5 or 1.0) that converts to EP at 100 points per full credit.
_Avoid_: Attendance tick, checkpoint, signup

**Window**:
The trailing 35 calendar days over which both EP and GP are counted; nothing older contributes to PR.
_Avoid_: Decay, season, phase

### Gear Points (GP)

**Gear Points (GP)**:
`100 + Σ item prices` for receipts inside the window; every item carries a fixed price by slot.
_Avoid_: Item cost, DKP spent, bid

**Base GP Floor**:
The 100 GP every raider holds, which also prevents division by zero and serves as the GP a raider returns to as purchases fall out of the window.
_Avoid_: Starting GP, minimum bid

**Item Price**:
The GP charged for an item, fixed by its slot, with a per-item override where the published list needs one.
_Avoid_: Bid, cost, value

**Slot Price**:
The default GP for an equipment slot, held in the price table and keyed by the game's inventory type id (6 = belt, 9 = bracers, 17 = two-hand).
_Avoid_: Slot multiplier, weight

**Price Table**:
`assets/epgp-prices.json`, the published slot prices the site reads when computing GP; editable without a rebuild.
_Avoid_: Price sheet, cost config

**Chase Item**:
An item priced above its slot default by an officer note override, rather than by any tier label.
_Avoid_: Tier S item, legendary tier

**Priced Item**:
An item whose award moves GP and therefore PR at the moment it is awarded.
_Avoid_: Upgrade, drop, loot

**Free Item**:
An item awarded at 0 GP; recorded as received but does not affect PR.
_Avoid_: Rot, greed, transmog

**Component Item**:
An item that only has value as part of a multi-stage reward (splinter, binding, eye); always a Free Item, since the finished legendary is charged instead.
_Avoid_: Reagent, fragment price

**Off-Spec Award**:
Any award flagged off-spec in Gargul or TMB (`pivot.is_offspec = 1`); always a Free Item.
_Avoid_: Minor upgrade, sidegrade, OS bid

### Allocation

**Roll**:
The interest signal raiders use for a drop; the highest roll also decides between raiders whose PR is equal.
_Avoid_: Bid, need, greed roll

**Decision Table**:
Core Loot Manager's standings window, filtered to raiders in the raid and sorted by PR, from which the officer picks the highest-PR raider who rolled.
_Avoid_: Priority list, prio payload, tier list

### Ingest & Tooling

**TMB Source**:
The That's My BiS export (`assets/tmb-data.json`), the only record of attendance credit and loot receipts.
_Avoid_: Google sheet, CSV export, mirror

**Item Notes Export**:
The That's My BiS item-notes CSV (`assets/tmb-item-notes.csv`) carrying per-item price overrides in the officer note column.
_Avoid_: Item catalog, overrides file

**Snapshot**:
One published TMB dataset, wrapped with an `imported` timestamp; every publish replaces the previous snapshot.
_Avoid_: Dump, export file

**Publish**:
An importer run that writes a fresh snapshot (and item notes) onto the site's gh-pages assets.
_Avoid_: Sync, refresh, deploy

**Standings view**:
The per-raider table of current EP, GP and PR: compact on the home page, complete on `/epgp` (the "everything" view), both sortable and filterable.
_Avoid_: leaderboard, rankings

**Statistics**:
Aggregate reporting over recorded loot (totals, per raid night, popular items, per class, slot mix, attendance spread) — never a per-raider standings table.
_Avoid_: stats table, rankings

**Standings Payload**:
The JSON produced by the site page and pasted into `/clm importgeneric` to set EP and GP absolutely for all raiders.
_Avoid_: DKP string, lua export

**Repair**:
A correction made in TMB (attendance credit, receipt, note), taking effect only after the next publish and import.
_Avoid_: Fix, adjustment, edit

**Live Charge**:
The GP Core Loot Manager deducts when Gargul awards an item, updating PR immediately.
_Avoid_: Immediate decay, sync

### Retired with ADR 0003

**Raid Checkpoint** (25/50/25 EP): replaced by per-raid credit with half credit for late, early, or unprepared.
**Min EP Threshold** (100 EP to bid): retired; EP is windowed and accrues in a single raid night.
**Minor Upgrade / Off-Spec tiers** (50% / 25%): replaced by a single fixed price per slot.
**Weekly Decay** (10–15%): retired; forgetting is the 35-day window, computed by the site.
**Gargul Priority Payload**: retired; PRI order drifts after the first award of the night, so the decision table is live Core Loot Manager standings.
**Slot Multiplier**: replaced by the published per-slot price table.
**Tier labels** (S/A/B chase markers): not used; chase pricing is an officer note override.
