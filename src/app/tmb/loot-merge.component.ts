import { ChangeDetectionStrategy, Component } from '@angular/core';
import { mergeLootCsv, LootMergeResult } from './loot-merge';

/** Admin tool: paste stacked Gargul TMB exports, get one deduped CSV. */
@Component({
  selector: 'app-loot-merge',
  templateUrl: './loot-merge.component.html',
  styleUrls: ['./loot-merge.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [],
})
export class LootMergeComponent {
  input = '';
  result: LootMergeResult | null = null;
  copyState = 'Copy deduped CSV';

  merge(): void {
    this.result = mergeLootCsv(this.input);
    this.copyState = 'Copy deduped CSV';
  }

  copy(): void {
    if (!this.result) return;
    navigator.clipboard?.writeText(this.result.csv).then(
      () => (this.copyState = 'Copied'),
      () => (this.copyState = 'Copy failed')
    );
  }
}
