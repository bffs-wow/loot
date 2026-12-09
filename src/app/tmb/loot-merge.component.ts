import { ChangeDetectionStrategy, Component } from '@angular/core';
import { mergeLootCsv, LootMergeResult } from './loot-merge';
import { WowheadTooltipDirective } from '../shared-components/wowhead-tooltips/wowhead-tooltip.directive';

export interface ReviewRow {
  date: string;
  character: string;
  itemId: number;
  offspec: boolean;
  id: string;
  tooltip: { item_id: number };
}

/** Admin tool: paste stacked Gargul TMB exports, get one deduped CSV. */
@Component({
  selector: 'app-loot-merge',
  templateUrl: './loot-merge.component.html',
  styleUrls: ['./loot-merge.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [WowheadTooltipDirective],
})
export class LootMergeComponent {
  input = '';
  result: LootMergeResult | null = null;
  reviewRows: { key: string; rows: ReviewRow[] }[] = [];
  copyState = 'Copy deduped CSV';

  merge(): void {
    this.result = mergeLootCsv(this.input);
    this.reviewRows = this.result.review.map((group) => ({
      key: group.key,
      rows: group.rows.map((row) => this.parseRow(row)),
    }));
    this.copyState = 'Copy deduped CSV';
  }

  private parseRow(row: string): ReviewRow {
    const [date, character, itemId, offspec, id] = row.split(',');
    return {
      date,
      character,
      itemId: Number(itemId),
      offspec: offspec === '1',
      id,
      tooltip: { item_id: Number(itemId) },
    };
  }

  copy(): void {
    if (!this.result) return;
    navigator.clipboard?.writeText(this.result.csv).then(
      () => (this.copyState = 'Copied'),
      () => (this.copyState = 'Copy failed')
    );
  }
}
