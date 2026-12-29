import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EpgpDataService } from '../epgp/epgp-data.service';
import {
  ItemNote,
  PriceConfig,
  receiptPrice,
  receiptReceivedAt,
  slotName,
  WINDOW_DAYS,
} from '../epgp/epgp.math';
import {
  SortableTableComponent,
  TableColumn,
} from '../shared/sortable-table.component';

/** One parsed receipt with its date, price and raider, ready for aggregation. */
interface FlatReceipt {
  date: string;
  day: string;
  raider: string;
  className: string;
  itemId: number;
  itemName: string;
  inventoryType: number | undefined;
  slot: string;
  gp: number;
  free: boolean;
  offspec: boolean;
  inWindow: boolean;
}

/**
 * Guild statistics: aggregates only. Per-raider numbers live on /epgp and
 * /roster; this page answers "what has the guild received, how is it spread".
 */
@Component({
  selector: 'app-statistics-page',
  templateUrl: './statistics-page.component.html',
  styleUrls: ['./statistics-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [DecimalPipe, RouterLink, SortableTableComponent],
})
export class StatisticsPageComponent implements OnInit {
  loading = true;
  error = '';
  imported = '';

  // Totals
  totals = {
    raiders: 0,
    raidNights: 0,
    receiptsAll: 0,
    receiptsWindow: 0,
    uniqueItems: 0,
    gpAll: 0,
    gpWindow: 0,
    avgGpPerRaider: 0,
    offspecShare: 0,
  };

  // Blocks
  nightRows: any[] = [];
  nightColumns: TableColumn[] = [];
  itemRows: any[] = [];
  itemColumns: TableColumn[] = [];
  classRows: any[] = [];
  classColumns: TableColumn[] = [];
  slotRows: any[] = [];
  slotColumns: TableColumn[] = [];
  attendanceRows: any[] = [];
  attendanceColumns: TableColumn[] = [];

  constructor(private epgpData: EpgpDataService) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.imported = data.imported;
        this.build(data.raiders, data.notes, data.prices);
        this.loading = false;
      },
      error: (err) => {
        this.error = `Could not load TMB snapshot: ${err?.message || err}`;
        this.loading = false;
      },
    });
  }

  rowKey = (row: any) => row.key;

  private build(raiders: any[], notes: Map<number, ItemNote>, prices: PriceConfig): void {
    const cutoff = Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000;

    const list: FlatReceipt[] = [];
    for (const raider of raiders) {
      for (const r of raider.received || []) {
        const at = receiptReceivedAt(r);
        if (at === undefined) continue;
        const price = receiptPrice(r, notes, prices);
        const day = new Date(at).toISOString().slice(0, 10);
        list.push({
          date: new Date(at).toISOString(),
          day,
          raider: raider.name,
          className: raider.class,
          itemId: r.item_id,
          itemName: r.name || notes.get(r.item_id)?.name || `Item ${r.item_id}`,
          inventoryType: r.inventory_type,
          slot: slotName(r.inventory_type),
          gp: price ? price.gp : 0,
          free: !price || price.gp === 0,
          offspec: r.pivot?.is_offspec === 1,
          inWindow: at >= cutoff,
        });
      }
    }

    this.buildTotals(raiders, list);
    this.buildNights(list);
    this.buildItems(list);
    this.buildClasses(raiders, list);
    this.buildSlots(list);
    this.buildAttendance(raiders);
  }

  private buildTotals(raiders: any[], list: FlatReceipt[]): void {
    const inWindow = list.filter((r) => r.inWindow);
    const gpAll = list.reduce((n, r) => n + r.gp, 0);
    this.totals = {
      raiders: raiders.length,
      raidNights: new Set(list.map((r) => r.day)).size,
      receiptsAll: list.length,
      receiptsWindow: inWindow.length,
      uniqueItems: new Set(list.map((r) => r.itemId)).size,
      gpAll,
      gpWindow: inWindow.reduce((n, r) => n + r.gp, 0),
      avgGpPerRaider: raiders.length ? Math.round(gpAll / raiders.length) : 0,
      offspecShare: list.length
        ? Math.round((list.filter((r) => r.offspec).length / list.length) * 100)
        : 0,
    };
  }

  private buildNights(list: FlatReceipt[]): void {
    const byDay = new Map<string, FlatReceipt[]>();
    for (const r of list) byDay.set(r.day, [...(byDay.get(r.day) || []), r]);

    this.nightRows = [...byDay.entries()].map(([day, rows]) => ({
      key: day,
      day,
      receipts: rows.length,
      raiders: new Set(rows.map((r) => r.raider)).size,
      gp: rows.reduce((n, r) => n + r.gp, 0),
    }));

    this.nightColumns = [
      { key: 'day', label: 'Raid night', value: (r) => r.day },
      { key: 'receipts', label: 'Receipts', align: 'right', value: (r) => r.receipts },
      { key: 'raiders', label: 'Raiders with loot', align: 'right', value: (r) => r.raiders },
      { key: 'gp', label: 'GP charged', align: 'right', value: (r) => r.gp },
    ];
  }

  private buildItems(list: FlatReceipt[]): void {
    const byItem = new Map<number, FlatReceipt[]>();
    for (const r of list) byItem.set(r.itemId, [...(byItem.get(r.itemId) || []), r]);

    this.itemRows = [...byItem.values()]
      .map((rows) => ({
        key: String(rows[0].itemId),
        itemId: rows[0].itemId,
        name: rows[0].itemName,
        times: rows.length,
        raiders: new Set(rows.map((r) => r.raider)).size,
        gpEach: rows[0].gp,
        gpTotal: rows.reduce((n, r) => n + r.gp, 0),
      }))
      .sort((a, b) => b.times - a.times || b.gpTotal - a.gpTotal)
      .slice(0, 15);

    this.itemColumns = [
      {
        key: 'name',
        label: 'Item',
        value: (r) => r.name,
        link: (r) => ['/item', r.itemId],
      },
      { key: 'times', label: 'Times', align: 'right', value: (r) => r.times },
      { key: 'raiders', label: 'Raiders', align: 'right', value: (r) => r.raiders },
      { key: 'gpEach', label: 'GP each', align: 'right', value: (r) => r.gpEach },
      { key: 'gpTotal', label: 'Total GP', align: 'right', value: (r) => r.gpTotal },
    ];
  }

  private buildClasses(raiders: any[], list: FlatReceipt[]): void {
    const classOf = new Map<string, string>();
    const counts = new Map<string, number>();
    for (const raider of raiders) {
      classOf.set(raider.name, raider.class);
      counts.set(raider.class, (counts.get(raider.class) || 0) + 1);
    }

    this.classRows = [...counts.entries()]
      .map(([className, raiderCount]) => {
        const rows = list.filter((r) => r.className === className);
        const gp = rows.reduce((n, r) => n + r.gp, 0);
        return {
          key: className,
          className,
          raiders: raiderCount,
          receipts: rows.length,
          perRaider: raiderCount ? Math.round((rows.length / raiderCount) * 10) / 10 : 0,
          gp,
          gpPerRaider: raiderCount ? Math.round(gp / raiderCount) : 0,
        };
      })
      .sort((a, b) => b.receipts - a.receipts);

    this.classColumns = [
      { key: 'className', label: 'Class', value: (r) => r.className },
      { key: 'raiders', label: 'Raiders', align: 'right', value: (r) => r.raiders },
      { key: 'receipts', label: 'Receipts', align: 'right', value: (r) => r.receipts },
      { key: 'perRaider', label: 'Per raider', align: 'right', value: (r) => r.perRaider },
      { key: 'gp', label: 'GP charged', align: 'right', value: (r) => r.gp },
      {
        key: 'gpPerRaider',
        label: 'GP per raider',
        align: 'right',
        value: (r) => r.gpPerRaider,
      },
    ];
  }

  private buildSlots(list: FlatReceipt[]): void {
    const bySlot = new Map<string, FlatReceipt[]>();
    for (const r of list) bySlot.set(r.slot, [...(bySlot.get(r.slot) || []), r]);
    const total = list.length || 1;

    this.slotRows = [...bySlot.entries()]
      .map(([slot, rows]) => ({
        key: slot,
        slot,
        receipts: rows.length,
        share: Math.round((rows.length / total) * 100),
        gp: rows.reduce((n, r) => n + r.gp, 0),
      }))
      .sort((a, b) => b.receipts - a.receipts);

    this.slotColumns = [
      { key: 'slot', label: 'Slot', value: (r) => r.slot },
      { key: 'receipts', label: 'Receipts', align: 'right', value: (r) => r.receipts },
      {
        key: 'share',
        label: 'Share',
        align: 'right',
        value: (r) => r.share,
        display: (r) => `${r.share}%`,
      },
      { key: 'gp', label: 'GP charged', align: 'right', value: (r) => r.gp },
    ];
  }

  private buildAttendance(raiders: any[]): void {
    const buckets = [
      { key: '100', label: '100%', test: (a: number) => a >= 1 },
      { key: '80', label: '80–99%', test: (a: number) => a >= 0.8 && a < 1 },
      { key: '60', label: '60–79%', test: (a: number) => a >= 0.6 && a < 0.8 },
      { key: 'low', label: 'Below 60%', test: (a: number) => a < 0.6 },
    ];
    const total = raiders.length || 1;

    this.attendanceRows = buckets.map((b) => {
      const count = raiders.filter((r) => b.test(r.attendance_percentage || 0)).length;
      return {
        key: b.key,
        bucket: b.label,
        raiders: count,
        share: Math.round((count / total) * 100),
      };
    });

    this.attendanceColumns = [
      { key: 'bucket', label: 'Attendance', value: (r) => r.bucket },
      { key: 'raiders', label: 'Raiders', align: 'right', value: (r) => r.raiders },
      {
        key: 'share',
        label: 'Share',
        align: 'right',
        value: (r) => r.share,
        display: (r) => `${r.share}%`,
      },
    ];
  }
}
