import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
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

export interface EpgpData {
  standings: RaiderStanding[];
  standingsByName: Map<string, RaiderStanding>;
  notes: Map<number, ItemNote>;
  /** Raw raider records (for statistics). */
  raiders: RaiderInput[];
  imported: string;
  payload: string;
  overrideCsv: string;
  overrideRows: { id: number; name: string; price: number }[];
  unpriced: { raider: string; itemId: number; slot: string }[];
  prices: PriceConfig;
}

/** Loads the published TMB assets and derives the EPGP view of them. */
@Injectable({ providedIn: 'root' })
export class EpgpDataService {
  constructor(private http: HttpClient) {}

  load(): Observable<EpgpData> {
    const noCache = { headers: { 'Cache-Control': 'no-cache, no-store' } };

    return forkJoin({
      data: this.http.get<{ data: any[]; imported: string }>(
        'assets/tmb-data.json',
        noCache
      ),
      notes: this.http
        .get('assets/tmb-item-notes.csv', { ...noCache, responseType: 'text' })
        .pipe(catchError(() => of(''))),
      prices: this.http
        .get('assets/epgp-prices.json', noCache)
        .pipe(catchError(() => of(null))),
    }).pipe(
      map(({ data, notes, prices }) => {
        const priceConfig = parsePriceConfig(prices);
        const noteMap: Map<number, ItemNote> = parseItemNotesCsv(notes || '');
        const raiders = (data?.data || []).filter(
          (r) => r.is_alt === 0 && r.raid_group_id > 0
        );
        const standings = computeStandings(
          raiders,
          noteMap,
          Date.now(),
          priceConfig
        );
        const overrides = buildOverrideCsv(noteMap);

        return {
          standings,
          standingsByName: new Map(standings.map((s) => [s.name, s])),
          notes: noteMap,
          raiders,
          imported: data?.imported || '',
          payload: JSON.stringify(buildImportPayload(standings), null, 2),
          overrideCsv: overrides.csv,
          overrideRows: overrides.rows,
          unpriced: standings.flatMap((s) =>
            s.unpriced.map((u) => ({ raider: s.name, ...u }))
          ),
          prices: priceConfig || DEFAULT_PRICES,
        };
      })
    );
  }
}
