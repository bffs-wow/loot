/**
 * EPGP math for WoW Forever, per ADR 0003.
 *
 * EP = 100 x attendance credits (TMB aggregates over its own attendance window)
 * GP = 100 + sum of item prices for receipts inside the 35-day window
 * PR = EP / GP
 *
 * Pure functions only: no Angular, no HTTP. Runnable check: scripts/epgp-selfcheck.ts
 */

export const WINDOW_DAYS = 35;
export const EP_PER_CREDIT = 100;
export const EP_CAP = 1000;
export const GP_FLOOR = 100;

export interface PriceConfig {
  slotPrices: Record<number, number>;
  tokenPrice: number;
}

/**
 * English slot names for WoW `inventory_type` ids, so the price table reads
 * unambiguously (which number is "belt"? which is "chest"?).
 *
 * Official guild price list (agreed 2026-11). GP in brackets:
 *
 *   0  = tier token / quest starter / non-equippable   [75]
 *   1  = head (hat)                                   [50]
 *   2  = neck                                         [60]
 *   3  = shoulder                                     [40]
 *   4  = shirt                                         [0]  not raid loot
 *   5  = chest                                        [50]
 *   6  = waist (belt)                                 [40]
 *   7  = legs (pants)                                 [50]
 *   8  = feet (boots)                                 [40]
 *   9  = wrist (bracers)                              [10]  discounted: weak slot
 *   10 = hands (gloves)                               [40]
 *   11 = finger (ring)                                [75]
 *   12 = trinket                                     [100]
 *   13 = one-hand                                    [130]
 *   14 = shield                                       [70]  off-hand tier
 *   15 = ranged (bow, gun, crossbow)                 [130]
 *   16 = back (cloak)                                 [30]
 *   17 = two-hand                                    [200]  (MH 130 + OH 70)
 *   18 = bag                                           [0]
 *   19 = tabard                                        [0]
 *   20 = robe (chest variant, cloth)                  [50]
 *   21 = main-hand                                   [130]
 *   22 = off-hand weapon                              [70]
 *   23 = held in off-hand (frill)                     [70]
 *   24 = ammo                                          [0]
 *   25 = thrown (stat stick)                          [65]
 *   26 = wand (stat stick)                            [65]
 *   27 = quiver                                        [0]
 *   28 = relic (libram, idol, totem, sigil)           [20]
 *
 * Ids absent from this table and from assets/epgp-prices.json (e.g. 99) are
 * surfaced as unpriced receipts rather than silently free.
 */
export const SLOT_NAMES: Record<number, string> = {
  0: 'token / quest item',
  1: 'head',
  2: 'neck',
  3: 'shoulder',
  4: 'shirt',
  5: 'chest',
  6: 'waist (belt)',
  7: 'legs',
  8: 'feet (boots)',
  9: 'wrist (bracers)',
  10: 'hands (gloves)',
  11: 'finger (ring)',
  12: 'trinket',
  13: 'one-hand',
  14: 'shield',
  15: 'ranged',
  16: 'back (cloak)',
  17: 'two-hand',
  18: 'bag',
  19: 'tabard',
  20: 'robe (chest)',
  21: 'main-hand',
  22: 'off-hand',
  23: 'held in off-hand',
  24: 'ammo',
  25: 'thrown',
  26: 'wand (ranged right)',
  27: 'quiver',
  28: 'relic (libram)',
};

export function slotName(inventoryType: number | undefined): string {
  if (inventoryType === undefined) return 'unknown slot';
  return SLOT_NAMES[inventoryType] || `inventory_type ${inventoryType}`;
}

/**
 * Fallback price table, used when assets/epgp-prices.json is missing.
 * The live table lives in that asset so officers can change it without a build.
 *
 * Prices follow the published list: chase/two-hand 200, trinket/one-hand/
 * ranged 100, ring/token 75, neck/chest 50, head/legs/shoulder 40,
 * hands/feet 30, waist/back/relic 20, wrist 10.
 */
