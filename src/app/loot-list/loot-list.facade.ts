import { Injectable } from '@angular/core';

import { tap, switchMap } from 'rxjs/operators';
import { timer, NEVER } from 'rxjs';
import { StateService } from '../state/state.service';
import { CacheService } from '../cache/cache.service';
import Swal from 'sweetalert2';
import { TmbService } from '../tmb/tmb.service';

@Injectable({ providedIn: 'root' })
export class LootListFacadeService {
  constructor(
    private state: StateService,
    private tmbService: TmbService,
    private cache: CacheService
  ) {
    // ensure initial load of data
    this.tmbService.raiders$.subscribe();

    // Handle Auto Reload
    this.state.autoUpdate$
      .pipe(
        switchMap((autoUpdate) => (autoUpdate ? timer(0, 60000) : NEVER)),
        tap(() => this.reloadData())
      )
      .subscribe();

    // If we are loading the app between 6:00 and 12:00  +/- 1 hr ET (Raid Time)
    const now = new Date();
    if (now.getUTCHours() > 23 || now.getUTCHours() < 5) {
      // Force a fresh data load
      this.reloadData();
    }
  }

  reloadData() {
    Swal.fire({
      position: 'top-end',
      toast: true,
      icon: 'info',
      title: 'Reloading...',
      showConfirmButton: false,
      timer: 1500,
    });
    return this.cache.clear(['_tmbSha']).then(() => {
      this.tmbService.refresh();
    });
  }
}
