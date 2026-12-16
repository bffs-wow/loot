/**
 * Runnable self-check for EPGP math. No test framework:
 *   node scripts/epgp-selfcheck.ts
 */
import assert from 'node:assert';
import {
  buildImportPayload,
  buildOverrideCsv,
  computeStandings,
  DEFAULT_PRICES,
  parseItemNotesCsv,
  parsePriceConfig,
  buildInventoryTypeMap,
  lookupItemPrice,
  priceFor,
  receiptPrice,
  receiptReceivedAt,
  WINDOW_DAYS,
} from '../src/app/epgp/epgp.math.ts';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse('2026-11-25T20:00:00Z');
const daysAgo = (d: number) =>
  new Date(now - d * DAY).toISOString().replace('T', ' ').slice(0, 19);

// --- price resolution ---
// official price list
assert.equal(priceFor(17, undefined), 200, 'two-hand');
assert.equal(priceFor(13, undefined), 130, 'one-hand');
assert.equal(priceFor(21, undefined), 130, 'main-hand');
assert.equal(priceFor(15, undefined), 130, 'ranged (bow/gun/crossbow)');
assert.equal(priceFor(14, undefined), 70, 'shield = off-hand tier');
assert.equal(priceFor(22, undefined), 70, 'off-hand weapon');
assert.equal(priceFor(23, undefined), 70, 'held in off-hand');
assert.equal(priceFor(12, undefined), 100, 'trinket');
assert.equal(priceFor(11, undefined), 75, 'ring');
assert.equal(priceFor(2, undefined), 60, 'neck');
assert.equal(priceFor(1, undefined), 50, 'head');
assert.equal(priceFor(5, undefined), 50, 'chest');
assert.equal(priceFor(7, undefined), 50, 'legs');
assert.equal(priceFor(3, undefined), 40, 'shoulder');
assert.equal(priceFor(10, undefined), 40, 'hands');
assert.equal(priceFor(6, undefined), 40, 'waist');
assert.equal(priceFor(8, undefined), 40, 'feet');
assert.equal(priceFor(16, undefined), 30, 'cloak');
assert.equal(priceFor(9, undefined), 10, 'bracers (discounted)');
assert.equal(priceFor(28, undefined), 20, 'relic');
assert.equal(priceFor(26, undefined), 65, 'wand is a stat stick');
assert.equal(priceFor(25, undefined), 65, 'thrown is a stat stick');
assert.equal(priceFor(0, undefined), DEFAULT_PRICES.tokenPrice, 'tier token');
assert.equal(priceFor(4, undefined), 0, 'shirt is not raid loot');
assert.equal(priceFor(99, undefined), undefined, 'unknown slot is unpriced');
assert.equal(
  priceFor(21, undefined) + priceFor(22, undefined),
  priceFor(17, undefined),
  'MH + OH equals a two-hand'
);
assert.equal(DEFAULT_PRICES.slotPrices[11], 75, 'ring');

// --- price table loaded from assets/epgp-prices.json (string keys) ---
const overridePrices = parsePriceConfig({
  tokenPrice: 60,
  slotPrices: { '11': 90, '17': 250 },
});
assert.equal(priceFor(11, undefined, overridePrices), 90, 'asset table overrides default');
assert.equal(priceFor(0, undefined, overridePrices), 60, 'asset token price');
assert.equal(priceFor(17, undefined, overridePrices), 250, 'two-hand from asset');
assert.equal(
  parsePriceConfig(null).slotPrices[11],
  DEFAULT_PRICES.slotPrices[11],
  'missing asset falls back to defaults'
);
assert.equal(
  priceFor(11, undefined, parsePriceConfig({ slotPrices: { 'x': 1 } })),
  75,
  'garbage asset falls back to defaults'
);

