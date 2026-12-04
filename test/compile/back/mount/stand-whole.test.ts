// What the copy of an example the package's run held whole is: a part that draws nothing where it
// stands is drawn by the run inside the parts it stood in, so its copy stands in the copies of the
// same parts, named with it. An example the package drew alone keeps its copy alone. A part that
// stands alone and may be held by a part (`stand.holder`) is mounted alone, with its stand in that
// part beside; held whole there by the run, its copy stands in that part too. A part the copy stands
// in is given the input its class needs to start, as the run gave it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  element,
  input,
  irOf,
  noValues,
  slot,
} from '../../fixtures/ir.ts';

/** A component of its own tag that takes content, standing in `inside` when it is given. */
const holding = (name: string, tag: string, inside: string | null = null): IrComponent => {
  const made = component(name, {
    selector: tag,
    host: { tags: [tag], classes: [tag] },
    slots: CHILDREN,
    template: [element('div', `${tag}__body`, [slot()])],
  });
  return { ...made, stand: { ...made.stand, inside } };
};

/** A book whose pages stand in it; the book draws what each page shows. */
const BOOK = holding('Book', 'wd-book');
const PAGE = holding('Page', 'wd-page', 'Book');

/** The book as the run drew it with the page at rest standing in it. */
const STAND =
  '<wd-book><div class="wd-book__body"><span>Page</span><wd-page data-kv-scope="Page">Page</wd-page></div></wd-book>';

/** What the package drew of the page at rest: the whole stand, or its own element only. */
const drawnBy =
  (whole: boolean) =>
  (name: string, index: number): Drawn | undefined => {
    if (name !== 'Page' || index !== 0) return undefined;
    return whole
      ? { html: STAND, values: {}, whole: true }
      : { html: '<wd-page data-kv-scope="Page">Page</wd-page>', values: {} };
  };

const pageAtRest = (whole: boolean) => {
  const described = describeIr(irOf([BOOK, PAGE]), noValues, drawnBy(whole));
  const found = componentOf(described, 'Page').examples.find((one) => one.title === 'At rest');
  assert.ok(found, 'Page has an example at rest');
  return found;
};

test('a part the run held whole stands in the parts it stood in, in its copy too, named with it', () => {
  const atRest = pageAtRest(true);
  assert.equal(atRest.code, '<Book><Page>Page</Page></Book>');
  assert.deepEqual(atRest.imports, ['Page', 'Book']);
  // The run stood it in the same part, in the source's own markup.
  assert.match(atRest.mount.markup, /^<wd-book\b[^>]*><wd-page data-kv-scope="Page">/);
});

test('a part the package drew alone keeps its copy alone', () => {
  const atRest = pageAtRest(false);
  assert.equal(atRest.code, '<Page>Page</Page>');
  assert.deepEqual(atRest.imports, ['Page']);
});

/** A deck that may hold a card and a chip, each of which stands alone. */
const DECK = holding('Deck', 'wd-deck');
const mayBeHeld = (name: string, tag: string): IrComponent => {
  const made = holding(name, tag);
  return { ...made, stand: { ...made.stand, holder: 'Deck' } };
};
const CARD = mayBeHeld('Card', 'wd-card');
const CHIP = mayBeHeld('Chip', 'wd-chip');

/** The card as the run drew it in the deck, held whole; the chip as it drew it alone. */
const fromRun = (name: string, index: number): Drawn | undefined => {
  if (index !== 0) return undefined;
  if (name === 'Card')
    return { html: '<wd-deck><wd-card></wd-card></wd-deck>', values: {}, whole: true };
  return name === 'Chip' ? { html: '<wd-chip>Chip</wd-chip>', values: {} } : undefined;
};

const atRestOf = (name: string) => {
  const described = describeIr(irOf([DECK, CARD, CHIP]), noValues, fromRun);
  const found = componentOf(described, name).examples.find((one) => one.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
};

test('a part that may be held is mounted alone, with its stand in the part that may hold it beside', () => {
  const { mount } = atRestOf('Card');
  assert.match(mount.markup, /^<wd-card data-kv-scope="Card">/);
  assert.match(mount.held?.markup ?? '', /^<wd-deck\b[^>]*><wd-card data-kv-scope="Card">/);
  assert.deepEqual(
    mount.held?.imports.map(({ name }) => name),
    ['Card', 'Deck'],
  );
});

test('a part the run held whole in the part that may hold it stands in it, in its copy too', () => {
  const card = atRestOf('Card');
  assert.equal(card.code, '<Deck><Card>Card</Card></Deck>');
  assert.deepEqual(card.imports, ['Card', 'Deck']);
});

test('a part that may be held but drew alone keeps its copy alone', () => {
  const chip = atRestOf('Chip');
  assert.equal(chip.code, '<Chip>Chip</Chip>');
  assert.deepEqual(chip.imports, ['Chip']);
});

/** A grid whose class throws as it starts without its columns, and a cell that stands in it. */
const GRID = (() => {
  const made = component('Grid', {
    selector: 'wd-grid',
    host: { tags: ['wd-grid'], classes: ['wd-grid'] },
    props: [input('columns', 'number')],
    slots: CHILDREN,
    template: [element('div', 'wd-grid__body', [slot()])],
  });
  return { ...made, stand: { ...made.stand, starts: { columns: '1' } } };
})();
const CELL = holding('Cell', 'wd-cell', 'Grid');

test('a part held whole in a part that needs an input to start is written with that input on the part, in its copy as in the run', () => {
  const html = '<wd-grid><wd-cell data-kv-scope="Cell">Cell</wd-cell></wd-grid>';
  const held = (name: string, index: number): Drawn | undefined =>
    name === 'Cell' && index === 0 ? { html, values: {}, whole: true } : undefined;
  const described = describeIr(irOf([GRID, CELL]), noValues, held);
  const cell = componentOf(described, 'Cell').examples.find((one) => one.title === 'At rest');
  assert.ok(cell, 'Cell has an example at rest');
  assert.equal(cell.code, '<Grid columns={1}><Cell>Cell</Cell></Grid>');
  assert.match(cell.mount.markup, /^<wd-grid \[columns\]="1"><wd-cell data-kv-scope="Cell">/);
});
