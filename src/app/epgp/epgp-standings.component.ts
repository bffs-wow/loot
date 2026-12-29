import { ChangeDetectionStrategy, Component, Input, OnInit } from '@angular/core';
import { EpgpDataService } from './epgp-data.service';
import { RaiderStanding } from './epgp.math';
import { SortableTableComponent, TableChip, TableColumn } from '../shared/sortable-table.component';

/** Current classes in display order, used for the filter chips. */
const CLASS_ORDER = [
  'Warrior',
  'Paladin',
  'Hunter',
  'Rogue',
  'Priest',
  'Shaman',
  'Mage',
  'Warlock',
  'Druid',
];

/**
 * EPGP standings table.
 * - compact (home): rank, raider, class, PR, EP, GP
 * - full (/epgp): everything we know about each raider
 */
@Component({
  selector: 'app-epgp-standings',
  templateUrl: './epgp-standings.component.html',
  styleUrls: ['./epgp-standings.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [SortableTableComponent],
})
export class EpgpStandingsComponent implements OnInit {
  @Input() compact = false;

  rows: RaiderStanding[] = [];
  columns: TableColumn[] = [];
  chips: TableChip[] = [];
  imported = '';
  loaded = false;
  error = '';

  constructor(private epgpData: EpgpDataService) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.rows = data.standings;
        this.chips = this.buildChips(data.standings);
        this.columns = this.compact ? this.compactColumns() : this.fullColumns();
        this.imported = data.imported;
        this.loaded = true;
      },
      error: (err) => {
        this.error = `Could not load standings: ${err?.message || err}`;
        this.loaded = true;
      },
    });
  }

  rowKey = (row: RaiderStanding) => row.name;

  private buildChips(rows: RaiderStanding[]): TableChip[] {
    const present = new Set(rows.map((r) => r.className));
    const classes = [
      ...CLASS_ORDER.filter((c) => present.has(c)),
      ...[...present].filter((c) => !CLASS_ORDER.includes(c)).sort(),
    ];
    return classes.map((cls) => ({
      label: cls,
      test: (row: RaiderStanding) => row.className === cls,
    }));
  }

  private rankColumn(): TableColumn {
    return { key: 'rank', label: '#', value: () => 0 };
  }

  private compactColumns(): TableColumn[] {
    return [
      this.rankColumn(),
      {
        key: 'name',
        label: 'Raider',
        value: (r: RaiderStanding) => r.name,
        link: (r: RaiderStanding) => ['/raider', r.name],
      },
      { key: 'class', label: 'Class', value: (r: RaiderStanding) => r.className },
      {
        key: 'pr',
        label: 'PR',
        align: 'right',
        value: (r: RaiderStanding) => r.pr,
        display: (r: RaiderStanding) => r.pr.toFixed(2),
        tagClass: (r: RaiderStanding) => this.prClass(r.pr),
      },
      { key: 'ep', label: 'EP', align: 'right', value: (r: RaiderStanding) => r.ep },
      { key: 'gp', label: 'GP', align: 'right', value: (r: RaiderStanding) => r.gp },
    ];
  }

  private fullColumns(): TableColumn[] {
    return [
      this.rankColumn(),
      {
        key: 'name',
        label: 'Raider',
        value: (r: RaiderStanding) => r.name,
        link: (r: RaiderStanding) => ['/raider', r.name],
      },
      { key: 'class', label: 'Class', value: (r: RaiderStanding) => r.className },
      { key: 'spec', label: 'Spec', value: (r: RaiderStanding) => r.spec },
      { key: 'ep', label: 'EP', align: 'right', value: (r: RaiderStanding) => r.ep },
      {
        key: 'credits',
        label: 'Credits',
        align: 'right',
        value: (r: RaiderStanding) => r.credits,
      },
      { key: 'gp', label: 'GP', align: 'right', value: (r: RaiderStanding) => r.gp },
      {
        key: 'pr',
        label: 'PR',
        align: 'right',
        value: (r: RaiderStanding) => r.pr,
        display: (r: RaiderStanding) => r.pr.toFixed(2),
        tagClass: (r: RaiderStanding) => this.prClass(r.pr),
      },
      {
        key: 'lootWindow',
        label: 'Loot (35d)',
        align: 'right',
        value: (r: RaiderStanding) => r.pricedItems + r.freeItems,
      },
      {
        key: 'lootAll',
        label: 'Loot (all)',
        align: 'right',
        value: (r: RaiderStanding) => r.receivedAllTime,
      },
      {
        key: 'offspec',
        label: 'Off-spec',
        align: 'right',
        value: (r: RaiderStanding) => r.offspecCount,
      },
      {
        key: 'attendance',
        label: 'Attendance',
        align: 'right',
        value: (r: RaiderStanding) => r.attendance,
        display: (r: RaiderStanding) => `${Math.round(r.attendance * 100)}%`,
      },
      {
        key: 'raids',
        label: 'Raids',
        align: 'right',
        value: (r: RaiderStanding) => r.raidCount,
      },
      {
        key: 'benched',
        label: 'Benched',
        align: 'right',
        value: (r: RaiderStanding) => r.benchedCount,
      },
    ];
  }

  private prClass(pr: number): string {
    return pr >= 8 ? 'tag is-success' : pr >= 4 ? 'tag is-warning' : 'tag is-danger';
  }
}
