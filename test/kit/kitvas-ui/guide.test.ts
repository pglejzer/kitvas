import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isHotkey,
  marksOf,
  matchLabel,
  rankGroups,
  stepAt,
} from '../../../kits/kitvas-ui/tsx/shared/guide/guide.ts';

const KEYS = { key: 'k', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

test('a label is matched by its start, a word start, letters inside, then by letters apart', () => {
  assert.deepEqual(matchLabel('Open invoice', 'op'), { score: 0, at: [0, 1] });
  assert.deepEqual(matchLabel('Send invoice', 'inv'), { score: 1, at: [5, 6, 7] });
  assert.deepEqual(matchLabel('Reinvite', 'inv'), { score: 2, at: [2, 3, 4] });
  assert.deepEqual(matchLabel('Open invoice', 'ei'), { score: 3, at: [2, 5] });
  assert.equal(matchLabel('Open invoice', 'zz'), null);
});

test('an empty query matches everything with nothing marked, and case does not matter', () => {
  assert.deepEqual(matchLabel('Open', '  '), { score: 0, at: [] });
  assert.deepEqual(matchLabel('OPEN', 'op'), { score: 0, at: [0, 1] });
});

test('the extra words find an item last and mark nothing', () => {
  assert.deepEqual(matchLabel('Sign out', 'logout', 'log out leave'), null);
  assert.deepEqual(matchLabel('Sign out', 'leave', 'log out leave'), { score: 4, at: [] });
});

const GROUPS = [
  {
    label: 'Pages',
    items: [
      { id: 'a', label: 'Reinvite a guest' },
      { id: 'b', label: 'Invoices' },
    ],
  },
  {
    label: 'Actions',
    items: [
      { id: 'c', label: 'New invoice' },
      { id: 'd', label: 'Invite team', words: 'invoice' },
    ],
  },
  { label: 'Help', items: [{ id: 'e', label: 'Shortcuts' }] },
];

test('the best match comes first, in its group, and groups follow their best item', () => {
  const ranked = rankGroups(GROUPS, 'inv');
  assert.deepEqual(
    ranked.map((group) => [group.label, group.entries.map((entry) => entry.item.id)]),
    [
      ['Pages', ['b', 'a']],
      ['Actions', ['d', 'c']],
    ],
  );
});

test('an empty query keeps every group and item in order', () => {
  const ranked = rankGroups(GROUPS, '');
  assert.deepEqual(
    ranked.map((group) => group.entries.map((entry) => entry.item.id)),
    [['a', 'b'], ['c', 'd'], ['e']],
  );
});

test('a label is cut into runs, the matched letters apart', () => {
  assert.deepEqual(marksOf('Open invoice', [0, 1, 5]), [
    { text: 'Op', hit: true, start: 0 },
    { text: 'en ', hit: false, start: 2 },
    { text: 'i', hit: true, start: 5 },
    { text: 'nvoice', hit: false, start: 6 },
  ]);
  assert.deepEqual(marksOf('Open', []), [{ text: 'Open', hit: false, start: 0 }]);
});

test('the next step skips targets that are missing and says -1 at the end', () => {
  const found = [true, false, false, true, true];
  assert.equal(stepAt(found, 1, 1), 3);
  assert.equal(stepAt(found, 2, -1), 0);
  assert.equal(stepAt(found, 5, 1), -1);
  assert.equal(stepAt([true, false], 1, -1), 0);
  assert.equal(stepAt([false, false], 0, 1), -1);
});

test('mod is Cmd on a Mac and Ctrl elsewhere, and a plain key refuses a modifier', () => {
  assert.equal(isHotkey('mod+k', { ...KEYS, metaKey: true }, true), true);
  assert.equal(isHotkey('mod+k', { ...KEYS, ctrlKey: true }, true), false);
  assert.equal(isHotkey('mod+k', { ...KEYS, ctrlKey: true }, false), true);
  assert.equal(isHotkey('mod+k', { ...KEYS, ctrlKey: true, key: 'K' }, false), true);
  assert.equal(isHotkey('mod+k', KEYS, false), false);
  assert.equal(isHotkey('/', { ...KEYS, key: '/' }, false), true);
  assert.equal(isHotkey('/', { ...KEYS, key: '/', ctrlKey: true }, false), false);
  assert.equal(isHotkey('mod+shift+p', { ...KEYS, key: 'p', ctrlKey: true }, false), false);
});
