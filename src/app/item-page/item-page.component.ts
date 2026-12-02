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
  itemToGroupRedirects = {
    105866: 't16-prot-tokens',
    105867: 't16-conq-tokens',
    105868: 't16-vanq-tokens',
    105856: 'echoes-of-war',
  }

  tradeInItem$: Observable<CsvItem | null>;

  recentRecipients$: Observable<LootReceipt[]>;

  allowedClasses$: Observable<Class[]>;

  faExternalLinkAlt = faExternalLinkAlt;
  faShieldAlt = faShieldAlt;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private state: StateService,
    private itemService: ItemService,
        private tmbService: TmbService
  ) { }

  ngOnInit(): void {
    this.item$ = combineLatest([
      this.route.params,
      this.itemService.allItems$,
    ]).pipe(
      map(([params, allitems]) =>
        allitems.find((l) => l.id === parseInt(params.id))
      ),
      tap(item => {
        if (item && this.itemToGroupRedirects[item.id]) {
          setTimeout(() => {
            this.router.navigate(['item-group', this.itemToGroupRedirects[item.id]])

          }, 1500)
        }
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
  ngOnDestroy() {
    this.destroyed$.next(undefined);
  }

  makeTmbUrl(item: CsvItem) {
    return `${environment.tmbBaseUrl}i/${item.id}`;
  }
}