const notes = parseItemNotesCsv(
  [
    'name,id,instance_name,source_name,guild_note,prio_note,officer_note,tier,tier_label,created_at,updated_at',
    '"Atiesh, Greatstaff of the Guardian",22632,Naxxramas,Kel\'Thuzad,,,,,,,',
    '"Splinter of Atiesh",22726,Naxxramas,Trash,,,free,,,,',
    '"Wartorn Cloth Scrap",22376,Naxxramas,Trash,,,250,,,,',
  ].join('\n')
);
assert.equal(notes.get(22726)?.officerNote, 'free', 'quoted names parsed, column 6 kept');
assert.equal(priceFor(0, notes.get(22726)), 0, 'free override');
assert.equal(priceFor(0, notes.get(22376)), 250, 'numeric override beats token price');
assert.equal(notes.has(22632), true, 'name containing a comma parses to its id');

// --- window + EP/GP ---
const raiders = [
  {
    name: 'Veteran',
    class: 'Warrior',
    attendance_percentage: 1,
    raid_count: 10,
    received: [
      // TMB nests the date under pivot; this is the shape that reaches the site.
      { item_id: 100, inventory_type: 17, pivot: { received_at: daysAgo(34) } }, // 200, in
      { item_id: 101, inventory_type: 9, pivot: { received_at: daysAgo(36) } }, // 10, out
      { item_id: 100, inventory_type: 17, pivot: { received_at: daysAgo(WINDOW_DAYS) } }, // boundary: in
      // Flat fallback still accepted.
      { item_id: 102, inventory_type: 9, received_at: daysAgo(1) }, // 10, in
    ],
  },
  {
    name: 'Capped',
    class: 'Mage',
    attendance_percentage: 1,
    raid_count: 12,
    received: [{ item_id: 22376, inventory_type: 0, pivot: { received_at: daysAgo(1) } }], // 250 via note
  },
  {
    name: 'Offspec',
    class: 'Priest',
    attendance_percentage: 1,
    raid_count: 10,
    received: [
      // off-spec award: free, even though a two-hand would cost 200
      { item_id: 200, inventory_type: 17, pivot: { received_at: daysAgo(1), is_offspec: 1 } },
      // 'free' officer note: also free
      { item_id: 22726, inventory_type: 0, pivot: { received_at: daysAgo(1) } },
    ],
  },
  {
    name: 'Unpriced',
    class: 'Rogue',
    attendance_percentage: 0.5,
    raid_count: 3,
    received: [{ item_id: 555, inventory_type: 99, pivot: { received_at: daysAgo(2) } }],
  },
];

const standings = computeStandings(raiders as never, notes, now);
const byName = Object.fromEntries(standings.map((s) => [s.name, s]));

assert.equal(byName['Veteran'].ep, 1000, 'full attendance at 10 credits');
assert.equal(byName['Veteran'].gp, 100 + 200 + 200 + 10, 'pivot-nested dates honoured');
assert.equal(byName['Veteran'].pr, 1.96, 'PR = 1000 / 510');
assert.equal(byName['Capped'].ep, 1000, 'EP capped at 1000');
assert.equal(byName['Capped'].gp, 350, 'officer note price applied');
assert.equal(byName['Unpriced'].unpriced.length, 1, 'unknown slot surfaced');
assert.equal(byName['Unpriced'].unpriced[0].slot, 'inventory_type 99', 'slot name reported');
assert.equal(
  receiptReceivedAt({ item_id: 1, pivot: { received_at: '2026-12-10 00:00:00' } }) !== undefined,
  true,
  'receiptReceivedAt reads TMB pivot shape'
);
assert.equal(byName['Unpriced'].gp, 100, 'unpriced receipts do not charge');
assert.equal(byName['Unpriced'].ep, 150, 'half credit: 0.5 x 3 x 100');
assert.equal(byName['Offspec'].gp, 100, 'off-spec and free-note awards charge nothing');
assert.equal(byName['Offspec'].freeItems, 2, 'both free receipts counted');
assert.equal(byName['Offspec'].pricedItems, 0, 'no charged receipts');
assert.equal(byName['Offspec'].pr, 10, 'full EP over the GP floor');
assert.equal(byName['Veteran'].freeItems, 0, 'no free receipts for the veteran');

