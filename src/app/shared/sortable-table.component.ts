import { ChangeDetectionStrategy, Component, Input, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';

export interface TableColumn {
  key: string;
  label: string;
  align?: 'right';
  /** Value used for sorting and (when searchable) filtering. */
  value: (row: any) => string | number;
  /** Text shown; defaults to value(). */
  display?: (row: any) => string;
  /** Render the cell as a router link. */
  link?: (row: any) => any[];
  /** Render the text as a Bulma tag with this class. */
  tagClass?: (row: any) => string;
  /** Hide on narrow screens. */
  hideMobile?: boolean;
  /** Row-number column (1..n in current sort). Not sortable, not searched. */
  index?: boolean;
  /** Set false to disable header sorting (default true). */
  sortable?: boolean;
}

export interface TableChip {
  label: string;
  test: (row: any) => boolean;
}

export type SortDir = 'asc' | 'desc';

/**
 * Table with click-to-sort columns, a quick search across every column, and
 * optional chip filters (e.g. class). Shared by the home standings, the full
 * EPGP standings and the statistics tables.
 */
@Component({
  selector: 'app-sortable-table',
  templateUrl: './sortable-table.component.html',
  styleUrls: ['./sortable-table.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [RouterLink, DecimalPipe],
})
export class SortableTableComponent implements OnInit {
  @Input() columns: TableColumn[] = [];
  @Input() rows: any[] = [];
  @Input() rowKey: (row: any) => string = (row) => JSON.stringify(row);
  @Input() defaultSortKey = '';
  @Input() defaultSortDir: SortDir = 'desc';
  @Input() searchable = true;
  @Input() searchPlaceholder = 'Filter raiders, classes…';
  @Input() chips: TableChip[] = [];
  @Input() emptyText = 'No matching rows.';

  query = '';
  activeChip = '';
  sortKey = '';
  sortDir: SortDir = 'desc';

  ngOnInit(): void {
    this.sortKey = this.defaultSortKey || this.columns[0]?.key || '';
    this.sortDir = this.defaultSortDir;
  }

  get filteredRows(): any[] {
    const q = this.query.trim().toLowerCase();
    return this.rows.filter((row) => {
      if (this.activeChip) {
        const chip = this.chips.find((c) => c.label === this.activeChip);
        if (chip && !chip.test(row)) return false;
      }
      if (!q) return true;
      return this.columns
        .filter((col) => this.isSearchable(col))
        .some((col) => this.searchText(col, row).toLowerCase().includes(q));
    });
  }

  get sortedRows(): any[] {
    const col = this.columns.find((c) => c.key === this.sortKey);
    if (!col) return this.filteredRows;

    const dir = this.sortDir === 'asc' ? 1 : -1;
    return [...this.filteredRows].sort((a, b) => {
      const av = col.value(a);
      const bv = col.value(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * dir;
      }
      return (
        String(av ?? '').localeCompare(String(bv ?? ''), undefined, {
          numeric: true,
          sensitivity: 'base',
        }) * dir
      );
    });
  }

  isSortable(col: TableColumn): boolean {
    return !col.index && col.sortable !== false;
  }

  sortBy(col: TableColumn): void {
    if (!this.isSortable(col)) return;
    if (this.sortKey === col.key) {
      this.sortDir = this.sortDir === 'desc' ? 'asc' : 'desc';
    } else {
      this.sortKey = col.key;
      // Numbers feel natural high-to-low, text A-to-Z.
      const sample = this.rows.length ? col.value(this.rows[0]) : '';
      this.sortDir = typeof sample === 'number' ? 'desc' : 'asc';
    }
  }

  ariaSort(col: TableColumn): 'ascending' | 'descending' | 'none' {
    if (this.sortKey !== col.key) return 'none';
    return this.sortDir === 'asc' ? 'ascending' : 'descending';
  }

  sortIndicator(col: TableColumn): string {
    if (this.sortKey !== col.key) return '';
    return this.sortDir === 'asc' ? '▲' : '▼';
  }

  toggleChip(label: string): void {
    this.activeChip = this.activeChip === label ? '' : label;
  }

  private isSearchable(col: TableColumn): boolean {
    return !col.index;
  }

  /** Search the visible text (e.g. "85%"), not the raw sort value (0.85). */
  private searchText(col: TableColumn, row: any): string {
    return this.cellText(col, row);
  }

  cellText(col: TableColumn, row: any): string {
    const value = col.display ? col.display(row) : col.value(row);
    return String(value ?? '');
  }
}
