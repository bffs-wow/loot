import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EpgpStandingsComponent } from './epgp-standings.component';

/**
 * Public EPGP standings. Officer tooling (import payload, override CSV)
 * lives on /admin so this page reads as part of the site, not as a console.
 */
@Component({
  selector: 'app-epgp-page',
  templateUrl: './epgp-page.component.html',
  styleUrls: ['./epgp-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [EpgpStandingsComponent],
})
export class EpgpPageComponent {}
