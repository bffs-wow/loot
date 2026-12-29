export enum Class {
  Unknown = 'Unknown',
  Warrior = 'Warrior',
  Priest = 'Priest',
  Warlock = 'Warlock',
  Rogue = 'Rogue',
  Shaman = 'Shaman',
  Druid = 'Druid',
  Hunter = 'Hunter',
  Mage = 'Mage',
  Monk = 'Monk',
  Paladin = 'Paladin',
  DeathKnight = 'Death Knight',
}

export function parseClass(val: string) {
  switch (val) {
    case Class.Druid:
      return Class.Druid;
    case Class.Hunter:
      return Class.Hunter;
    case Class.Mage:
      return Class.Mage;
    case Class.Monk:
      return Class.Monk;
    case Class.Paladin:
      return Class.Paladin;
    case Class.Priest:
      return Class.Priest;
    case Class.Rogue:
      return Class.Rogue;
    case Class.Shaman:
      return Class.Shaman;
    case Class.Warlock:
      return Class.Warlock;
    case Class.Warrior:
      return Class.Warrior;
    case Class.DeathKnight:
      return Class.DeathKnight;
    default:
      return Class.Unknown;
  }
}

/**
 * Classes that exist on the current server, in display order. Death Knight and
 * Monk are intentionally absent: they do not exist in the Forever ruleset.
 */
export const FOREVER_CLASS_ORDER: Class[] = [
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
