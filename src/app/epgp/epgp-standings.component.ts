import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { EpgpDataService } from './epgp-data.service';
import { RaiderStanding, PriceConfig, slotName } from './epgp.math';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

/** The EPGP standings table, shared by the home page and /epgp. */
@Component({
  selector: 'app-epgp-standings',
  templateUrl: './epgp-standings.component.html',
  styleUrls: ['./epgp-standings.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [DecimalPipe, RouterLink],
})
export class EpgpStandingsComponent implements OnInit {
  standings: RaiderStanding[] = [];
  imported = '';
  priceGroups: { label: string; gp: number }[] = [];
  loaded = false;
  error = '';

  constructor(private epgpData: EpgpDataService) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.standings = data.standings;
        this.imported = data.imported;
        this.priceGroups = this.groupPrices(data.prices);
        this.loaded = true;
      },
      error: (err) => {
        this.error = `Could not load standings: ${err?.message || err}`;
        this.loaded = true;
      },
    });
  }

  /**
   * Slot prices grouped by cost, so the standings page can answer "what does a
   * two-hand cost?" without listing 28 rows with raw inventory ids.
   */
  private groupPrices(prices: PriceConfig): { label: string; gp: number }[] {
    const byPrice = new Map<number, string[]>();
    for (const [id, gp] of Object.entries(prices.slotPrices)) {
      const slot = Number(id);
      if (!gp) continue;
      const label = slotName(slot);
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

  prClass(pr: number): string {
    return pr >= 8 ? 'tag is-success' : pr >= 4 ? 'tag is-warning' : 'tag is-danger';
  }
}
