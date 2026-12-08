import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { EpgpDataService } from './epgp-data.service';
import { RaiderStanding } from './epgp.math';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

/** The EPGP standings table, shared by the home page and /epgp. */
@Component({
  selector: 'app-epgp-standings',
  templateUrl: './epgp-standings.component.html',
  styleUrls: ['./epgp-standings.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [DecimalPipe, RouterLink],
})
export class EpgpStandingsComponent implements OnInit {
  standings: RaiderStanding[] = [];
  imported = '';
  loaded = false;
  error = '';

  constructor(private epgpData: EpgpDataService) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.standings = data.standings;
        this.imported = data.imported;
        this.loaded = true;
      },
      error: (err) => {
        this.error = `Could not load standings: ${err?.message || err}`;
        this.loaded = true;
      },
    });
  }

  prClass(pr: number): string {
    return pr >= 8 ? 'tag is-success' : pr >= 4 ? 'tag is-warning' : 'tag is-danger';
  }
}
