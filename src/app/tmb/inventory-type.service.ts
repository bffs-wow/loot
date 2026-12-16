import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError, shareReplay } from 'rxjs/operators';

/**
 * Loads inventory_type from the TMB export (tmb-data.json).
 * The export contains both received and wishlist items with their inventory_type.
 * This provides a best-effort lookup; items not in the export will return undefined.
 */
@Injectable({ providedIn: 'root' })
export class InventoryTypeService {
  private readonly inventoryTypeMap$ = this.http
    .get<{ data: any[] }>('assets/tmb-data.json', {
      headers: { 'Cache-Control': 'no-cache, no-store' },
    })
    .pipe(
      catchError(() => of({ data: [] })),
      map((response) => {
        const map = new Map<number, number>();
        // Both received and wishlist items are in data[].item_id and data[].inventory_type
        for (const entry of response.data || []) {
          if (entry.item_id && entry.inventory_type !== undefined) {
            map.set(entry.item_id, entry.inventory_type);
          }
        }
        return map;
      }),
      shareReplay(1)
    );

  constructor(private http: HttpClient) {}

  getInventoryType(itemId: number): Observable<number | undefined> {
    return this.inventoryTypeMap$.pipe(
      map((map) => map.get(itemId))
    );
  }

  getAll(): Observable<Map<number, number>> {
    return this.inventoryTypeMap$;
  }
}
