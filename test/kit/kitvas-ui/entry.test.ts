import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addTags,
  cleanCode,
  formatSize,
  matchesAccept,
  middleCut,
  resolveTag,
  sortFiles,
  splitTags,
} from '../../../kits/kitvas-ui/tsx/shared/entry/entry.ts';

const CITIES = [
  { value: 'wro', label: 'Wroclaw' },
  { value: 'gdn', label: 'Gdansk' },
];

test('a size is told in kB under a megabyte and in MB above it', () => {
  assert.equal(formatSize(0), '0 kB');
  assert.equal(formatSize(400), '1 kB');
  assert.equal(formatSize(48_200), '49 kB');
  assert.equal(formatSize(2_450_000), '2.5 MB');
});

test('a long name is cut in its middle and keeps its extension', () => {
  assert.equal(middleCut('plan.pdf'), 'plan.pdf');
  const cut = middleCut('quarterly-report-for-the-board-final-version-3.pdf');
  assert.equal(cut.length, 32);
  assert.ok(cut.startsWith('quarterly-report'));
  assert.ok(cut.endsWith('.pdf'));
  assert.ok(cut.includes('\u2026'));
});

test('accept lists match by extension, by kind and by type', () => {
  const photo = { name: 'Beach.JPG', size: 1, type: 'image/jpeg' };
  assert.equal(matchesAccept(photo, undefined), true);
  assert.equal(matchesAccept(photo, '.jpg, .png'), true);
  assert.equal(matchesAccept(photo, 'image/*'), true);
  assert.equal(matchesAccept(photo, 'image/jpeg'), true);
  assert.equal(matchesAccept(photo, 'application/pdf,.doc'), false);
});

test('files are split into kept and refused with the reason', () => {
  const files = [
    { name: 'a.png', size: 100, type: 'image/png' },
    { name: 'b.png', size: 9000, type: 'image/png' },
    { name: 'c.txt', size: 10, type: 'text/plain' },
  ];
  const { kept, refused } = sortFiles(files, 'image/*', 1000);
  assert.deepEqual(
    kept.map((file) => file.name),
    ['a.png'],
  );
  assert.deepEqual(refused, [
    { name: 'b.png', reason: 'size' },
    { name: 'c.txt', reason: 'type' },
  ]);
});

test('a code keeps only its digits or its letters, upper case, and at most its length', () => {
  assert.equal(cleanCode('123 456-789', 'digits', 6), '123456');
  assert.equal(cleanCode('a1b-c2d', 'digits', 6), '12');
  assert.equal(cleanCode('ab-c1d', 'letters', 3), 'ABC');
});

test('a text splits at commas and line breaks into trimmed pieces', () => {
  assert.deepEqual(splitTags(' a, b ,, c\nd '), ['a', 'b', 'c', 'd']);
  assert.deepEqual(splitTags('   '), []);
});

test('a tag stands for the option it names, or for the text when any text is allowed', () => {
  assert.equal(resolveTag('gdansk', CITIES, true), 'gdn');
  assert.equal(resolveTag('wro', CITIES, true), 'wro');
  assert.equal(resolveTag('Opole', CITIES, true), null);
  assert.equal(resolveTag(' Opole ', CITIES, false), 'Opole');
  assert.equal(resolveTag('  ', undefined, false), null);
});

test('tags are added once, in any case, up to the maximum', () => {
  const free = { onlyOptions: false };
  assert.deepEqual(addTags(['red'], ['Red', 'blue', 'blue', 'green'], free), [
    'red',
    'blue',
    'green',
  ]);
  assert.deepEqual(addTags(['red'], ['blue', 'green'], { ...free, max: 2 }), ['red', 'blue']);
  assert.deepEqual(addTags([], ['Gdansk', 'Opole'], { options: CITIES, onlyOptions: true }), [
    'gdn',
  ]);
});
