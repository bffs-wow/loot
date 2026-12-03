import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import {
  faGavel,
  faLeaf,
  faQuestionCircle,
  faShieldAlt,
} from '@fortawesome/free-solid-svg-icons';
import { map } from 'rxjs/operators';
import { Class } from '../loot-list/models/class.model';
import { StateService } from '../state/state.service';
import { AsyncPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';

@Component({
  selector: 'app-roster-page',
  templateUrl: './roster-page.component.html',
  styleUrls: ['./roster-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [RouterLink, FaIconComponent, AsyncPipe]
})
export class RosterPageComponent implements OnInit {
  /**
   * Classes that exist on the current server, in the order the roster shows
   * them. Death Knight and Monk are intentionally absent: they do not exist
   * in the Forever ruleset, so their panels were empty noise.
   */
  private readonly classOrder: Class[] = [
    Class.Warrior,
    Class.Paladin,
    Class.Hunter,
    Class.Rogue,
    Class.Priest,
    Class.Shaman,
    Class.Mage,
    Class.Warlock,
    Class.Druid,
  ];

  /** Only classes that actually have raiders, so empty panels disappear. */
  allClasses: Class[] = [];
  constructor(private stateService: StateService) { }

  ngOnInit(): void {
    this.stateService.raiders$.subscribe((raiders) => {
      const present = new Set(raiders.map((r) => r.class));
      this.allClasses = this.classOrder.filter((cls) => present.has(cls));
    });
  }

  makeClassObs(cls: Class) {
    return this.stateService.raiders$.pipe(
      map((raiders) =>
        raiders
          .filter((r) => r.class === cls)
          .sort((a, b) => b.attendance_points - a.attendance_points)
      )
    );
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
