import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Subject, Observable, combineLatest, of } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap, map, tap } from 'rxjs/operators';
import { StateService } from '../state/state.service';
import {
  faExternalLinkAlt,
  faShieldAlt,
} from '@fortawesome/free-solid-svg-icons';
import { ItemService } from '../tmb/item.service';
import { CsvItem } from '../tmb/models/item.interface';
import { LootReceipt } from '../loot-list/models/loot-receipt.model';
import { environment } from 'src/environments/environment';
import { TmbService } from '../tmb/tmb.service';
import { Class } from '../loot-list/models/class.model';
import { NgClass, AsyncPipe, DatePipe } from '@angular/common';
import { WowheadTooltipDirective } from '../shared-components/wowhead-tooltips/wowhead-tooltip.directive';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { ZonePipe } from '../shared-components/zone-pipe/zone.pipe';
import { HttpClient } from '@angular/common/http';
import { catchError } from 'rxjs/operators';
import {
  buildInventoryTypeMap,
  ItemNote,
  ItemPriceInfo,
  lookupItemPrice,
  parseItemNotesCsv,
  parsePriceConfig,
} from '../epgp/epgp.math';

@Component({
  selector: 'app-item-page',
  templateUrl: './item-page.component.html',
  styleUrls: ['./item-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [WowheadTooltipDirective, FaIconComponent, NgClass, RouterLink, AsyncPipe, DatePipe, ZonePipe]
})
export class ItemPageComponent implements OnInit, OnDestroy {
  private destroyed$ = new Subject();
  item$: Observable<CsvItem>;
  tradeInItem$: Observable<CsvItem | null>;

  recentRecipients$: Observable<LootReceipt[]>;

  allowedClasses$: Observable<Class[]>;

  /** GP cost and slot, from the slot table with officer-note overrides. */
  priceInfo$: Observable<ItemPriceInfo | null>;

  faExternalLinkAlt = faExternalLinkAlt;
  faShieldAlt = faShieldAlt;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private state: StateService,
    private itemService: ItemService,
    private tmbService: TmbService,
    private http: HttpClient
  ) { }

  ngOnInit(): void {
    this.item$ = combineLatest([
      this.route.params,
      this.itemService.allItems$,
    ]).pipe(
      map(([params, allitems]) =>
        allitems.find((l) => l.id === parseInt(params.id))
      )
    );

    this.priceInfo$ = this.item$.pipe(
      switchMap((item) => {
        if (!item) return of(null);
        return this.loadPriceContext().pipe(
          map(({ inventoryTypes, notes, prices }) =>
            lookupItemPrice(item.id, inventoryTypes, notes, prices)
          )
        );
      })
    );

    this.recentRecipients$ = combineLatest([
      this.item$,
      this.state.raiders$,
    ]).pipe(
      map(([item, raiders]) =>
        raiders.reduce((loot: LootReceipt[], raider) => {
          const raiderLoot = raider.received
            .filter((i) => i.item_id === item.id)
            .map((r) => ({
              item: r,
              raider,
            }));
          return [...loot, ...raiderLoot];
        }, [])
      ),
      map((loot: LootReceipt[]) =>
        loot.sort((a, b) => {
          return +b.item.pivot.received_at - +a.item.pivot.received_at;
        })
      )
    );

    // Trade-in item (e.g. tier token) comes from receipts now that rankings
    // are gone: any received copy records the item it replaced.
    this.tradeInItem$ = this.recentRecipients$.pipe(
      map((receipts) => receipts.find((r) => r.item.parent_item_id)),
      switchMap((receipt) =>
        receipt
          ? this.itemService.getById(receipt.item.parent_item_id as number)
          : of(null)
      )
    );

    this.allowedClasses$ = this.item$.pipe(
      map(i => this.tmbService.getItemRestrictions(i.id)),
      map(r => r.allowedClasses)
    )
  }
  private priceContext$: Observable<{
    inventoryTypes: Map<number, number>;
    notes: Map<number, ItemNote>;
    prices: ReturnType<typeof parsePriceConfig>;
  }> | null = null;

  private loadPriceContext() {
    if (!this.priceContext$) {
      const noCache = { headers: { 'Cache-Control': 'no-cache, no-store' } };
      this.priceContext$ = combineLatest([
        this.http
          .get<{ data: any[] }>('assets/tmb-data.json', noCache)
          .pipe(catchError(() => of({ data: [] }))),
        this.http
          .get('assets/tmb-item-notes.csv', { ...noCache, responseType: 'text' })
          .pipe(catchError(() => of(''))),
        this.http
          .get('assets/epgp-prices.json', noCache)
          .pipe(catchError(() => of(null))),
      ]).pipe(
        map(([tmb, notesCsv, pricesJson]) => ({
          inventoryTypes: buildInventoryTypeMap(tmb?.data || []),
          notes: parseItemNotesCsv(notesCsv || ''),
          prices: parsePriceConfig(pricesJson),
        }))
      );
    }
    return this.priceContext$;
  }

  ngOnDestroy() {
    this.destroyed$.next(undefined);
  }

  makeTmbUrl(item: CsvItem) {
    return `${environment.tmbBaseUrl}i/${item.id}`;
  }
}