assert.deepEqual(
  standings.map((s) => s.name),
  ['Offspec', 'Capped', 'Veteran', 'Unpriced'],
  'sorted by PR descending'
);
for (let i = 1; i < standings.length; i++) {
  assert.ok(
    standings[i - 1].pr >= standings[i].pr,
    'PR order is non-increasing'
  );
}

// --- /clm importcsv override rows ---
const overrides = buildOverrideCsv(notes);
assert.deepEqual(
  overrides.rows.map((r) => [r.id, r.price]).sort((a, b) => a[0] - b[0]),
  [[22376, 250], [22726, 0]],
  'only explicit note prices are emitted'
);
assert.deepEqual(
  overrides.csv.split('\n'),
  ['22376,250,250,250,250,250', '22726,0,0,0,0,0'],
  'five tiers repeated, sorted by id, no header row'
);

// --- payload shape (CLM GenericImport) ---
const payload = buildImportPayload(standings, 'Main') as any;
const roster = payload.standings.roster[0];
assert.equal(roster.name, 'Main');
assert.equal(typeof roster.uid, 'number', 'roster uid is required by CLM');
assert.equal(roster.type, 1, 'EPGP');
assert.equal(roster.config.minGP, 100);
assert.equal(roster.config.dynamicValue, false);
assert.equal(roster.config.baseSpent, 100, 'new profiles start at the GP floor');
assert.equal(roster.config.roundDecimals, 2);
assert.equal(roster.standings.player.length, standings.length);
for (const player of roster.standings.player) {
  assert.equal(typeof player.name, 'string');
  assert.equal(typeof player.class, 'string');
  assert.equal(typeof player.points, 'number');
  assert.equal(typeof player.spent, 'number');
}

// --- item page price lookup ---
const invTypes = buildInventoryTypeMap([
  {
    name: 'X',
    received: [{ item_id: 19019, inventory_type: 17 }],
    wishlist: [{ item_id: 9, inventory_type: 9 }],
  },
] as never);
assert.equal(invTypes.get(19019), 17, 'received item slot indexed');
assert.equal(invTypes.get(9), 9, 'wishlist item slot indexed');

const okPrice = lookupItemPrice(19019, invTypes, notes, DEFAULT_PRICES)!;
assert.deepEqual(okPrice, { gp: 200, slot: 'two-hand', overridden: false });

const overridePrice = lookupItemPrice(22376, invTypes, notes, DEFAULT_PRICES)!;
assert.equal(overridePrice.gp, 250, 'officer note beats the slot table');
assert.equal(overridePrice.overridden, true);

const freePrice = lookupItemPrice(22726, invTypes, notes, DEFAULT_PRICES)!;
assert.equal(freePrice.gp, 0, 'free override');

// Slot unknown and no note -> no price at all, never "unknown slot".
assert.equal(lookupItemPrice(424242, invTypes, notes, DEFAULT_PRICES), null);

// --- per-receipt GP for the raider history ---
assert.deepEqual(
  receiptPrice({ item_id: 999, inventory_type: 17 }, notes),
  { gp: 200 },
  'slot price charged'
);
assert.deepEqual(
  receiptPrice({ item_id: 999, inventory_type: 17, pivot: { is_offspec: 1 } }, notes),
  { gp: 0, note: 'off-spec' },
  'off-spec is always free, even for a two-hand'
);
assert.deepEqual(
  receiptPrice({ item_id: 22726, inventory_type: 0 }, notes),
  { gp: 0, note: 'free' },
  'free officer note'
);
assert.deepEqual(
  receiptPrice({ item_id: 22376, inventory_type: 0 }, notes),
  { gp: 250 },
  'numeric officer note override'
);
assert.equal(
  receiptPrice({ item_id: 111, inventory_type: 99 }, notes),
  null,
  'unknown slot returns null rather than 0 GP'
);

console.log('epgp math self-check passed');
