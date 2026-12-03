import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { EpgpDataService } from './epgp-data.service';
import { RaiderStanding } from './epgp.math';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

/**
 * Public EPGP standings. Officer tooling (import payload, override CSV)
 * lives on /admin so this page reads as part of the site, not as a console.
 */
@Component({
  selector: 'app-epgp-page',
  templateUrl: './epgp-page.component.html',
  styleUrls: ['./epgp-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [DecimalPipe, RouterLink],
})
export class EpgpPageComponent implements OnInit {
  standings: RaiderStanding[] = [];
  imported = '';
  loading = true;
  error = '';

  constructor(private epgpData: EpgpDataService) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.standings = data.standings;
        this.imported = data.imported;
        this.loading = false;
      },
      error: (err) => {
        this.error = `Could not load TMB snapshot: ${err?.message || err}`;
        this.loading = false;
      },
    });
  }

  prClass(pr: number): string {
    return pr >= 8 ? 'tag is-success' : pr >= 4 ? 'tag is-warning' : 'tag is-danger';
  }
}
