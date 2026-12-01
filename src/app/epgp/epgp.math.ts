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

/** Fixed slot prices. Keyed by WoW inventory_type. */
export const SLOT_PRICE: Record<number, number> = {
  1: 40, // head
  2: 50, // neck
  3: 40, // shoulder
  5: 50, // chest
  6: 20, // waist
  7: 40, // legs
  8: 30, // feet
  9: 10, // wrist
  10: 30, // hands
  11: 75, // finger
  12: 100, // trinket
  13: 100, // one-hand
  14: 100, // shield
  15: 100, // ranged
  16: 20, // back / cloak
  17: 200, // two-hand
  20: 50, // robe
  21: 100, // main-hand
  22: 100, // off-hand
  23: 100, // holdable
  26: 20, // relic / libram
};

/** inventory_type 0 = tier tokens, quest starters, non-equippable loot. */
export const TOKEN_PRICE = 75;

export interface ItemNote {
  id: number;
  officerNote: string;
}

export interface Receipt {
  item_id: number;
  inventory_type?: number;
  received_at?: string;
}

export interface RaiderInput {
  name: string;
  class: string;
  attendance_percentage: number;
  raid_count: number;
  received?: Receipt[];
}

export interface RaiderStanding {
  name: string;
  className: string;
  credits: number;
  ep: number;
  gp: number;
  pr: number;
  pricedItems: number;
  unpricedItemIds: number[];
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
    notes.set(id, { id, officerNote: (cols[6] || '').trim() });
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
  note: ItemNote | undefined
): number | undefined {
  const override = note?.officerNote?.trim().toLowerCase();
  if (override) {
    if (override === 'free' || override === 'nocost') return 0;
    const numeric = Number(override);
    if (Number.isFinite(numeric)) return numeric;
  }
  if (inventoryType === 0) return TOKEN_PRICE;
  if (inventoryType === undefined) return undefined;
  return SLOT_PRICE[inventoryType];
}

function parseReceivedAt(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const ms = Date.parse(value.replace(' ', 'T'));
  return Number.isFinite(ms) ? ms : undefined;
}

export function creditsFor(raider: RaiderInput): number {
  const credits = (raider.attendance_percentage || 0) * (raider.raid_count || 0);
  return Math.round(credits * 100) / 100;
}

export function computeRaider(
  raider: RaiderInput,
  notes: Map<number, ItemNote>,
  now: number
): RaiderStanding {
  const credits = creditsFor(raider);
  const ep = Math.min(EP_CAP, Math.round(EP_PER_CREDIT * credits));

  const cutoff = now - WINDOW_DAYS * 24 * 60 * 60 * 1000;
  let spent = 0;
  let pricedItems = 0;
  const unpricedItemIds: number[] = [];

  for (const receipt of raider.received || []) {
    const at = parseReceivedAt(receipt.received_at);
    if (at === undefined || at < cutoff) continue;
    const price = priceFor(receipt.inventory_type, notes.get(receipt.item_id));
    if (price === undefined) {
      unpricedItemIds.push(receipt.item_id);
      continue;
    }
    spent += price;
    pricedItems++;
  }

  const gp = GP_FLOOR + Math.round(spent);
  const pr = gp > 0 ? Math.round((ep / gp) * 100) / 100 : 0;

  return {
    name: raider.name,
    className: raider.class,
    credits,
    ep,
    gp,
    pr,
    pricedItems,
    unpricedItemIds,
  };
}

export function computeStandings(
  raiders: RaiderInput[],
  notes: Map<number, ItemNote>,
  now: number
): RaiderStanding[] {
  return raiders
    .map((r) => computeRaider(r, notes, now))
    .sort((a, b) => b.pr - a.pr || a.name.localeCompare(b.name));
}

/**
 * Standings payload for `/clm import`. Also carries roster configuration,
 * which the importer applies (CLM.POINT_TYPE.EPGP = 1).
 */
export function buildImportPayload(
  standings: RaiderStanding[],
  rosterName = 'Main'
): unknown {
  return {
    standings: {
      roster: [
        {
          name: rosterName,
          type: 1,
          config: {
            minGP: GP_FLOOR,
            hardCap: EP_CAP,
            weeklyCap: EP_PER_CREDIT * 2,
            dynamicValue: false,
            roundPR: 2,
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