export const DEFAULT_PRICES: PriceConfig = {
  tokenPrice: 75,
  slotPrices: {
    1: 50, // head (hat)
    2: 60, // neck
    3: 40, // shoulder
    4: 0, // shirt
    5: 50, // chest
    6: 40, // waist
    7: 50, // legs (pants)
    8: 40, // feet
    9: 10, // wrist (bracers) - discounted on purpose: weak slot
    10: 40, // hands
    11: 75, // finger (ring)
    12: 100, // trinket
    13: 130, // one-hand
    14: 70, // shield (off-hand tier)
    15: 130, // ranged (bow/gun/crossbow)
    16: 30, // back (cloak)
    17: 200, // two-hand (MH 130 + OH 70 = 200)
    18: 0, // bag
    19: 0, // tabard
    20: 50, // robe (chest)
    21: 130, // main-hand
    22: 70, // off-hand weapon
    23: 70, // held in off-hand
    24: 0, // ammo
    25: 65, // thrown (stat stick)
    26: 65, // wand (stat stick)
    27: 0, // quiver
    28: 20, // relic (libram)
  },
};

/** Normalizes assets/epgp-prices.json into a usable table; falls back to defaults. */
export function parsePriceConfig(raw: unknown): PriceConfig {
  const source = (raw as { slotPrices?: Record<string, unknown> })?.slotPrices;
  if (!source || typeof source !== 'object') return DEFAULT_PRICES;

  const slotPrices: Record<number, number> = {};
  for (const [key, value] of Object.entries(source)) {
    const slot = Number(key);
    const price = Number(value);
    if (Number.isFinite(slot) && Number.isFinite(price)) slotPrices[slot] = price;
  }
  if (!Object.keys(slotPrices).length) return DEFAULT_PRICES;

  const tokenPrice = Number(
    (raw as { tokenPrice?: unknown })?.tokenPrice ?? DEFAULT_PRICES.tokenPrice
  );
  return {
    slotPrices,
    tokenPrice: Number.isFinite(tokenPrice)
      ? tokenPrice
      : DEFAULT_PRICES.tokenPrice,
  };
}

export interface ItemNote {
  id: number;
  name: string;
  officerNote: string;
}

export interface Receipt {
  item_id: number;
  /** Item name carried by the TMB receipt. */
  name?: string;
  inventory_type?: number;
  /** Flat form, used by fixtures; TMB actually nests these under `pivot`. */
  received_at?: string | Date;
  pivot?: {
    /** TMB stores the award date here (e.g. "2026-12-10 00:00:00"). */
    received_at?: string | Date;
    /** `is_offspec = 1` means an off-spec award. */
    is_offspec?: number;
  };
}

/** TMB nests the award date under `pivot`; accept the flat form too. */
export function receiptReceivedAt(receipt: Receipt): number | undefined {
  return parseReceivedAt(receipt.pivot?.received_at ?? receipt.received_at);
}

export interface RaiderInput {
  name: string;
  class: string;
  spec?: string;
  attendance_percentage: number;
  raid_count: number;
  benched_count?: number;
  received?: Receipt[];
}

export interface RaiderStanding {
  name: string;
  className: string;
  spec: string;
  /** attendance_percentage as reported by TMB (0..1). */
  attendance: number;
  /** Raid nights attended. */
  raidNights: number;
  /** Raid nights on standby. */
  standbyNights: number;
  /** All-time receipts, regardless of the 35-day window. */
  receivedAllTime: number;
  /** All-time off-spec receipts. */
  offspecCount: number;
  credits: number;
  ep: number;
  gp: number;
  pr: number;
  /** Receipts that charged GP. */
  pricedItems: number;
  /** Receipts inside the window awarded free (off-spec, or a `free` note override). */
  freeItems: number;
  /** Receipts inside the window whose slot has no price; charged 0 and surfaced. */
  unpriced: UnpricedReceipt[];
}

export interface UnpricedReceipt {
  itemId: number;
  inventoryType?: number;
  slot: string;
}

/** Minimal CSV reader: quoted fields may contain commas. */
export function parseItemNotesCsv(csv: string): Map<number, ItemNote> {
  const notes = new Map<number, ItemNote>();
  const lines = csv.replace(/\r/g, '').split('\n');
  let header = true;
  for (const line of lines) {
    if (!line.trim()) continue;
    if (header) {
      header = false;
      if (line.startsWith('name,')) continue;
    }
    const cols = splitCsvLine(line);
    const id = Number(cols[1]);
    if (!Number.isFinite(id)) continue;
    notes.set(id, { id, name: cols[0] || '', officerNote: (cols[6] || '').trim() });
  }
  return notes;
}

export function splitCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      cols.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current);
  return cols.map((c) => c.trim());
}

/**
 * Price for a receipt. Overrides win over the slot table.
 * Returns undefined when the slot is unknown, so callers can surface it
 * instead of silently charging nothing.
 */
