import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type Folded,
  matches,
  normalise,
  openFolded,
  wordsOf,
} from '../../../../client/studio/start/search.ts';

/** A folded rest with or without a hit in it. */
function rest(open: boolean, hit: boolean): Folded & { hit: boolean } {
  const marks = new Set<string>();
  return {
    open,
    hit,
    querySelector() {
      return this.hit ? {} : null;
    },
    hasAttribute: (name) => marks.has(name),
    setAttribute: (name) => void marks.add(name),
    removeAttribute: (name) => void marks.delete(name),
  };
}

test('a folded rest with a hit opens, and shuts again when the search is cleared', () => {
  const found = rest(false, true);
  const none = rest(false, false);
  openFolded([found, none], true);
  assert.equal(found.open, true);
  assert.equal(none.open, false);
  openFolded([found, none], false);
  assert.equal(found.open, false);
});

test('a rest the person had opened stays open, and one that lost its hit shuts', () => {
  const own = rest(true, true);
  openFolded([own], true);
  openFolded([own], false);
  assert.equal(own.open, true);
  const found = rest(false, true);
  openFolded([found], true);
  found.hit = false;
  openFolded([found], true);
  assert.equal(found.open, false);
});

test('case and accents do not matter', () => {
  assert.equal(normalise('Café ŻÓW'), 'cafe zow');
  assert.ok(matches('cafe', 'The Café page'));
  assert.ok(matches('CAFÉ', 'cafe'));
});

test('every typed word must be in the card, in any order', () => {
  const card = 'Pricing page pricing mui MUI Material screen Screen';
  assert.ok(matches('mui pricing', card));
  assert.ok(matches('pricing mui', card));
  assert.ok(!matches('mui checkout', card));
  assert.ok(matches('pric', card), 'a part of a word counts');
});

test('the kit name, the kit id and the kind are searchable words of a card', () => {
  const card = 'Shop shop Material UI mui screen Screen';
  assert.ok(matches('material', card));
  assert.ok(matches('mui', card));
  assert.ok(matches('screen', card));
  assert.ok(!matches('rework', card));
});

test('an empty or blank query matches everything', () => {
  assert.deepEqual(wordsOf('   '), []);
  assert.ok(matches('', 'anything'));
  assert.ok(matches('  ', ''));
  assert.deepEqual(wordsOf('  Two   words '), ['two', 'words']);
});
