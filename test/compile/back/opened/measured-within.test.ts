// What the package's code puts on an inner element of a part, where a parent draws that part (a
// watcher that marks the element while focus stands inside it, once the parent is drawn). The
// part's copy draws it only inside that parent: the parent's copy names itself to the part. The
// inner element is found in the parent's drawing by its tag and its own static classes, when no
// other element of the part's template has them: never by the order of the elements, so what no
// template draws (an element the parent's code inserts, what the part's class builds) pairs with
// nothing. Measured in every example of the parent; never a class the element's own binding decides.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import type { IrComponent, IrNode } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  classOn,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  member,
  noValues,
  open,
  prop,
  text,
  when,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** A part a template draws as `tag`, given nothing. */
const partNode = (name: string, tag: string): IrNode => ({
  kind: 'component',
  name,
  tag,
  attributes: {},
  bound: [],
  listeners: [],
  children: [],
});

/** Where the node a member of the class holds is drawn, and that member's entry. */
const built = (name: string): IrNode => ({ kind: 'outlet', expr: open(name) });
const builds = (name: string): IrComponent['open'][number] =>
  member(name, 'text', true, { source: `${name} = null` });

/** What the package drew of each example, by component and index. */
const drawnBy =
  (list: Record<string, (string | undefined)[]>) =>
  (name: string, index: number): Drawn | undefined => {
    const html = list[name]?.[index];
    return html === undefined ? undefined : { html: `${html}\n`, values: {} };
  };

function titled(compiled: Compiled, name: string, title: string): CompiledExample {
  const found = componentOf(compiled, name).examples.find((one) => one.title === title);
  assert.ok(found, `${name} has an example "${title}"`);
  return found;
}

/** A board: a header its class builds, then its body. A part others draw, and one of its own. */
const BOARD = component('Board', {
  selector: 'wd-board',
  host: { tags: ['wd-board'], classes: ['wd-board'] },
  template: [built('_header'), element('div', 'wd-board__body', [text('May')])],
  open: [builds('_header')],
});

/** A pane: a dialog holding a board, then the actions its class builds. */
const PANE = component('Pane', {
  selector: 'wd-pane',
  host: { tags: ['wd-pane'], classes: ['wd-pane'] },
  template: [element('div', 'wd-pane__dialog', [partNode('Board', 'wd-board'), built('_actions')])],
  open: [builds('_actions')],
});

/** A picker its trigger opens: open, it draws a pane. */
const PICKER = component('Picker', {
  selector: 'wd-picker',
  host: { tags: ['wd-picker'], classes: ['wd-picker'] },
  props: [input('open', 'boolean', 'false')],
  template: [when(prop('open'), [partNode('Pane', 'wd-pane')])],
  styles: ['wd-picker { display: none; }'],
  stand: {
    from: ENTRY,
    opens: ['<wd-picker'],
    gives: {},
    inside: null,
    trigger: { name: 'PickerToggle', input: 'for' },
  },
});

/** An element the pane's code inserts around its dialog, which no template draws. */
const ANCHOR = '<div tabindex="0" class="wd-anchor" aria-hidden="true"></div>';
/** The header the board's class builds. */
const HEADER = '<div class="wd-board-header">May 2026</div>';

/**
 * The pane as the package drew it, its first element marked as `name`: the pane's code put
 * anchors around the dialog, and the board's body holds the mark the package's code put on it.
 */
const paneDrawn = (name: string): string =>
  `<wd-pane ${SCOPE_MARK}="${name}" class="wd-pane">${ANCHOR}<div class="wd-pane__dialog"><wd-board class="wd-board">${HEADER}<div class="wd-board__body wd-board__body--lit">May</div></wd-board></div>${ANCHOR}</wd-pane>`;

/** The pane alone, in its own example, and the picker opened; the board alone, unmarked. */
const COMPILED = describeIr(
  irOf([PICKER, PANE, BOARD]),
  noValues,
  drawnBy({
    Pane: [paneDrawn('Pane')],
    Picker: [undefined, paneDrawn('Picker')],
    Board: [
      `<wd-board ${SCOPE_MARK}="Board" class="wd-board">${HEADER}<div class="wd-board__body">May</div></wd-board>`,
    ],
  }),
);

