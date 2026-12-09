export const LOOT_CSV_HEADER = 'dateTime,character,itemID,offspec,id';

/** Quoted fields may contain commas; Gargul does not emit them, but be safe. */
function splitCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      cols.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current);
  return cols;
}

export interface LootMergeReview {
  key: string;
  rows: string[];
}

export interface LootMergeResult {
  csv: string;
  parsedRows: number;
  uniqueRows: number;
  exactDuplicates: number;
  malformed: number;
  /** Same day / character / item but different rows - needs a human. */
  review: LootMergeReview[];
}

/**
 * Merges any number of stacked Gargul TMB exports and removes duplicates.
 *
 * Gargul writes one row per award (`dateTime,character,itemID,offspec,id`) and
 * exports names at day granularity, so the same award recorded on two clients
 * can produce rows that differ only in the trailing checksum. Exact rows are
 * collapsed; rows that share day/character/item but differ otherwise are kept
 * and reported, because a repeatable item could legitimately appear twice.
 */
export function mergeLootCsv(input: string): LootMergeResult {
  const rows: string[] = [];
  let malformed = 0;

  for (const rawLine of input.replace(/\r/g, '').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.toLowerCase().startsWith('datetime,')) continue;

    const cols = splitCsvLine(line).map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.length !== 5 || !cols[0] || !cols[1] || !cols[2]) {
      malformed++;
      continue;
    }
    rows.push(cols.join(','));
  }

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const row of rows) {
    if (seen.has(row)) continue;
    seen.add(row);
    unique.push(row);
  }

  unique.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const groups = new Map<string, string[]>();
  for (const row of unique) {
    const [date, character, itemId] = row.split(',');
    const key = `${date}|${character}|${itemId}`;
    groups.set(key, [...(groups.get(key) || []), row]);
  }
  const review: LootMergeReview[] = [...groups.entries()]
    .filter(([, groupRows]) => groupRows.length > 1)
    .map(([key, groupRows]) => ({ key, rows: groupRows }))
    .sort((a, b) => a.key.localeCompare(b.key));

  return {
    csv: [LOOT_CSV_HEADER, ...unique].join('\n'),
    parsedRows: rows.length,
    uniqueRows: unique.length,
    exactDuplicates: rows.length - unique.length,
    malformed,
    review,
  };
}
