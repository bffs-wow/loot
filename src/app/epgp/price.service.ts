import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError, shareReplay } from 'rxjs/operators';
import { PriceConfig, DEFAULT_PRICES, SLOT_NAMES } from './epgp.math';
export { SLOT_NAMES } from './epgp.math';

@Injectable({ providedIn: 'root' })
export class PriceService {
  private readonly priceConfig$ = this.http
    .get<{ slotPrices: Record<string, number>; tokenPrice: number }>('assets/epgp-prices.json', {
      headers: { 'Cache-Control': 'no-cache, no-store' },
    })
    .pipe(
      catchError(() => of(null)),
      map((raw) => {
        if (!raw?.slotPrices) return DEFAULT_PRICES;
        const slotPrices: Record<number, number> = {};
        for (const [key, value] of Object.entries(raw.slotPrices)) {
          const slot = Number(key);
          const price = Number(value);
          if (Number.isFinite(slot) && Number.isFinite(price)) slotPrices[slot] = price;
        }
        if (!Object.keys(slotPrices).length) return DEFAULT_PRICES;
        const tokenPrice = Number.isFinite(raw.tokenPrice) ? raw.tokenPrice : DEFAULT_PRICES.tokenPrice;
        return { slotPrices, tokenPrice };
      }),
      shareReplay(1)
    );

  constructor(private http: HttpClient) {}

  getPriceConfig(): Observable<PriceConfig> {
    return this.priceConfig$;
  }

  getPriceForSlot(inventoryType: number | undefined): Observable<number | undefined> {
    return this.priceConfig$.pipe(
      map((config) => {
        if (inventoryType === 0) return config.tokenPrice;
        if (inventoryType === undefined) return undefined;
        return config.slotPrices[inventoryType];
      })
    );
  }

  getSlotName(inventoryType: number | undefined): string {
    if (inventoryType === undefined) return 'unknown slot';
    return SLOT_NAMES[inventoryType] || `inventory_type ${inventoryType}`;
  }

  getAllSlotNames(): Record<number, string> {
    return SLOT_NAMES;
  }
}
