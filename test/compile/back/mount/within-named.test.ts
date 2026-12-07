// A part that only a view's code draws (`stand.within`) is mounted as that view's example. A view
// whose own view draws nothing but the template its user gives by a reference name (`stand.named`)
// is given that template in its own example, its name as text in the parts the element around the
// outlet holds; the part is held in the view with the same template, or the view draws its parts
// empty. Held so, the run holds it whole there, and its copy stands within that view as the run
// held it. The components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { IrComponent, IrNode } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  component,
  componentOf,
  element,
  input,
  irOf,
  noValues,
  prop,
  when,
} from '../../fixtures/ir.ts';

/** Where a view draws the template given in its slot `slot`. */
const outletOf = (slot: string): IrNode => ({
  kind: 'outlet',
  expr: { kind: 'read', from: 'slot', name: slot },
});

/** A view of its own tag that draws the template named `named` inside `around`. */
const viewOf = (name: string, tag: string, named: string, around: (outlet: IrNode) => IrNode) => {
  const slot = `${named}Template`;
  const made = component(name, {
    selector: tag,
    host: { tags: [tag], classes: [tag] },
    slots: [{ name: slot, select: null, template: named }],
    template: [around(outletOf(slot))],
  });
  return { ...made, stand: { ...made.stand, named } };
};

/** A part only `view`'s code draws. */
const drawnIn = (name: string, view: string): IrComponent => {
  const made = component(name, { host: { tags: ['div'], classes: [`wd-${name.toLowerCase()}`] } });
  return { ...made, stand: { ...made.stand, within: view } };
};

/** A sheet that draws its head template in a table head, and its scrolling view. */
const SHEET = viewOf('Sheet', 'wd-sheet', 'head', (outlet) =>
  element('table', 'wd-sheet__table', [element('thead', 'wd-sheet__head', [outlet])]),
);
const SHEET_VIEW = drawnIn('SheetView', 'Sheet');
/** A roll that draws its item template in a list, and its strip. */
const ROLL = viewOf('Roll', 'wd-roll', 'item', (outlet) =>
  element('ul', 'wd-roll__list', [outlet]),
);
const ROLL_STRIP = drawnIn('RollStrip', 'Roll');

/** A ledger that draws its row template in a table body, and its scroller once it scrolls. */
const LEDGER_SHAPE = viewOf('Ledger', 'wd-ledger', 'row', (outlet) =>
  element('table', 'wd-ledger__table', [element('tbody', 'wd-ledger__body', [outlet])]),
);
const LEDGER: IrComponent = {
  ...LEDGER_SHAPE,
  props: [input('scrolling', 'boolean', 'false')],
  // The source's markup binds the input by its name, as a stand made with the prop gives it.
  stand: { ...LEDGER_SHAPE.stand, gives: { scrolling: [' [scrolling]="', '"'] } },
  template: [
    when(prop('scrolling'), [
      {
        kind: 'component',
        name: 'LedgerScroll',
        tag: 'div',
        attributes: {},
        bound: [],
        listeners: [],
        children: [],
      },
    ]),
    ...LEDGER_SHAPE.template,
  ],
};
const LEDGER_SCROLL = drawnIn('LedgerScroll', 'Ledger');

const PACKAGE = [SHEET, SHEET_VIEW, ROLL, ROLL_STRIP, LEDGER, LEDGER_SCROLL];

/** The first example of `name`, with what the run drew of each component's first (`drawn`). */
function first(name: string, drawn?: Drawn): CompiledExample {
  const of = (one: string, index: number): Drawn | undefined =>
    one === name && index === 0 ? drawn : undefined;
  const [found] = componentOf(describeIr(irOf(PACKAGE), noValues, of), name).examples;
  assert.ok(found, `${name} has an example`);
  return found;
}

/** What the run drew of a part it held whole in its view, as `held` gave it. */
const HELD: Drawn = { html: '<wd-roll></wd-roll>', values: {}, whole: true, held: true };

// Failed while the part was held in a bare view, `<wd-sheet></wd-sheet>`: the view's own example
// drew its head from the template given, the part's drew its tables empty, with no area to compare.
test('a part held in a view that draws a named template is held with that template, as the view own example is', () => {
  for (const [view, part, named] of [
    ['Sheet', 'SheetView', 'head'],
    ['Roll', 'RollStrip', 'item'],
  ] as const) {
    const own = first(view).mount.markup;
    assert.match(own, new RegExp(`<ng-template #${named}>`));
    // The view's own example, no root marked: the run finds the part in what it drew.
    assert.equal(
      first(part).mount.markup,
      own.replace(` data-kv-scope="${view}"`, () => ''),
    );
  }
});

test('held so in its view, the part is held whole there: its mount holds that stand as the one the run holds it in', () => {
  for (const part of ['RollStrip', 'LedgerScroll']) {
    const { mount } = first(part);
    assert.deepEqual(mount.held, { markup: mount.markup, imports: mount.imports });
  }
  // The input that shows the part is set on the view, as the view's code tests it.
  assert.match(
    first('LedgerScroll').mount.markup,
    /^<wd-ledger \[scrolling\]="true"><ng-template #row>/,
  );
});

// Failed while the copy of a part the run held within its view stood alone: the original was the
// view with the part, and the copy alone drew nothing where it stood.
test('the copy of a part the run held within a view stands within that view, with the same template and inputs, as the run held it', () => {
  const roll = first('Roll');
  const strip = first('RollStrip', HELD);
  assert.equal(strip.code, roll.code);
  assert.deepEqual(strip.imports, roll.imports);
  const ledger = first('Ledger');
  const scroll = first('LedgerScroll', HELD);
  assert.equal(
    scroll.code,
    ledger.code.replace('<Ledger', () => '<Ledger scrolling'),
  );
  assert.deepEqual(scroll.imports, ledger.imports);
});

test('a part the run drew alone in its view keeps its copy alone', () => {
  const alone: Drawn = { html: '<div data-kv-scope="RollStrip"></div>', values: {} };
  assert.equal(first('RollStrip', alone).code, '<RollStrip />');
});
