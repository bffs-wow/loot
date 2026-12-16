import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EpgpStandingsComponent } from './epgp-standings.component';
import { GpCostTableComponent } from './gp-cost-table.component';

/**
 * Public EPGP page. Two tabs: standings (priority) and GP costs.
 * Officer tooling (import payload, override CSV) lives on /admin.
 */
@Component({
  selector: 'app-epgp-page',
  templateUrl: './epgp-page.component.html',
  styleUrls: ['./epgp-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [EpgpStandingsComponent, GpCostTableComponent],
})
export class EpgpPageComponent {
  tab: 'standings' | 'gp-costs' = 'standings';
}
