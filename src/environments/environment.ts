// This file can be replaced during build by using the `fileReplacements` array.
// `ng build --prod` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  cache_bust: '18',
  logsGuildUrl:
    'https://classic.warcraftlogs.com/guild/rankings/798734/latest/',
  logsCharacterBaseUrl:
    'https://classic.warcraftlogs.com/character/us/nazgrim/',
  // Combined with the rolling attendance period, this detemines the "leniency rule" that allows for a number of absent/tardies
  forgiveness: 1,
  tmbBaseUrl: 'https://thatsmybis.com/26483/best-friends/',
  /**
   * Zones shown for browsing. Values MUST match the `instance_name` strings in
   * the TMB item-notes export exactly, or the zone silently disappears. Loot
   * for a raid only appears here once TMB knows the items (new tiers are
   * discovered from imports).
   */
  currentRaids: ['Barrow Deeps', 'Hyjal Summit', "Onyxia's Lair"],
};

/*
 * For easier debugging in development mode, you can import the following file
 * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
 *
 * This import should be commented out in production mode because it will have a negative impact
 * on performance if an error is thrown.
 */
import 'zone.js/plugins/zone-error'; // Included with Angular CLI.
