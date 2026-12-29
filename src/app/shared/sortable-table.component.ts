import { ChangeDetectionStrategy, Component, Input, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface TableColumn<T = any> {
  key: string;
  label: string;
  align?: 'right';
  /** Value used for sorting; a string value also makes the column searchable. */
  value: (row: T) => string | number;
  /** Text shown; defaults to value(). */
  display?: (row: T) => string;
  /** Render the cell as a router link. */
  link?: (row: T) => any[];
  /** Render the text as a Bulma tag with this class. */
  tagClass?: (row: T) => string;
  /** Hide on narrow screens. */
  hideMobile?: boolean;
  /** Row-number column (1..n in current sort). Not sortable, not searched. */
  index?: boolean;
}

export interface TableChip<T = any> {
  label: string;
  test: (row: T) => boolean;
}

export type SortDir = 'asc' | 'desc';

/**
 * Table with click-to-sort columns, a quick search across every text column,
 * and optional chip filters (e.g. class). Shared by the home standings, the
 * full EPGP standings and the statistics tables.
 */
@Component({
  selector: 'app-sortable-table',
  templateUrl: './sortable-table.component.html',
  styleUrls: ['./sortable-table.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [RouterLink],
})
export class SortableTableComponent<T = any> implements OnInit {
  @Input() columns: TableColumn<T>[] = [];
  @Input() rows: T[] = [];
  @Input() rowKey: (row: T) => string = (row) => JSON.stringify(row);
  @Input() defaultSortKey = '';
  @Input() defaultSortDir: SortDir = 'desc';
  @Input() searchable = true;
  @Input() searchPlaceholder = 'Filter raiders, classes…';
  @Input() chips: TableChip<T>[] = [];
  @Input() emptyText = 'No matching rows.';

  query = '';
  activeChip = '';
  sortKey = '';
  sortDir: SortDir = 'desc';

  ngOnInit(): void {
    this.sortKey = this.defaultSortKey || this.columns[0]?.key || '';
    this.sortDir = this.defaultSortDir;
  }

  get filteredRows(): T[] {
    const q = this.query.trim().toLowerCase();
    return this.rows.filter((row) => {
      if (this.activeChip) {
        const chip = this.chips.find((c) => c.label === this.activeChip);
        if (chip && !chip.test(row)) return false;
      }
      if (!q) return true;
      // Text columns only: numeric columns (EP, GP, PR, counts) are excluded.
      return this.columns.some(
        (col) =>
          !col.index &&
          typeof col.value(row) === 'string' &&
          this.cellText(col, row).toLowerCase().includes(q)
      );
    });
  }

  get sortedRows(): T[] {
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

  isSortable(col: TableColumn<T>): boolean {
    return !col.index;
  }

  sortBy(col: TableColumn<T>): void {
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

  ariaSort(col: TableColumn<T>): 'ascending' | 'descending' | 'none' {
    if (this.sortKey !== col.key) return 'none';
    return this.sortDir === 'asc' ? 'ascending' : 'descending';
  }

  sortIndicator(col: TableColumn<T>): string {
    if (this.sortKey !== col.key) return '';
    return this.sortDir === 'asc' ? '▲' : '▼';
  }

  toggleChip(label: string): void {
    this.activeChip = this.activeChip === label ? '' : label;
  }

  cellText(col: TableColumn<T>, row: T): string {
    const value = col.display ? col.display(row) : col.value(row);
    return String(value ?? '');
  }
}
