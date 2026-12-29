import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import {
  faGavel,
  faLeaf,
  faQuestionCircle,
  faShieldAlt,
} from '@fortawesome/free-solid-svg-icons';
import { map } from 'rxjs/operators';
import { Class, FOREVER_CLASS_ORDER } from '../loot-list/models/class.model';
import { StateService } from '../state/state.service';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { EpgpDataService } from '../epgp/epgp-data.service';
import { RaiderStanding } from '../epgp/epgp.math';

interface RosterRow {
  name: string;
  spec: string;
  archetype: string;
  standing: RaiderStanding | undefined;
}

@Component({
  selector: 'app-roster-page',
  templateUrl: './roster-page.component.html',
  styleUrls: ['./roster-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [RouterLink, FaIconComponent, DecimalPipe],
})
export class RosterPageComponent implements OnInit {
  /** class -> rows, only classes that have raiders, sorted by PR. */
  sections: { cls: Class; rows: RosterRow[] }[] = [];
  loaded = false;

  constructor(
    private stateService: StateService,
    private epgpData: EpgpDataService
  ) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe((data) => {
      this.stateService.raiders$.subscribe((raiders) => {
        const byClass = new Map<Class, RosterRow[]>();
        const standings = data.standingsByName;

        for (const raider of raiders) {
          const cls = raider.class as Class;
          const standing = standings.get(raider.name);
          const row: RosterRow = {
            name: raider.name,
            spec: raider.spec,
            archetype: raider.archetype,
            standing,
          };
          byClass.set(cls, [...(byClass.get(cls) || []), row]);
        }

        this.sections = FOREVER_CLASS_ORDER
          .filter((cls) => byClass.has(cls))
          .map((cls) => ({
            cls,
            rows: (byClass.get(cls) || []).sort(
              (a, b) =>
                (b.standing?.pr ?? -1) - (a.standing?.pr ?? -1) ||
                a.name.localeCompare(b.name)
            ),
          }));
        this.loaded = true;
      });
    });
  }

  getIcon(archetype) {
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
