import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EpgpDataService } from '../epgp/epgp-data.service';
import {
  buildStatistics,
  AttendanceRow,
  ClassRow,
  ItemRow,
  RaidNightRow,
  SlotRow,
  StatisticsData,
} from '../epgp/statistics';
import {
  SortableTableComponent,
  TableColumn,
} from '../shared/sortable-table.component';

/**
 * Guild statistics: aggregates only. Per-raider numbers live on /epgp and
 * /roster; this page answers "what has the guild received, how is it spread".
 */
@Component({
  selector: 'app-statistics-page',
  templateUrl: './statistics-page.component.html',
  styleUrls: ['./statistics-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [RouterLink, SortableTableComponent],
})
export class StatisticsPageComponent implements OnInit {
  loading = true;
  error = '';
  imported = '';
  data: StatisticsData | null = null;

  readonly nightColumns: TableColumn<RaidNightRow>[] = [
    { key: 'day', label: 'Raid night', value: (r) => r.day },
    { key: 'receipts', label: 'Receipts', align: 'right', value: (r) => r.receipts },
    { key: 'raiders', label: 'Raiders with loot', align: 'right', value: (r) => r.raiders },
    { key: 'gp', label: 'GP charged', align: 'right', value: (r) => r.gp },
  ];

  readonly itemColumns: TableColumn<ItemRow>[] = [
    {
      key: 'name',
      label: 'Item',
      value: (r) => r.name,
      link: (r) => ['/item', r.itemId],
    },
    { key: 'times', label: 'Times', align: 'right', value: (r) => r.times },
    { key: 'raiders', label: 'Raiders', align: 'right', value: (r) => r.raiders },
    {
      key: 'gpEach',
      label: 'GP each',
      align: 'right',
      value: (r) => r.gpEach ?? -1,
      display: (r) =>
        r.gpEach === null ? 'unpriced' : r.gpEach === 0 ? 'free' : String(r.gpEach),
    },
    { key: 'gpTotal', label: 'Total GP', align: 'right', value: (r) => r.gpTotal },
  ];

  readonly classColumns: TableColumn<ClassRow>[] = [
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

  readonly slotColumns: TableColumn<SlotRow>[] = [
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

  readonly attendanceColumns: TableColumn<AttendanceRow>[] = [
    {
      key: 'bucket',
      label: 'Attendance',
      // Sort by band order (highest first), not alphabetically.
      value: (r) => r.order,
      display: (r) => r.bucket,
    },
    { key: 'raiders', label: 'Raiders', align: 'right', value: (r) => r.raiders },
    {
      key: 'share',
      label: 'Share',
      align: 'right',
      value: (r) => r.share,
      display: (r) => `${r.share}%`,
    },
  ];

  constructor(private epgpData: EpgpDataService) {}

  rowKey = (row: { key: string }) => row.key;

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.imported = data.imported;
        this.data = buildStatistics(data.raiders, data.notes, data.prices);
        this.loading = false;
      },
      error: (err) => {
        this.error = `Could not load TMB snapshot: ${err?.message || err}`;
        this.loading = false;
      },
    });
  }
}
