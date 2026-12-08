import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { EpgpDataService } from './epgp-data.service';
import { PriceConfig, slotName } from './epgp.math';

/**
 * Officer tooling for the EPGP pipeline: the /clm importgeneric standings
 * payload and the /clm importcsv item value overrides. Kept off /epgp so the
 * public page stays a standings page.
 */
@Component({
  selector: 'app-epgp-tools',
  templateUrl: './epgp-tools.component.html',
  styleUrls: ['./epgp-tools.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [],
})
export class EpgpToolsComponent implements OnInit {
  payload = '';
  overrideCsv = '';
  overrideRows: { id: number; name: string; price: number }[] = [];
  unpriced: { raider: string; itemId: number; slot: string }[] = [];
  imported = '';
  priceRows: { slot: string; gp: number }[] = [];
  payloadState = 'Copy standings JSON';
  overrideState = 'Copy override CSV';
  loading = true;

  constructor(private epgpData: EpgpDataService) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.payload = data.payload;
        this.overrideCsv = data.overrideCsv;
        this.overrideRows = data.overrideRows;
        this.unpriced = data.unpriced;
        this.imported = data.imported;
        this.priceRows = this.describePrices(data.prices);
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  private describePrices(prices: PriceConfig): { slot: string; gp: number }[] {
    const rows = Object.entries(prices.slotPrices)
      .map(([id, gp]) => ({ slot: slotName(Number(id)), gp }))
      .sort((a, b) => b.gp - a.gp || a.slot.localeCompare(b.slot));
    rows.push({ slot: 'token / quest item', gp: prices.tokenPrice });
    return rows;
  }

  copy(target: 'payload' | 'override'): void {
    const text = target === 'payload' ? this.payload : this.overrideCsv;
    navigator.clipboard?.writeText(text).then(
      () => (this[target === 'payload' ? 'payloadState' : 'overrideState'] = 'Copied'),
      () =>
        (this[target === 'payload' ? 'payloadState' : 'overrideState'] =
          'Copy failed')
    );
  }
}
