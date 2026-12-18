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

// Five columns that are not a valid award row are flagged; shorter chatter is ignored.
const junk = mergeLootCsv(
  ['not-a-date,Someone,123,0,abc', 'just chatter, with, commas', '2026-12-09,Bexy,22632,0,bbb2'].join('\n')
);
assert.equal(junk.malformed, 1, '5-col invalid row counted as malformed');
assert.equal(junk.ignored, 1, 'chatter ignored');
assert.equal(junk.uniqueRows, 1);

// Discord paste: message headers, code fences, blank lines, invisible chars.
const discordPaste = [
  'omo dru:crown: — 11:00 PM',
  'dateTime,character,itemID,offspec,id',
  '2026-12-17,_disenchanted,278932,0,25622688051303814311',
  '2026-12-17,Omo Dru,278947,0,45052218157903481200',
  'No Brains:crown: — 11:03 PM',
  'dateTime,character,itemID,offspec,id',
  '2026-12-17,No Brains,278934,0,20880137892681908037',
  '```',
  '',
  'Apple (Pi):crown: — 11:05 PM',
  '2026-12-17,Apple\u00a0Pi,278992,0,26120957142740729102',
].join('\n');
const pasted = mergeLootCsv(discordPaste);
assert.equal(pasted.parsedRows, 4, 'data rows survive Discord chatter');
assert.equal(pasted.ignored, 4, 'author lines and code fence ignored');
assert.equal(pasted.malformed, 0, 'chatter is not reported as malformed');
assert.ok(
  pasted.csv.includes('2026-12-17,Apple Pi,278992,0,26120957142740729102'),
  'non-breaking space normalised in character name'
);

console.log('loot merge self-check passed');
