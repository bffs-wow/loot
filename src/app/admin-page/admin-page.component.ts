import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EpgpToolsComponent } from '../epgp/epgp-tools.component';
import { LootMergeComponent } from '../tmb/loot-merge.component';

@Component({
  selector: 'app-admin-page',
  templateUrl: './admin-page.component.html',
  styleUrls: ['./admin-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [EpgpToolsComponent, LootMergeComponent, RouterLink],
})
export class AdminPageComponent implements OnInit {
  section = '';
  tmbEditPage = '';

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    // The section lives in the query string; the component is reused when only
    // the query params change, so a snapshot read would pin the first value.
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.section = params.get('section') || '';
      });

    this.tmbEditPage = `https://github.com/bffs-wow/${
      location.href.split('admin')[0].split('https://bffs-wow.github.io/')[1]
    }edit/gh-pages/assets/tmb-data.json`;
  }
}
