import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StateService } from '../state/state.service';
import { LootListFacadeService } from '../loot-list/loot-list.facade';
import { Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';

import {
  faChartLine,
  faGavel,
  faLeaf,
  faQuestionCircle,
  faShieldAlt,
} from '@fortawesome/free-solid-svg-icons';

import { raiderToWowNameMap } from '../data/raider-to-wow-name';
import { environment } from 'src/environments/environment';
import { Raider } from '../tmb/models/tmb.interface';
import { TmbService } from '../tmb/tmb.service';
import { NgClass, AsyncPipe, PercentPipe, DatePipe } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { WowheadTooltipDirective } from '../shared-components/wowhead-tooltips/wowhead-tooltip.directive';
import { EpgpDataService } from '../epgp/epgp-data.service';
import { receiptPrice, receiptReceivedAt, ReceiptPrice, RaiderStanding, WINDOW_DAYS } from '../epgp/epgp.math';
import { DecimalPipe } from '@angular/common';

export interface ReceiptRow {
  loot: Raider['received'][number];
  price: ReceiptPrice | null;
  /** Older than the 35-day window: still listed, but no longer hits GP/PR. */
  inWindow: boolean;
}

@Component({
    selector: 'app-raider-page',
    templateUrl: './raider-page.component.html',
    styleUrls: ['./raider-page.component.scss'],
    changeDetection: ChangeDetectionStrategy.Default,
    imports: [FaIconComponent, WowheadTooltipDirective, RouterLink, NgClass, AsyncPipe, PercentPipe, DatePipe, DecimalPipe]
})
export class RaiderPageComponent implements OnInit {
  raider$: Observable<Raider>;
  standing$: Observable<RaiderStanding | undefined>;
  receipts$: Observable<ReceiptRow[]>;
  faChartLine = faChartLine;
  faShieldAlt = faShieldAlt;

  constructor(
    private route: ActivatedRoute,
    private state: StateService,
    private epgpData: EpgpDataService
  ) {}

  ngOnInit(): void {
    this.raider$ = combineLatest([this.route.params, this.state.raiders$]).pipe(
      map(([params, raiders]) => raiders.find((l) => l.name === params.name))
    );

    // Current EP / GP / PR from the same computation as the standings table.
    const epgp$ = this.epgpData.load();
    this.standing$ = combineLatest([this.raider$, epgp$]).pipe(
      map(([raider, data]) =>
        raider ? data.standingsByName.get(raider.name) : undefined
      )
    );

    // Per-receipt GP, newest first, with the 35-day window marked so history
    // reads as a ledger: what still counts, and what has aged out.
    this.receipts$ = combineLatest([this.raider$, epgp$]).pipe(
      map(([raider, data]) => {
        if (!raider) return [];
        const cutoff = Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000;
        return (raider.received || [])
          .map((loot) => ({
            loot,
            price: receiptPrice(loot, data.notes, data.prices),
            inWindow: (receiptReceivedAt(loot) ?? 0) >= cutoff,
          }))
          .sort(
            (a, b) =>
              (receiptReceivedAt(b.loot) ?? 0) - (receiptReceivedAt(a.loot) ?? 0)
          );
      })
    );
  }

  inWindowRows(rows: ReceiptRow[]): ReceiptRow[] {
    return rows.filter((r) => r.inWindow);
  }

  expiredRows(rows: ReceiptRow[]): ReceiptRow[] {
    return rows.filter((r) => !r.inWindow);
  }

  priceTagClass(price: ReceiptPrice | null): string {
    if (!price) return 'is-light';
    return price.gp === 0 ? 'is-light has-text-grey' : 'is-info';
  }

  priceLabel(price: ReceiptPrice | null): string {
    if (!price) return '—';
    if (price.gp === 0) return price.note === 'off-spec' ? '0 GP (off-spec)' : '0 GP (free)';
    return `${price.gp} GP`;
  }

  makeLogsUrl(raider: Raider) {
    let name = raider.name;
    // check if char name is diff from sheet name
    if (raiderToWowNameMap[name]) {
      name = raiderToWowNameMap[name];
    }

    return `${environment.logsCharacterSearchUrl}${encodeURIComponent(name)}`;
  }

  makeTmbUrl(raider: Raider) {
    return `${environment.tmbBaseUrl}c/${raider.id}/${raider.name}`;
  }

  getAttendanceTagClass(percentage: number) {
    if (percentage > 0.9) {
      return 'is-success';
    }
    if (percentage > 0.75) {
      return 'is-warning';
    }
    return 'is-danger';
  }

  getArchetypeIcon(archetype) {
    switch (archetype) {
      case 'DPS': {
        return faGavel;
      }
      case 'Heal': {
        return faLeaf;
      }
      case 'Tank': {
        return faShieldAlt;
      }
      default: {
        console.log(`Unknown Archetype ${archetype}`);
        return faQuestionCircle;
      }
    }
  }
}
