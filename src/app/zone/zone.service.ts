import { Injectable } from '@angular/core';
import isString from 'lodash-es/isString';
import uniqBy from 'lodash-es/uniqBy';
import { first, tap } from 'rxjs/operators';
import { ItemService } from '../tmb/item.service';
import { environment } from 'src/environments/environment';
import { CsvItem } from '../tmb/models/item.interface';
import { Zone } from './zone.interface';

/**
 * This ordering will sort the loot history for the same day.
 */
const _sourceOrdering: { [source: string]: number } = {
  Trash: 10,
  Recipes: 11,
  // TODO: add per-boss manual ordering as desired.
};

@Injectable({ providedIn: 'root' })
export class ZoneService {
  /**
   * Zones are derived from the item data, not hardcoded: WoW Forever's raid
   * list is discovered from imports (`Barrow Deeps`, `Hyjal Summit`, ...), so a
   * static list would silently drop new raids and keep dead ones.
   *
   * `zoneId` is the Wowhead zone id used for the external link. Only zones we
   * have mapped carry one; the template omits the link otherwise, because a
   * wrong id would deep-link into an unrelated zone.
   */
  private readonly wowheadZoneIds: { [instanceName: string]: number } = {};

  zones: Zone[] = [];

  constructor(itemService: ItemService) {
    itemService.allItems$
      .pipe(
        tap((items) => {
          // Only the current tier is offered for browsing; historical items
          // still resolve individually (receipts, search by id).
          const current = items.filter((i) =>
            environment.currentRaids.includes(i.instance_name)
          );
          const byInstance = uniqBy(current, (i) => i.instance_name);

          this.zones = byInstance
            .filter((i) => !!i.instance_name)
            .map((i) => ({
              zoneId: this.wowheadZoneIds[i.instance_name] || 0,
              name: i.instance_name,
              slug: this.slugify(i.instance_name),
              itemSources: uniqBy(
                current.filter(
                  (item) => item.instance_name === i.instance_name
                ),
                (item) => `${item.instance_name}${item.source_name}`
              )
                .map((item) => item.source_name)
                .filter((source) => !!source)
                .sort((a, b) => (_sourceOrdering[a] || 0) - (_sourceOrdering[b] || 0)),
            }))
            .sort((a, b) => a.name.localeCompare(b.name));
        }),
        first()
      )
      .subscribe();
  }

  private slugify(name: string): string {
    return name
      .toLowerCase()
      .replace(/['’.]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  getItemSource(item: CsvItem) {
    if (!item) {
      throw new Error(`Missing Item`);
    }
    const source = item.source_name;

    return source;
  }

  getItemZone(item: CsvItem) {
    if (!item) {
      throw new Error(`Missing Item`);
    }
    const zone = this.zones.find((z) => z.name === item.instance_name);

    return zone;
  }

  getZone(slugOrId: string | number): Zone {
    if (!slugOrId) {
      throw new Error(`Missing Slug or Id`);
    }
    let zone: Zone;
    if (!isNaN(parseInt(slugOrId as string))) {
      zone = this.zones.find((z) => z.zoneId === parseInt(slugOrId as string));
    } else if (isString(slugOrId)) {
      zone = this.zones.find((z) => z.slug === slugOrId);
      // Try by name
      if (!zone) {
        zone = this.zones.find((z) => z.name === slugOrId);
      }
    }

    return zone;
  }

  getSourceOrdering(source: string): number {
    return _sourceOrdering[source];
  }
}
