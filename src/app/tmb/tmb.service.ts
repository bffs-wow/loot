import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, shareReplay, switchMap, tap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import Swal from 'sweetalert2';
import { CacheService } from '../cache/cache.service';
import { sha256 } from '../util';
import { Raider, WishlistItem } from './models/tmb.interface';
import { ITEM_RESTRICTIONS } from './item-restrictions';
import { Class } from '../loot-list/models/class.model';
import { ItemService } from './item.service';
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
    map((raiders: Raider[]) => this.processAttendancePoints(raiders)),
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
    private state: StateService,
    private itemService: ItemService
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

  getItemRestrictions(itemId: string | number) {
    return ITEM_RESTRICTIONS[itemId];
  }

  /**
   * Throws errors into the console if the item is not valid for the provided class
   */
  validateItemRestrictions(
    itemId: string | number,
    cls: Class,
    opts?: {
      wishList?: WishlistItem[];
      quiet?: boolean;
    }
  ) {
    const errors: string[] = [];
    const restrictions = this.getItemRestrictions(itemId);
    // If there are no restrictions, just return
    if (!restrictions) {
      return errors;
    }
    // If there are any entries in the allowed classes array, then only those classes may list the item
    if (restrictions.allowedClasses?.length) {
      if (!restrictions.allowedClasses.includes(cls)) {
        const msg = `(${restrictions.ITEM_NAME} - ${itemId}) not in allowedClasses: ${cls}`;
        errors.push(msg);
        !opts?.quiet && console.error(msg);
      }
    }
    // If there are any entries in the restricted classes array, only those classes MAY NOT list the item
    if (restrictions.restrictedClasses?.length) {
      if (restrictions.restrictedClasses.includes(cls)) {
        const msg = `(${restrictions.ITEM_NAME} - ${itemId}) is in restrictedClasses: ${cls}`;
        errors.push(msg);
        !opts?.quiet && console.error(msg);
      }
    }
    // If a wishlist was provided, check that there aren't too many of this item on the list
    if (opts?.wishList) {
      const wishListItems = opts.wishList.filter((i) => i.item_id == itemId);
      if (wishListItems.length > restrictions.allowedRankings) {
        const msg = `(${restrictions.ITEM_NAME} - ${itemId}) too many items listed: ${wishListItems.length} > ${restrictions.allowedRankings}`;
        errors.push(msg);
        !opts?.quiet && console.error(msg);
      }
    }

    return errors;
  }

  /**
   * Normalise what the UI reads. Wishlist ranking no longer exists under
   * EPGP, so this only instantiates dates on received items.
   */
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

  private processAttendancePoints(raiders: Raider[]): Raider[] {
    const processedRaiders = raiders.map((raider) => {
      /**
       * attendance_percentage is provided by TMB. This is based on the raid credit the raider has been given over the configured period from TMB settings.
       * Each raid is worth a maximum of 1 point, which will be modified by the attendance percentage. For example, if I've attended 10 raids with 0.75%
       * attendance_percentage, my attendance_points would be 7.5.
       *
       * There is a maximum attendance points which can be different from the value provided by 100% attendance over the full period. This allows for
       * forgiveness of a certain number of absences or tardies. For example, `environment.forgiveness` value of 1.5 with a 10-week rolling period means
       * that a raider can miss 1 raid and be tardy for 1 raid before they fall behind, leaving the maximum attainable attendance_points to be 18.5
       * This maximum calculation takes place in state.service.ts
       */
      raider.attendance_points =
        Math.round((raider.attendance_percentage * raider.raid_count) / 0.5) *
        0.5;

      return raider;
    });
    const maxAttendeeRaider = processedRaiders.sort(
      (a, b) => b.attendance_points - a.attendance_points
    )[0];
    // Maximum attendance points are calculated by taking whichever raider has the most attendance points, and subtracting our forgiveness factor
    let maxAttendancePoints =
      maxAttendeeRaider.attendance_points - environment.forgiveness;
    // If the result is less than 0, peg it to 0
    if (maxAttendancePoints < 0) {
      maxAttendancePoints = 0;
    }
    // Save this calculated state globally
    this.state.setState({ maxAttendancePoints });

    // Finally, peg any raiders over the max, down to the max
    return processedRaiders.map((raider) => {
      if (raider.attendance_points > maxAttendancePoints) {
        raider.attendance_points = maxAttendancePoints;
      }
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
        Swal.fire({
          position: 'top-end',
          toast: true,
          icon: 'warning',
          title: 'The TMB data may be out of date!',
          showConfirmButton: true,
          timer: 15000,
        });
      }
    }
    if (!cachedSha || newSha !== cachedSha.sha) {
      Swal.fire({
        position: 'top-end',
        toast: true,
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
