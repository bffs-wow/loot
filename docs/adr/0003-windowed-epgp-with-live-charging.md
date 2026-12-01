# 0003: Windowed EPGP with live in-game charging and TMB as sole source of truth

**Status**: accepted. Supersedes 0002 and 0001.

The guild moved from Mists of Pandaria to WoW Forever, where loot is priced by slot and both EP and GP forget after five weeks: `PR = EP / GP` over a rolling 35-day window. Core Loot Manager cannot express that window (no horizon feature — only manual percent decay), so the window is computed outside the addon by the site and imported as an absolute standings snapshot. TMB is the only source of truth (attendance credit and loot receipts); Core Loot Manager holds imported standings and mirrors Gargul awards at the fixed item price so GP and PR move live during a raid, and its standings window is the officer's decision table. Gargul collects rolls and awards; it carries no priority data.

## Considered options

- **CLM decay events (~20%/week)** to approximate the window inside the addon. Rejected: exponential decay cannot reproduce a hard cutoff, and it would double-count against an imported window.
- **Site-computed GP with no in-game charge** (import-only, ranking frozen per raid or per week). Rejected: losing live PR removed feedback the officers rely on and forced frozen-ranking rules.
- **Gargul priority exports (`/gl tmb`)** carrying PR order into item tooltips. Rejected: with live charging the payload goes stale after the first award of the night, leaving a second, drifting source of truth.
- **CLM's own TMB loot export** alongside Gargul's. Rejected: two writers produce duplicate TMB rows, since TMB dedupes on a source-specific checksum.

## Consequences

- Officers never edit points in CLM or on the site: repairs are made in TMB, then republished and reimported.
- The weekly/nightly import is the only thing that trims to the window; decay events must never be used.
- Receipts must reach TMB at raid end, or the next import refunds that night's charges.
- Every app deploy overwrites the gh-pages `assets/` copy, so the importer must run again after a deploy.
- Priced minor items make passing strictly optimal until a raider's target drops; this is accepted behaviour, not a defect.
