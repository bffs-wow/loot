import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EpgpStandingsComponent } from './epgp-standings.component';
import { ItemPricesComponent } from './item-prices.component';

/**
 * Public EPGP page. Two tabs: standings (priority) and item prices.
 * Officer tooling (import payload, override CSV) lives on /admin.
 */
@Component({
  selector: 'app-epgp-page',
  templateUrl: './epgp-page.component.html',
  styleUrls: ['./epgp-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [EpgpStandingsComponent, ItemPricesComponent],
})
export class EpgpPageComponent {
  tab: 'standings' | 'item-prices' = 'standings';
}
