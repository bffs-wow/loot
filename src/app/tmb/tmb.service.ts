import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, shareReplay, switchMap, tap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { toast } from '../shared/toast';
import { CacheService } from '../cache/cache.service';
import { sha256 } from '../util';
import { Raider, WishlistItem } from './models/tmb.interface';
import { Class } from '../loot-list/models/class.model';
import { StateService } from '../state/state.service';

type TmbShaCache = {
  date: string;
  sha: string;
};

/**
 * Process ThatsMyBis data.
 */
@Injectable({
  providedIn: 'root',
})
export class TmbService {
  private refresh$ = new BehaviorSubject<void>(undefined);
  raiders$: Observable<Raider[]> = this.refresh$.pipe(
    switchMap(() =>
      this.http.get('assets/tmb-data.json', {
        headers: new HttpHeaders({
          'Cache-Control':
            'no-cache, no-store, must-revalidate, post-check=0, pre-check=0',
          Pragma: 'no-cache',
          Expires: '0',
        }),
      })
    ),
    // Filter out alts and other characters in the system which do not belong to the main raid roster.
    map((tmbData: { data: Raider[], imported: string }) =>
      tmbData.data.filter((r) => r.is_alt === 0 && r.raid_group_id > 0)
    ),
    tap((raiders: Raider[]) => this.checkNewData(raiders)),
    map((raiders: Raider[]) => this.processRaiders(raiders)),
    // Finally, save the raiders onto the state
    tap((raiders) => this.state.setState({ raiders })),
    shareReplay(1)
  );
  dateImported$: Observable<Date> = this.refresh$.pipe(
    switchMap(() =>
      this.http.get('assets/tmb-data.json', {
        headers: new HttpHeaders({
          'Cache-Control':
            'no-cache, no-store, must-revalidate, post-check=0, pre-check=0',
          Pragma: 'no-cache',
          Expires: '0',
        }),
      })
    ),
    // Filter out alts and other characters in the system which do not belong to the main raid roster.
    map((tmbData: { data: Raider[], imported: string }) =>
      new Date(Date.parse(tmbData.imported))
    ),
  );

  constructor(
    private http: HttpClient,
    private cacheService: CacheService,
    private state: StateService
  ) { }

  getRaiders(): Observable<Raider[]> {
    return this.raiders$;
  }

  getByName(name: string): Observable<Raider> {
    return this.raiders$.pipe(
      map((raiders) =>
        raiders.find(
          (r) => r.name.toLocaleLowerCase() === name.toLocaleLowerCase()
        )
      )
    );
  }

  refresh() {
    this.refresh$.next();
  }

  private processRaiders(tmbData: Raider[]) {
    return tmbData.map((raider) => {
      raider.received = raider.received.map((ri) => {
        ri.pivot.received_at = ri.pivot.received_at
          ? new Date(ri.pivot.received_at)
          : ri.pivot.received_at;
        ri.pivot.created_at = ri.pivot.created_at
          ? new Date(ri.pivot.created_at)
          : ri.pivot.created_at;
        ri.pivot.updated_at = ri.pivot.updated_at
          ? new Date(ri.pivot.updated_at)
          : ri.pivot.updated_at;
        return ri;
      });
      return raider;
    });
  }

  /**
   * Compares the retrieved TMB data to our cached hash of the previous TMB data.
   * If they differ, it notifies the user that new data was loaded.
   * Cache the new hash.
   */

  private async checkNewData(raiders: Raider[]) {
    var newSha = await sha256(JSON.stringify(raiders));
    var cachedSha = await this.cacheService.get<TmbShaCache>('_tmbSha');
    var today = new Date();

    // Warn of stale data.
    if (cachedSha && newSha === cachedSha.sha) {
      var daysCached = Math.floor(
        (+today - +new Date(cachedSha.date)) / (1000 * 60 * 60 * 24)
      );
      if (
        // If the cache is ever 5+ days old, warn always
        daysCached > 4 ||
        // if today is thursday and the cache is 1+ days old (it must always be updated after tuesday)
        (today.getDay() == 4 && daysCached > 1)
      ) {
        toast({
          icon: 'warning',
          title: 'The TMB data may be out of date!',
          showConfirmButton: false,
          timer: 15000,
        });
      }
    }
    if (!cachedSha || newSha !== cachedSha.sha) {
      toast({
        icon: 'success',
        title: 'The TMB data was updated!',
        showConfirmButton: false,
        timer: 4000,
      });
      // Cache the new value
      await this.cacheService.set<TmbShaCache>('_tmbSha', {
        date: today.toISOString(),
        sha: newSha,
      });
    }
  }
}
