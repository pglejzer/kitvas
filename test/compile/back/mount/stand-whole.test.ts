// What the copy of an example the package's run held whole is: a part that draws nothing where it
// stands is drawn by the run inside the parts it stood in, so its copy stands in the copies of the
// same parts, named with it. An example the package drew alone keeps its copy alone. A part that
// stands alone and may be held by a part (`stand.holder`) is mounted alone, with its stand in that
// part beside; held whole there by the run, its copy stands in that part too. A part the copy stands
// in is given the input its class needs to start, as the run gave it, as the part itself is, and the
// one it stands in first the input that shows it.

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

test('a part held whole that needs an input to start is given it in its copy as in the run, as the part around it reads it', () => {
  const pick = holding('Pick', 'wd-pick', 'Book');
  const PICK = {
    ...pick,
    props: [input('choice', 'unknown')],
    stand: {
      ...pick.stand,
      gives: { choice: [' [choice]="', '"'] as [string, string] },
      starts: { choice: "'a'" },
    },
  };
  const held = (name: string, index: number): Drawn | undefined =>
    name === 'Pick' && index === 0
      ? { html: '<wd-book><wd-pick></wd-pick></wd-book>', values: {}, whole: true }
      : undefined;
  const described = describeIr(irOf([BOOK, PICK]), noValues, held);
  const found = componentOf(described, 'Pick').examples.find((one) => one.title === 'At rest');
  // Failed while only the run's pick had its choice: the book picked it there, and none in the copy.
  assert.equal(found?.code, `<Book><Pick choice={'a'}>Pick</Pick></Book>`);
  assert.match(found?.mount.markup ?? '', /^<wd-book\b[^>]*><wd-pick \[choice\]="'a'"/);
});

/** A nav whose class needs the panel its input takes, and a link that stands in the nav. */
const NAV = (() => {
  const made = component('Nav', {
    selector: 'wd-nav',
    host: { tags: ['wd-nav'], classes: ['wd-nav'] },
    props: [input('panel', 'unknown')],
    slots: CHILDREN,
    template: [element('div', 'wd-nav__links', [slot()])],
  });
  return { ...made, stand: { ...made.stand, refers: { panel: 'NavPanel' } } };
})();
const NAV_PANEL = holding('NavPanel', 'wd-nav-panel');
const NAV_LINK = holding('NavLink', 'wd-nav-link', 'Nav');

test('a part held whole in a part whose input takes a component stands there with that component beside, given to the input, in its copy as in the run', () => {
  const html =
    '<wd-nav><div class="wd-nav__links"><wd-nav-link data-kv-scope="NavLink">Nav link</wd-nav-link></div></wd-nav>';
  const held = (name: string, index: number): Drawn | undefined =>
    name === 'NavLink' && index === 0 ? { html, values: {}, whole: true } : undefined;
  const described = describeIr(irOf([NAV, NAV_PANEL, NAV_LINK]), noValues, held);
  const link = componentOf(described, 'NavLink').examples.find((one) => one.title === 'At rest');
  assert.ok(link, 'NavLink has an example at rest');
  assert.equal(link.code, '<Nav panel={NavPanel}><NavLink>Nav link</NavLink></Nav><NavPanel />');
  assert.deepEqual(link.imports, ['NavLink', 'Nav', 'NavPanel']);
  assert.match(
    link.mount.markup,
    /^<wd-nav \[panel\]="kvNavPanel"><wd-nav-link data-kv-scope="NavLink">[\s\S]*<wd-nav-panel #kvNavPanel><\/wd-nav-panel>$/,
  );
});

/** A drawer that takes content and, before it, the side part its selection asks for. */
const DRAWER = component('Drawer', {
  selector: 'wd-drawer',
  host: { tags: ['wd-drawer'], classes: ['wd-drawer'] },
  slots: [...CHILDREN, { name: 'side', select: 'wd-shelf, wd-side' }],
  template: [slot('side'), element('div', 'wd-drawer__body', [slot()])],
});
const SIDE = holding('Side', 'wd-side', 'Drawer');

test('a part held whole in a part whose named slot asks for it stands in that slot, in its copy as in the run', () => {
  const html =
    '<wd-drawer><wd-side data-kv-scope="Side">Side</wd-side><div class="wd-drawer__body"></div></wd-drawer>';
  const held = (name: string, index: number): Drawn | undefined =>
    name === 'Side' && index === 0 ? { html, values: {}, whole: true } : undefined;
  const described = describeIr(irOf([DRAWER, SIDE]), noValues, held);
  const side = componentOf(described, 'Side').examples.find((one) => one.title === 'At rest');
  assert.ok(side, 'Side has an example at rest');
  assert.equal(side.code, '<Drawer side={<Side>Side</Side>} />');
});

/** A panel whose lazy content, on a template, shows only once the panel is expanded. */
const PANEL = { ...holding('Panel', 'wd-panel'), props: [input('expanded', 'boolean', 'false')] };
const LAZY_PART = holding('Lazy', 'wd-lazy', 'Panel');
const LAZY = {
  ...LAZY_PART,
  stand: { ...LAZY_PART.stand, template: true as const, shownWhen: 'expanded' },
};

// Failed while the copy stood in its parent with nothing given: the panel stayed closed there and
// drew nothing of what the run drew open.
test('a part its parent shows once an input is true stands in that parent given the input, as the run stood it', () => {
  const lazy = (name: string, index: number): Drawn | undefined =>
    name === 'Lazy' && index === 0
      ? {
          html: '<wd-panel><div data-kv-scope="Lazy">Lazy</div></wd-panel>',
          values: {},
          whole: true,
        }
      : undefined;
  const described = describeIr(irOf([PANEL, LAZY]), noValues, lazy);
  const found = componentOf(described, 'Lazy').examples.find((one) => one.title === 'At rest');
  assert.equal(found?.code, '<Panel expanded><Lazy>Lazy</Lazy></Panel>');
});
