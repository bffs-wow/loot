import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, forkJoin, of } from 'rxjs';
import {
  buildImportPayload,
  buildOverrideCsv,
  computeStandings,
  DEFAULT_PRICES,
  ItemNote,
  parseItemNotesCsv,
  parsePriceConfig,
  PriceConfig,
  RaiderInput,
  RaiderStanding,
} from './epgp.math';

/**
 * EPGP standings for WoW Forever (ADR 0003).
 * Read-only: computes EP/GP/PR from TMB assets and emits the /clm import payload.
 */
@Component({
  selector: 'app-epgp-page',
  templateUrl: './epgp-page.component.html',
  styleUrls: ['./epgp-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [],
})
export class EpgpPageComponent implements OnInit {
  standings: RaiderStanding[] = [];
  imported = '';
  payload = '';
  unpriced: { raider: string; itemId: number; slot: string }[] = [];
  copyState = 'Copy import JSON';
  overrideCsv = '';
  overrideRows: { id: number; name: string; price: number }[] = [];
  overrideCopyState = 'Copy override CSV';
  prices: PriceConfig = DEFAULT_PRICES;
  loading = true;
  error = '';

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    const noCache = { headers: { 'Cache-Control': 'no-cache, no-store' } };
    forkJoin({
      data: this.http.get<{ data: RaiderInput[]; imported: string }>(
        'assets/tmb-data.json',
        noCache
      ),
      notes: this.http
        .get('assets/tmb-item-notes.csv', { ...noCache, responseType: 'text' })
        .pipe(catchError(() => of(''))),
      prices: this.http
        .get('assets/epgp-prices.json', noCache)
        .pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ data, notes, prices }) => {
        this.prices = parsePriceConfig(prices);
        const raiders = (data?.data || []).filter(
          (r: any) => r.is_alt === 0 && r.raid_group_id > 0
        );
        const noteMap: Map<number, ItemNote> = parseItemNotesCsv(notes || '');
        this.standings = computeStandings(
          raiders,
          noteMap,
          Date.now(),
          this.prices
        );
        this.unpriced = this.standings.flatMap((s) =>
          s.unpriced.map((u) => ({ raider: s.name, ...u }))
        );
        this.payload = JSON.stringify(buildImportPayload(this.standings), null, 2);
        const overrides = buildOverrideCsv(noteMap);
        this.overrideCsv = overrides.csv;
        this.overrideRows = overrides.rows;
        this.imported = data?.imported || '';
        this.loading = false;
      },
      error: (err) => {
        this.error = `Could not load TMB snapshot: ${err?.message || err}`;
        this.loading = false;
      },
    });
  }

  copyPayload(): void {
    navigator.clipboard?.writeText(this.payload).then(
      () => (this.copyState = 'Copied'),
      () => (this.copyState = 'Copy failed')
    );
  }

  copyOverrides(): void {
    navigator.clipboard?.writeText(this.overrideCsv).then(
      () => (this.overrideCopyState = 'Copied'),
      () => (this.overrideCopyState = 'Copy failed')
    );
  }

  prClass(pr: number): string {
    return pr >= 8 ? 'tag is-success' : pr >= 4 ? 'tag is-warning' : 'tag is-danger';
  }
}
