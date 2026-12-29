import {
  priceFor,
  receiptDay,
  receiptPrice,
  receiptReceivedAt,
  slotName,
  WINDOW_DAYS,
} from './epgp.math';
import type { ItemNote, PriceConfig, RaiderInput } from './epgp.math';

export interface StatisticsTotals {
  raiders: number;
  raidNights: number;
  receiptsAll: number;
  receiptsWindow: number;
  uniqueItems: number;
  gpAll: number;
  gpWindow: number;
  avgGpPerRaider: number;
  offspecShare: number;
}

export interface RaidNightRow {
  key: string;
  day: string;
  receipts: number;
  raiders: number;
  gp: number;
}

export interface ItemRow {
  key: string;
  itemId: number;
  name: string;
  times: number;
  raiders: number;
  /** Catalog price for the item; null when the slot has no known price. */
  gpEach: number | null;
  gpTotal: number;
}

export interface ClassRow {
  key: string;
  className: string;
  raiders: number;
  receipts: number;
  perRaider: number;
  gp: number;
  gpPerRaider: number;
}

export interface SlotRow {
  key: string;
  slot: string;
  receipts: number;
  share: number;
  gp: number;
}

export interface AttendanceRow {
  key: string;
  order: number;
  bucket: string;
  raiders: number;
  share: number;
}

export interface StatisticsData {
  totals: StatisticsTotals;
  nights: RaidNightRow[];
  items: ItemRow[];
  classes: ClassRow[];
  slots: SlotRow[];
  attendance: AttendanceRow[];
}

interface FlatReceipt {
  day: string;
  raider: string;
  className: string;
  itemId: number;
  itemName: string;
  inventoryType?: number;
  slot: string;
  gp: number;
  offspec: boolean;
  inWindow: boolean;
}

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/**
 * Aggregate statistics over the published TMB data. Pure: all rows are
 * derived here so the statistics page only owns presentation.
 */
export function buildStatistics(
  raiders: RaiderInput[],
  notes: Map<number, ItemNote>,
  prices: PriceConfig,
  now: number = Date.now()
): StatisticsData {
  const cutoff = now - WINDOW_DAYS * 24 * 60 * 60 * 1000;

  const receipts: FlatReceipt[] = [];
  for (const raider of raiders) {
    for (const receipt of raider.received || []) {
      const day = receiptDay(receipt);
      const at = receiptReceivedAt(receipt);
      if (!day || at === undefined) continue;
      const price = receiptPrice(receipt, notes, prices);
      receipts.push({
        day,
        raider: raider.name,
        className: raider.class,
        itemId: receipt.item_id,
        itemName:
          receipt.name || notes.get(receipt.item_id)?.name || `Item ${receipt.item_id}`,
        inventoryType: receipt.inventory_type,
        slot: slotName(receipt.inventory_type),
        gp: price ? price.gp : 0,
        offspec: receipt.pivot?.is_offspec === 1,
        inWindow: at >= cutoff,
      });
    }
  }

  return {
    totals: totalsOf(raiders, receipts),
    nights: nightsOf(receipts),
    items: itemsOf(receipts, notes, prices),
    classes: classesOf(raiders, receipts),
    slots: slotsOf(receipts),
    attendance: attendanceOf(raiders),
  };
}

function totalsOf(raiders: RaiderInput[], receipts: FlatReceipt[]): StatisticsTotals {
  const inWindow = receipts.filter((r) => r.inWindow);
  const gpAll = receipts.reduce((n, r) => n + r.gp, 0);
  return {
    raiders: raiders.length,
    raidNights: new Set(receipts.map((r) => r.day)).size,
    receiptsAll: receipts.length,
    receiptsWindow: inWindow.length,
    uniqueItems: new Set(receipts.map((r) => r.itemId)).size,
    gpAll,
    gpWindow: inWindow.reduce((n, r) => n + r.gp, 0),
    avgGpPerRaider: raiders.length ? Math.round(gpAll / raiders.length) : 0,
    offspecShare: receipts.length
      ? Math.round((receipts.filter((r) => r.offspec).length / receipts.length) * 100)
      : 0,
  };
}

function nightsOf(receipts: FlatReceipt[]): RaidNightRow[] {
  return [...groupBy(receipts, (r) => r.day).entries()].map(([day, rows]) => ({
    key: day,
    day,
    receipts: rows.length,
    raiders: new Set(rows.map((r) => r.raider)).size,
    gp: rows.reduce((n, r) => n + r.gp, 0),
  }));
}

function itemsOf(
  receipts: FlatReceipt[],
  notes: Map<number, ItemNote>,
  prices: PriceConfig
): ItemRow[] {
  return [...groupBy(receipts, (r) => String(r.itemId)).values()]
    .map((rows) => {
      const first = rows[0];
      // Nominal price from the item's slot/officer note, never a receipt
      // charge: an off-spec receipt is free and would show "GP each: 0".
      // null when the slot is unpriced, so the table can say so instead of
      // calling it free.
      const gpEach = priceFor(first.inventoryType, notes.get(first.itemId), prices) ?? null;
      return {
        key: String(first.itemId),
        itemId: first.itemId,
        name: first.itemName,
        times: rows.length,
        raiders: new Set(rows.map((r) => r.raider)).size,
        gpEach,
        gpTotal: rows.reduce((n, r) => n + r.gp, 0),
      };
    })
    .sort((a, b) => b.times - a.times || b.gpTotal - a.gpTotal)
    .slice(0, 15);
}

function classesOf(raiders: RaiderInput[], receipts: FlatReceipt[]): ClassRow[] {
  const raidersByClass = groupBy(raiders, (r) => r.class);
  return [...raidersByClass.entries()]
    .map(([className, classRaiders]) => {
      const rows = receipts.filter((r) => r.className === className);
      const gp = rows.reduce((n, r) => n + r.gp, 0);
      return {
        key: className,
        className,
        raiders: classRaiders.length,
        receipts: rows.length,
        perRaider: Math.round((rows.length / classRaiders.length) * 10) / 10,
        gp,
        gpPerRaider: Math.round(gp / classRaiders.length),
      };
    })
    .sort((a, b) => b.receipts - a.receipts);
}

function slotsOf(receipts: FlatReceipt[]): SlotRow[] {
  const total = receipts.length || 1;
  return [...groupBy(receipts, (r) => r.slot).entries()]
    .map(([slot, rows]) => ({
      key: slot,
      slot,
      receipts: rows.length,
      share: Math.round((rows.length / total) * 100),
      gp: rows.reduce((n, r) => n + r.gp, 0),
    }))
    .sort((a, b) => b.receipts - a.receipts);
}

function attendanceOf(raiders: RaiderInput[]): AttendanceRow[] {
  const total = raiders.length || 1;
  const buckets = [
    { key: '100', order: 4, label: '100%', test: (a: number) => a >= 1 },
    { key: '80', order: 3, label: '80–99%', test: (a: number) => a >= 0.8 && a < 1 },
    { key: '60', order: 2, label: '60–79%', test: (a: number) => a >= 0.6 && a < 0.8 },
    { key: 'low', order: 1, label: 'Below 60%', test: (a: number) => a < 0.6 },
  ];
  return buckets.map((bucket) => {
    const count = raiders.filter((r) => bucket.test(r.attendance_percentage || 0)).length;
    return {
      key: bucket.key,
      order: bucket.order,
      bucket: bucket.label,
      raiders: count,
      share: Math.round((count / total) * 100),
    };
  });
}
