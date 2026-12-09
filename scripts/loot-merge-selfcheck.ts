/**
 * Runnable self-check for the loot-export merge. No framework:
 *   node scripts/loot-merge-selfcheck.ts
 */
import assert from 'node:assert';
import { mergeLootCsv, LOOT_CSV_HEADER } from '../src/app/tmb/loot-merge.ts';

const header = LOOT_CSV_HEADER;

// Two exports of the same night, overlapping, headers repeated, blank lines.
const input = [
  header,
  '2026-12-09,Goatlord,19019,0,aaa1',
  '2026-12-09,Bexy,22632,0,bbb2',
  '',
  header,
  '2026-12-09,Goatlord,19019,0,aaa1', // exact duplicate
  '2026-12-09,Nadzia,18563,1,ccc3',
  '2026-12-10,Goatlord,22632,0,ddd4',
].join('\r\n');

const result = mergeLootCsv(input);
assert.equal(result.parsedRows, 5, 'header lines and blanks ignored');
assert.equal(result.uniqueRows, 4, 'exact duplicate collapsed');
assert.equal(result.exactDuplicates, 1);
assert.equal(result.malformed, 0);
assert.equal(result.review.length, 0, 'no near-duplicates here');
assert.deepEqual(result.csv.split('\n'), [
  header,
  '2026-12-09,Bexy,22632,0,bbb2',
  '2026-12-09,Goatlord,19019,0,aaa1',
  '2026-12-09,Nadzia,18563,1,ccc3',
  '2026-12-10,Goatlord,22632,0,ddd4',
]);

// Same day/player/item, different checksum -> kept and flagged, never dropped.
const near = mergeLootCsv(
  [
    '2026-12-09,Goatlord,19019,0,aaa1',
    '2026-12-09,Goatlord,19019,0,zzz9',
  ].join('\n')
);
assert.equal(near.uniqueRows, 2, 'near duplicates are kept');
assert.equal(near.review.length, 1, 'and reported');
assert.equal(near.review[0].key, '2026-12-09|Goatlord|19019');

// Garbage lines are counted, not smuggled into the output.
const junk = mergeLootCsv(['not,a,valid,row', '2026-12-09,Bexy,22632,0,bbb2'].join('\n'));
assert.equal(junk.malformed, 1);
assert.equal(junk.uniqueRows, 1);

console.log('loot merge self-check passed');
