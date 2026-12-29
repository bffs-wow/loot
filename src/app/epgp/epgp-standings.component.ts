import { ChangeDetectionStrategy, Component, Input, OnInit } from '@angular/core';
import { EpgpDataService } from './epgp-data.service';
import { RaiderStanding } from './epgp.math';
import {
  SortableTableComponent,
  TableChip,
  TableColumn,
} from '../shared/sortable-table.component';
import { FOREVER_CLASS_ORDER } from '../loot-list/models/class.model';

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
  columns: TableColumn<RaiderStanding>[] = [];
  chips: TableChip<RaiderStanding>[] = [];
  imported = '';
  loaded = false;
  error = '';

  rowKey = (row: RaiderStanding) => row.name;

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

  private buildChips(rows: RaiderStanding[]): TableChip<RaiderStanding>[] {
    const present = new Set(rows.map((r) => r.className));
    const classes = [
      ...FOREVER_CLASS_ORDER.filter((c) => present.has(c)),
      ...[...present].filter((c) => !FOREVER_CLASS_ORDER.includes(c as any)).sort(),
    ];
    return classes.map((cls) => ({
      label: cls,
      test: (row: RaiderStanding) => row.className === cls,
    }));
  }

  // Shared column builders so compact and full lists cannot drift.
  private indexColumn(): TableColumn<RaiderStanding> {
    return { key: 'row', label: '#', index: true, value: () => 0 };
  }

  private raiderColumn(): TableColumn<RaiderStanding> {
    return {
      key: 'name',
      label: 'Raider',
      value: (r: RaiderStanding) => r.name,
      link: (r: RaiderStanding) => ['/raider', r.name],
    };
  }

  private classColumn(): TableColumn<RaiderStanding> {
    return {
      key: 'class',
      label: 'Class',
      value: (r: RaiderStanding) => r.className,
      hideMobile: true,
    };
  }

  private prColumn(): TableColumn<RaiderStanding> {
    return {
      key: 'pr',
      label: 'PR',
      align: 'right',
      value: (r: RaiderStanding) => r.pr,
      display: (r: RaiderStanding) => r.pr.toFixed(2),
      tagClass: (r: RaiderStanding) => this.prClass(r.pr),
    };
  }

  private epColumn(): TableColumn<RaiderStanding> {
    return { key: 'ep', label: 'EP', align: 'right', value: (r: RaiderStanding) => r.ep };
  }

  private gpColumn(): TableColumn<RaiderStanding> {
    return { key: 'gp', label: 'GP', align: 'right', value: (r: RaiderStanding) => r.gp };
  }

  private compactColumns(): TableColumn<RaiderStanding>[] {
    return [
      this.indexColumn(),
      this.raiderColumn(),
      this.classColumn(),
      this.prColumn(),
      this.epColumn(),
      this.gpColumn(),
    ];
  }

  private fullColumns(): TableColumn<RaiderStanding>[] {
    return [
      this.indexColumn(),
      this.raiderColumn(),
      { ...this.classColumn(), hideMobile: false },
      {
        key: 'spec',
        label: 'Spec',
        value: (r: RaiderStanding) => r.spec,
        hideMobile: true,
      },
      this.epColumn(),
      {
        key: 'credits',
        label: 'Credits',
        align: 'right',
        value: (r: RaiderStanding) => r.credits,
        hideMobile: true,
      },
      this.gpColumn(),
      this.prColumn(),
      {
        key: 'lootWindow',
        label: 'Loot (35d)',
        align: 'right',
        // Priced + free + unpriced: every receipt inside the window.
        value: (r: RaiderStanding) =>
          r.pricedItems + r.freeItems + r.unpriced.length,
      },
      {
        key: 'lootAll',
        label: 'Loot (all)',
        align: 'right',
        value: (r: RaiderStanding) => r.receivedAllTime,
        hideMobile: true,
      },
      {
        key: 'offspec',
        label: 'Off-spec',
        align: 'right',
        value: (r: RaiderStanding) => r.offspecCount,
        hideMobile: true,
      },
      {
        key: 'attendance',
        label: 'Attendance',
        align: 'right',
        value: (r: RaiderStanding) => r.attendance,
        display: (r: RaiderStanding) => `${Math.round(r.attendance * 100)}%`,
        hideMobile: true,
      },
      {
        key: 'raidNights',
        label: 'Raid nights',
        align: 'right',
        value: (r: RaiderStanding) => r.raidNights,
        hideMobile: true,
      },
      {
        key: 'standby',
        label: 'Standby',
        align: 'right',
        value: (r: RaiderStanding) => r.standbyNights,
        hideMobile: true,
      },
    ];
  }

  private prClass(pr: number): string {
    return pr >= 8 ? 'tag is-success' : pr >= 4 ? 'tag is-warning' : 'tag is-danger';
  }
}