export function priceFor(
  inventoryType: number | undefined,
  note: ItemNote | undefined,
  prices: PriceConfig = DEFAULT_PRICES
): number | undefined {
  const override = note?.officerNote?.trim().toLowerCase();
  if (override) {
    if (override === 'free' || override === 'nocost') return 0;
    const numeric = Number(override);
    if (Number.isFinite(numeric)) return numeric;
  }
  if (inventoryType === 0) return prices.tokenPrice;
  if (inventoryType === undefined) return undefined;
  return prices.slotPrices[inventoryType];
}

function parseReceivedAt(value: string | Date | undefined): number | undefined {
  if (!value) return undefined;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : undefined;
  }
  const ms = Date.parse(String(value).replace(' ', 'T'));
  return Number.isFinite(ms) ? ms : undefined;
}

export function creditsFor(raider: RaiderInput): number {
  const credits = (raider.attendance_percentage || 0) * (raider.raid_count || 0);
  return Math.round(credits * 100) / 100;
}

export function computeRaider(
  raider: RaiderInput,
  notes: Map<number, ItemNote>,
  now: number,
  prices: PriceConfig = DEFAULT_PRICES
): RaiderStanding {
  const credits = creditsFor(raider);
  const ep = Math.min(EP_CAP, Math.round(EP_PER_CREDIT * credits));

  const cutoff = now - WINDOW_DAYS * 24 * 60 * 60 * 1000;
  let spent = 0;
  let pricedItems = 0;
  let freeItems = 0;
  const unpriced: UnpricedReceipt[] = [];

  for (const receipt of raider.received || []) {
    const at = receiptReceivedAt(receipt);
    if (at === undefined || at < cutoff) continue;

    // Off-spec awards are free: no GP charge, whatever the slot price says.
    if (receipt.pivot?.is_offspec === 1) {
      freeItems++;
      continue;
    }

    const price = priceFor(receipt.inventory_type, notes.get(receipt.item_id), prices);
    if (price === undefined) {
      unpriced.push({
        itemId: receipt.item_id,
        inventoryType: receipt.inventory_type,
        slot: slotName(receipt.inventory_type),
      });
      continue;
    }
    if (price === 0) {
      freeItems++;
      continue;
    }
    spent += price;
    pricedItems++;
  }

  const gp = GP_FLOOR + Math.round(spent);
  const pr = gp > 0 ? Math.round((ep / gp) * 100) / 100 : 0;

  const allReceipts = raider.received || [];

  return {
    name: raider.name,
    className: raider.class,
    spec: raider.spec || '',
    attendance: raider.attendance_percentage || 0,
    raidNights: raider.raid_count || 0,
    standbyNights: raider.benched_count || 0,
    receivedAllTime: allReceipts.length,
    offspecCount: allReceipts.filter((r) => r.pivot?.is_offspec === 1).length,
    credits,
    ep,
    gp,
    pr,
    pricedItems,
    freeItems,
    unpriced,
  };
}

export function computeStandings(
  raiders: RaiderInput[],
  notes: Map<number, ItemNote>,
  now: number,
  prices: PriceConfig = DEFAULT_PRICES
): RaiderStanding[] {
  return raiders
    .map((r) => computeRaider(r, notes, now, prices))
    .sort((a, b) => b.pr - a.pr || a.name.localeCompare(b.name));
}

/**
 * Item value overrides for `/clm importcsv`.
 *
 * Only items whose officer note sets an explicit price (or `free`) are emitted.
 * CLM requires all five slot tiers, so the same price is repeated across them;
 * that way a mis-mapped award case cannot charge a different amount.
 * No header row: CLM's parser treats one as an unknown item.
 */
export function buildOverrideCsv(notes: Map<number, ItemNote>): {
  csv: string;
  rows: { id: number; name: string; price: number }[];
} {
  const rows: { id: number; name: string; price: number }[] = [];
  for (const note of notes.values()) {
    const override = note.officerNote.trim().toLowerCase();
    if (!override) continue;

    let price: number | undefined;
    if (override === 'free' || override === 'nocost') {
      price = 0;
    } else {
      const numeric = Number(override);
      if (Number.isFinite(numeric)) price = numeric;
    }
    if (price === undefined) continue;
    rows.push({ id: note.id, name: note.name, price });
  }

  rows.sort((a, b) => a.id - b.id);
  const csv = rows
    .map((r) => `${r.id},${r.price},${r.price},${r.price},${r.price},${r.price}`)
    .join('\n');
  return { csv, rows };
}

/**
 * Standings payload for `/clm import`. Also carries roster configuration,
 * which the importer applies (CLM.POINT_TYPE.EPGP = 1).
 */