test("inside the parent that draws it, a part's copy holds what the package's code put on its inner element, wherever that parent stands", async () => {
  // Neither the anchors nor the header: the copy draws no element of either, and the board's body
  // is paired by what it is, past both.
  const expected =
    '<wd-pane class="wd-pane"><div class="wd-pane__dialog"><wd-board class="wd-board"><div class="wd-board__body wd-board__body--lit">May</div></wd-board></div></wd-pane>';
  // The pane's own example, then the picker opened: its open state draws the pane, which names
  // itself to the board.
  for (const [name, title] of [
    ['Pane', 'At rest'],
    ['Picker', 'open'],
  ] as const) {
    const copy = await drawCopy(COMPILED, name, titled(COMPILED, name, title));
    assert.ok(sameMarkup(copy, expected), `${name}\ncopy:     ${copy}\nexpected: ${expected}`);
  }
});

test('the part standing alone draws as it does without a parent', async () => {
  const alone = await drawCopy(COMPILED, 'Board', titled(COMPILED, 'Board', 'At rest'));
  const expected = '<wd-board class="wd-board"><div class="wd-board__body">May</div></wd-board>';
  assert.ok(sameMarkup(alone, expected), `copy:     ${alone}\nexpected: ${expected}`);
});

test('an inner element whose tag and classes another element of its template has, or a class its own binding decides, takes nothing from the parent', async () => {
  // Two cells of one tag and one class: the package marked the first, which only the order would
  // tell. The end's class is the binding's, which reads a member the copy's behaviour answers.
  const strip = component('Strip', {
    selector: 'wd-strip',
    host: { tags: ['wd-strip'], classes: ['wd-strip'] },
    template: [
      element('span', 'wd-strip__cell', [text('One')]),
      element('span', 'wd-strip__cell', [text('Two')]),
      element('span', 'wd-strip__end', [text('End')], {
        bound: [classOn('wd-strip__end--shown', open('_shown'))],
      }),
    ],
    open: [
      member('_shown', 'class', true, { sets: 'wd-strip__end--shown', source: '_shown = false' }),
    ],
    exported: false,
  });
  const tray = component('Tray', {
    selector: 'wd-tray',
    host: { tags: ['wd-tray'], classes: ['wd-tray'] },
    template: [partNode('Strip', 'wd-strip')],
  });
  const drawn = `<wd-tray ${SCOPE_MARK}="Tray" class="wd-tray"><wd-strip class="wd-strip"><span class="wd-strip__cell wd-strip__cell--lit">One</span><span class="wd-strip__cell">Two</span><span class="wd-strip__end wd-strip__end--shown">End</span></wd-strip></wd-tray>`;
  const compiled = describeIr(irOf([tray, strip]), noValues, drawnBy({ Tray: [drawn] }));
  const copy = await drawCopy(compiled, 'Tray', titled(compiled, 'Tray', 'At rest'));
  const expected =
    '<wd-tray class="wd-tray"><wd-strip class="wd-strip"><span class="wd-strip__cell">One</span><span class="wd-strip__cell">Two</span><span class="wd-strip__end">End</span></wd-strip></wd-tray>';
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
});

test('a parent that draws the part in only some of its examples hands it nothing', async () => {
  // A rack draws the board only while it is wide: its example at rest measured no board.
  const rack = component('Rack', {
    selector: 'wd-rack',
    host: { tags: ['wd-rack'], classes: ['wd-rack'] },
    props: [input('wide', 'boolean', 'false')],
    template: [when(prop('wide'), [partNode('Board', 'wd-board')])],
  });
  const mark = `${SCOPE_MARK}="Rack"`;
  const compiled = describeIr(
    irOf([rack, BOARD]),
    noValues,
    drawnBy({
      Rack: [
        `<wd-rack ${mark} class="wd-rack"></wd-rack>`,
        `<wd-rack ${mark} class="wd-rack"><wd-board class="wd-board">${HEADER}<div class="wd-board__body wd-board__body--lit">May</div></wd-board></wd-rack>`,
      ],
    }),
  );
  const copy = await drawCopy(compiled, 'Rack', titled(compiled, 'Rack', 'wide'));
  const expected =
    '<wd-rack class="wd-rack"><wd-board class="wd-board"><div class="wd-board__body">May</div></wd-board></wd-rack>';
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
});
