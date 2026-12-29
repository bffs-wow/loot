# 0004: Three views — home summary, full EPGP standings, aggregate statistics

The home page, `/epgp` and `/statistics` each rendered a near-identical standings table, so a reader could not tell what any page was for. The split is now explicit: **home** is the minimum everyone needs (compact standings + recent loot), **/epgp** is the complete per-raider standings view (everything known about a raider, sortable and filterable, plus the item price table), and **/statistics** carries aggregates only — totals, per raid night, most awarded items, per class, slot mix, attendance spread. Per-raider numbers live on `/epgp` and `/roster`; statistics answers questions no other page answers.

Both standings tables share one sortable/filterable table component: header-click sorting, a quick filter across every text column, and class chips that combine with the filter.

## Considered options

- **One standings page** with everything: rejected — the home page's job is a glance, and a 14-column table is not that.
- **Statistics as another standings table**: rejected — it repeated `/epgp` with slightly different columns and answered nothing new.
- **Separate sort/filter implementations per table**: rejected — the sorting, ARIA and empty-state behaviour would drift apart.

## Consequences

- a new raider field shown on the standings is added to the full column set on `/epgp`, not to home
- the statistics page reads only published assets and derives aggregates client-side, so it updates with the importer like every other page
- the three pages can be told apart from their headings alone: *EPGP standings* (home), *EPGP* (tabs), *Statistics* (aggregates)
