// An element the package's code moves once its drawing is open: the code takes one element of the
// template, with all it holds, out of where the template draws it and puts it as the last child of
// another element of the template (a text it announces, moved into its live region). The copy's
// open state draws it there, and finds every other fact of the open state around it. Never a move
// of an element the template draws in a loop or under a condition of its own: the copy would move
// it where the package never draws it.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import type { IrComponent, IrNode } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  local,
  member,
  noValues,
  open,
  prop,
  slot,
  when,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** An element with no class of its own. */
const plain = (
  tag: string,
  attributes: Record<string, string>,
  children: IrNode[] = [],
): IrNode => ({ kind: 'element', tag, attributes, bound: [], listeners: [], children });

/** The element that holds what the component is given, hidden from screen readers. */
const hidden = (): IrNode => plain('div', { 'aria-hidden': 'true' }, [slot()]);
/** The live region the package's code announces the hidden element's content in. */
const live = (): IrNode => plain('div', { 'aria-live': 'polite' });

/** How the source stands a component a service of the package draws, drawn as `tag`. */
const served = (tag: string, service: string): IrComponent['stand'] => ({
  from: ENTRY,
  opens: [`<${tag}`],
  gives: {},
  inside: null,
  service: { name: service, from: ENTRY, method: 'show', gives: 'content' },
});

/**
 * What the package drew of the open example of `name`, a component a service draws (its only
 * example); nothing of any other.
 */
const openDrawn =
  (name: string, html: string, values: Record<string, unknown> = {}) =>
  (one: string, index: number): Drawn | undefined =>
    one === name && index === 0 ? { html: `${html}\n`, values } : undefined;

function titled(compiled: Compiled, name: string, title: string): CompiledExample {
  const found = componentOf(compiled, name).examples.find((one) => one.title === title);
  assert.ok(found, `${name} has an example "${title}"`);
  return found;
}

/** A banner a service draws: a label holding its hidden element, then its live region. */
const BANNER = component('Banner', {
  selector: 'wd-banner',
  host: { tags: ['wd-banner'], classes: ['wd-banner'] },
  props: [input('open', 'boolean', 'false')],
  slots: CHILDREN,
  template: [element('div', 'wd-banner__label', [hidden(), live()])],
  stand: served('wd-banner', 'Bannerer'),
});

const BANNER_MARK = `${SCOPE_MARK}="Banner"`;
/** Open while the package's code changes nothing: the template's order. */
const BANNER_SHUT =
  '<wd-banner class="wd-banner"><div class="wd-banner__label"><div aria-hidden="true">Banner</div><div aria-live="polite"></div></div></wd-banner>';

test("opened, an element the package's code moves once drawn stands in the copy where the code moved it, and the other facts of the open state are found around it", async () => {
  // Once settled, the code has marked the label, and moved the hidden element, with what it holds
  // and without its `aria-hidden`, into the live region. The two are elements of one tag holding no
  // element: only what each holds tells which of them moved.
  const settled = `<wd-banner ${BANNER_MARK} class="wd-banner"><div class="wd-banner__label wd-banner__label--ready"><div aria-live="polite"><div>Banner<!--container--></div></div></div></wd-banner>`;
  // The service draws the banner only opened: its open example is its only one.
  const compiled = describeIr(irOf([BANNER]), noValues, openDrawn('Banner', settled));
  // A fact adds what the package's element holds and never takes away: the moved element keeps
  // the attribute the code took off, which draws nothing.
  const expected =
    '<wd-banner class="wd-banner"><div class="wd-banner__label wd-banner__label--ready"><div aria-live="polite"><div aria-hidden="true">Banner</div></div></div></wd-banner>';
  const shown = await drawCopy(compiled, 'Banner', titled(compiled, 'Banner', 'open'));
  assert.ok(
    sameMarkup(shown, expected),
    `copy:     ${shown}\nexpected: ${expected}\npackage:  ${settled}`,
  );
});