export function buildImportPayload(
  standings: RaiderStanding[],
  rosterName = 'Main',
  rosterUid = 1
): unknown {
  return {
    standings: {
      roster: [
        {
          // CLM keys its import map by roster uid; omitting it throws inside
          // the importer's timer callback and the Import button never enables.
          uid: rosterUid,
          name: rosterName,
          type: 1,
          config: {
            minGP: GP_FLOOR,
            hardCap: EP_CAP,
            weeklyCap: EP_PER_CREDIT * 2,
            dynamicValue: false,
            roundDecimals: 2,
            roundPR: 2,
            basePoints: 0,
            baseSpent: GP_FLOOR,
          },
          fieldNames: {},
          standings: {
            player: standings.map((s) => ({
              name: s.name,
              class: s.className,
              points: s.ep,
              spent: s.gp,
            })),
          },
        },
      ],
    },
  };
}

export interface ItemPriceInfo {
  gp: number;
  /** Human slot name, or 'officer note' when the item's slot is unknown. */
  slot: string;
  overridden: boolean;
}

/**
 * TMB exports raiders, with items nested under `received` and `wishlist`.
 * Build item id -> inventory_type from both so an item page can price itself.
 */
export function buildInventoryTypeMap(raiders: any[]): Map<number, number> {
  const map = new Map<number, number>();
  for (const raider of raiders || []) {
    for (const list of [raider.received, raider.wishlist]) {
      for (const item of list || []) {
        const id = Number(item?.item_id);
        const type = item?.inventory_type;
        if (Number.isFinite(id) && type !== undefined && type !== null) {
          map.set(id, Number(type));
        }
      }
    }
  }
  return map;
}

/**
 * Price shown on an item page: officer note override wins, then the slot
 * table. Returns null when the slot is unknown, so the page shows nothing
 * rather than a misleading "unknown slot".
 */
export function lookupItemPrice(
  itemId: number,
  inventoryTypes: Map<number, number>,
  notes: Map<number, ItemNote>,
  prices: PriceConfig = DEFAULT_PRICES
): ItemPriceInfo | null {
  const inventoryType = inventoryTypes.get(itemId);
  const slot = inventoryType === undefined ? 'officer note' : slotName(inventoryType);
  const override = notes.get(itemId)?.officerNote?.trim().toLowerCase();

  if (override === 'free' || override === 'nocost') {
    return { gp: 0, slot, overridden: true };
  }
  if (override) {
    const numeric = Number(override);
    if (Number.isFinite(numeric)) return { gp: numeric, slot, overridden: true };
  }

  if (inventoryType === undefined) return null;
  const price = priceFor(inventoryType, undefined, prices);
  if (price === undefined) return null;
  return { gp: price, slot, overridden: false };
}

export interface ReceiptPrice {
  gp: number;
  /** Human reason when the receipt is not charged at its slot price. */
  note?: 'off-spec' | 'free';
}

/**
 * Calendar day (YYYY-MM-DD) of a receipt as TMB recorded it. Reads the date
 * straight from the raw string when present so a browser in a negative UTC
 * offset cannot shift a late-evening award into the previous day.
 */
export function receiptDay(receipt: Receipt): string | undefined {
  const raw = receipt?.pivot?.received_at ?? receipt?.received_at;
  if (typeof raw === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim());
    if (match) return match[1];
  }
  const at = receiptReceivedAt(receipt);
  if (at === undefined) return undefined;
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * GP charged for one receipt: off-spec is always free, then an officer note
 * override, then the slot price. Returns null when the slot is unknown and no
 * override exists, so the UI can omit the price instead of showing 0.
 */
export function receiptPrice(
  receipt: {
    item_id: number;
    inventory_type?: number;
    pivot?: { is_offspec?: number };
  },
  notes: Map<number, ItemNote>,
  prices: PriceConfig = DEFAULT_PRICES
): ReceiptPrice | null {
  if (receipt.pivot?.is_offspec === 1) return { gp: 0, note: 'off-spec' };

  const override = notes.get(receipt.item_id)?.officerNote?.trim().toLowerCase();
  if (override === 'free' || override === 'nocost') return { gp: 0, note: 'free' };
  if (override) {
    const numeric = Number(override);
    if (Number.isFinite(numeric)) return { gp: numeric };
  }

  const price = priceFor(receipt.inventory_type, undefined, prices);
  if (price === undefined) return null;
  if (price === 0) return { gp: 0, note: 'free' };
  return { gp: price };
}
