import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { EpgpDataService } from './epgp-data.service';
import { PriceConfig, slotName } from './epgp.math';

/** GP cost by slot, grouped by price. Used on /epgp's GP costs tab. */
@Component({
  selector: 'app-gp-cost-table',
  templateUrl: './gp-cost-table.component.html',
  styleUrls: ['./gp-cost-table.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [],
})
export class GpCostTableComponent implements OnInit {
  priceGroups: { label: string; gp: number }[] = [];
  loaded = false;
  error = '';

  constructor(private epgpData: EpgpDataService) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.priceGroups = this.groupPrices(data.prices);
        this.loaded = true;
      },
      error: (err) => {
        this.error = `Could not load prices: ${err?.message || err}`;
        this.loaded = true;
      },
    });
  }

  /** Group by cost so the answer to "what does a two-hand cost?" is one row. */
  private groupPrices(prices: PriceConfig): { label: string; gp: number }[] {
    const byPrice = new Map<number, string[]>();
    for (const [id, gp] of Object.entries(prices.slotPrices)) {
      if (!gp) continue;
      const label = slotName(Number(id));
      byPrice.set(gp, [...(byPrice.get(gp) || []), label]);
    }
    byPrice.set(
      prices.tokenPrice,
      [...(byPrice.get(prices.tokenPrice) || []), 'tier token']
    );
    return [...byPrice.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([gp, labels]) => ({ gp, label: labels.join(', ') }));
  }
}