test('the move is drawn in the open state of a component a trigger opens too', async () => {
  const sheet = component('Sheet', {
    selector: 'wd-sheet',
    host: { tags: ['wd-sheet'], classes: ['wd-sheet'] },
    props: [input('open', 'boolean', 'false')],
    slots: CHILDREN,
    template: [when(prop('open'), [element('div', 'wd-sheet__panel', [hidden(), live()])])],
    styles: ['wd-sheet { display: none; }'],
    stand: {
      from: ENTRY,
      opens: ['<wd-sheet'],
      gives: {},
      inside: null,
      trigger: { name: 'SheetTrigger', input: 'sheet' },
    },
  });
  // What the press drew, once settled: the hidden element moved into the live region.
  const settled = `<div ${SCOPE_MARK}="Sheet" class="wd-sheet__panel"><div aria-live="polite"><div>Sheet</div></div></div>`;
  // Its open example is its second, after the one at rest.
  const pressed = (one: string, index: number): Drawn | undefined =>
    one === 'Sheet' && index === 1 ? { html: `${settled}\n`, values: {} } : undefined;
  const compiled = describeIr(irOf([sheet]), noValues, pressed);
  const expected =
    '<div class="wd-sheet__panel"><div aria-live="polite"><div aria-hidden="true">Sheet</div></div></div>';
  const shown = await drawCopy(compiled, 'Sheet', titled(compiled, 'Sheet', 'open'));
  assert.ok(
    sameMarkup(shown, expected),
    `copy:     ${shown}\nexpected: ${expected}\npackage:  ${settled}`,
  );
});

test('a drawing the package leaves in the order of its template is drawn as today: two elements of one tag are no move', async () => {
  const settled = `<wd-banner ${BANNER_MARK} class="wd-banner"><div class="wd-banner__label"><div aria-hidden="true">Banner<!--container--></div><div aria-live="polite"></div></div></wd-banner>`;
  const compiled = describeIr(irOf([BANNER]), noValues, openDrawn('Banner', settled));
  const shown = await drawCopy(compiled, 'Banner', titled(compiled, 'Banner', 'open'));
  assert.ok(sameMarkup(shown, BANNER_SHUT), `copy:     ${shown}\nexpected: ${BANNER_SHUT}`);
});

test('an element the template draws in a loop or under a condition of its own is never moved: the copy keeps the order of its template', async () => {
  // A log a service draws: a line for each entry its class holds, then its live region. Its code
  // moved the first line: a copy that moved its loop's line would move every line of any draft.
  const log = component('Log', {
    selector: 'wd-log',
    host: { tags: ['wd-log'], classes: ['wd-log'] },
    props: [input('open', 'boolean', 'false')],
    template: [
      {
        kind: 'for',
        item: 'line',
        of: open('_lines'),
        named: {},
        children: [element('span', 'wd-log__line', [{ kind: 'value', expr: local('line') }])],
        empty: [],
      },
      live(),
    ],
    open: [member('_lines', 'list', true, { source: '_lines = this._linesOf(this.entries)' })],
    stand: served('wd-log', 'Logger'),
  });
  const logged = `<wd-log ${SCOPE_MARK}="Log" class="wd-log"><span class="wd-log__line">Two</span><div aria-live="polite"><span class="wd-log__line">One</span></div></wd-log>`;
  // A notice whose hidden element its template draws only while it is quiet: a copy that moved it
  // would draw it in the live region where a draft that is not quiet has none.
  const quiet = component('Quiet', {
    selector: 'wd-quiet',
    host: { tags: ['wd-quiet'], classes: ['wd-quiet'] },
    props: [input('open', 'boolean', 'false'), input('quiet', 'boolean', 'true')],
    slots: CHILDREN,
    template: [element('div', 'wd-quiet__label', [when(prop('quiet'), [hidden()]), live()])],
    stand: served('wd-quiet', 'Quieter'),
  });
  const hushed = `<wd-quiet ${SCOPE_MARK}="Quiet" class="wd-quiet"><div class="wd-quiet__label"><div aria-live="polite"><div>Quiet</div></div></div></wd-quiet>`;
  const cases = [
    {
      name: 'Log',
      compiled: describeIr(
        irOf([log]),
        noValues,
        openDrawn('Log', logged, { _lines: ['One', 'Two'] }),
      ),
      expected:
        '<wd-log class="wd-log"><span class="wd-log__line">One</span><span class="wd-log__line">Two</span><div aria-live="polite"></div></wd-log>',
    },
    {
      name: 'Quiet',
      compiled: describeIr(irOf([quiet]), noValues, openDrawn('Quiet', hushed)),
      expected:
        '<wd-quiet class="wd-quiet"><div class="wd-quiet__label"><div aria-hidden="true">Quiet</div><div aria-live="polite"></div></div></wd-quiet>',
    },
  ];
  for (const { name, compiled, expected } of cases) {
    const shown = await drawCopy(compiled, name, titled(compiled, name, 'open'));
    assert.ok(sameMarkup(shown, expected), `${name}\ncopy:     ${shown}\nexpected: ${expected}`);
  }
});
