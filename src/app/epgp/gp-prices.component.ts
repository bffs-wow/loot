import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { PriceService, SLOT_NAMES } from './price.service';
import { PriceConfig } from './epgp.math';

interface SlotPriceRow {
  slot: number;
  name: string;
  price: number;
}

@Component({
  selector: 'app-gp-prices',
  templateUrl: './gp-prices.component.html',
  styleUrls: ['./gp-prices.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class GpPricesComponent implements OnInit {
  prices$: Observable<SlotPriceRow[]>;

  constructor(private priceService: PriceService) {}

  ngOnInit(): void {
    this.prices$ = this.priceService.getPriceConfig().pipe(
      map((config) => {
        const rows: SlotPriceRow[] = [];
        for (const [slot, name] of Object.entries(SLOT_NAMES) as [string, string][]) {
          const slotNum = Number(slot);
          let price: number;
          if (slotNum === 0) {
            price = config.tokenPrice;
          } else {
            price = config.slotPrices[slotNum] ?? 0;
          }
          rows.push({ slot: slotNum, name, price });
        }
        return rows.sort((a, b) => a.slot - b.slot);
      })
    );
  }
}
