// The table levels HTML asks for between the wrappers of a chain, and the wrappers HTML lets hold no
// button or link. Names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  outsideInteractive,
  withLevels,
  wrappedIn,
  wrappersOf,
} from '../../../../../src/compile/domain/front/react/trial/chains.ts';
import { ex, unit } from '../../../fixtures/react-trial.ts';

/** `name` in the chain `holders` of a kit whose names draw `tags`, with its levels. */
function leveled(holders: string[], name: string, tags: Record<string, string>) {
  const kit = Object.keys(tags).map((one) => unit(one));
  const drawn = new Map(Object.entries(tags));
  const chain = wrappersOf(holders.map((one) => unit(one)));
  return wrappedIn(withLevels(chain, name, drawn.get(name), kit, drawn), ex(`<${name} />`, [name]));
}

test('withLevels: a row wrapper right in a table wrapper gets the body between them (table > tr)', () => {
  const tags = { Grid: 'table', GridRow: 'tr', GridRowPick: 'td' };
  assert.deepEqual(leveled(['Grid', 'GridRow'], 'GridRowPick', tags), {
    example: ex('<Grid><tbody><GridRow><GridRowPick /></GridRow></tbody></Grid>', [
      'Grid',
      'GridRow',
      'GridRowPick',
    ]),
    chain: ['Grid', 'GridRow'],
  });
});

test('withLevels: a section right in its table stays, and the row between it and the cell is the component that draws one (table > thead)', () => {
  const tags = { Sheet: 'table', SheetHead: 'thead', SheetRow: 'tr', SheetHeadCell: 'th' };
  assert.deepEqual(leveled(['Sheet', 'SheetHead'], 'SheetHeadCell', tags), {
    example: ex('<Sheet><SheetHead><SheetRow><SheetHeadCell /></SheetRow></SheetHead></Sheet>', [
      'Sheet',
      'SheetHead',
      'SheetRow',
      'SheetHeadCell',
    ]),
    chain: ['Sheet', 'SheetHead', 'SheetRow'],
  });
});

test('withLevels: levels go under a wrapper that is no table part, and between more than one pair', () => {
  const tags = { Page: 'div', Deck: 'table', DeckCol: 'col', DeckLine: 'tr', DeckCell: 'td' };
  assert.equal(
    leveled(['Page', 'Deck'], 'DeckCol', tags).example.code,
    '<Page><Deck><colgroup><DeckCol /></colgroup></Deck></Page>',
  );
  // The cell is written in the table itself: its row is the kit's, in a bare body.
  assert.equal(
    leveled(['Deck'], 'DeckCell', tags).example.code,
    '<Deck><tbody><DeckLine><DeckCell /></DeckLine></tbody></Deck>',
  );
});

test('withLevels: a chain with nothing to put between stays as it is: no table part, or a tag not drawn yet', () => {
  assert.equal(
    leveled(['Note'], 'NoteCell', { Note: 'div', NoteCell: 'td' }).example.code,
    '<Note><NoteCell /></Note>',
  );
  assert.equal(
    leveled(['Grid'], 'GridRow', { Grid: 'table' }).example.code,
    '<Grid><GridRow /></Grid>',
  );
});

test('outsideInteractive: a button or link wrapper is left out around a button or a link only', () => {
  const chain = [unit('Bar'), unit('BarToggle')];
  const bar = new Map([
    ['Bar', 'div'],
    ['BarToggle', 'button'],
  ]);
  const names = (tag: string | undefined, tags: Map<string, string>): string[] =>
    outsideInteractive(chain, tag, tags).map((one) => one.name);
  assert.deepEqual(names('button', bar), ['Bar']);
  assert.deepEqual(names('a', bar), ['Bar']);
  assert.deepEqual(names('span', bar), ['Bar', 'BarToggle']);
  assert.deepEqual(names(undefined, bar), ['Bar', 'BarToggle']);
  assert.deepEqual(names('button', new Map([['Bar', 'a']])), ['BarToggle']);
});
