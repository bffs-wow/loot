export interface Zone {
  /** Wowhead zone id; 0 when the zone is not mapped (link is then omitted). */
  zoneId: number;
  name: string;
  slug: string;
  itemSources: string[];
}
