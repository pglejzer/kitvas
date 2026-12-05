// A tab stop is a fact: the package's element that holds a `tabindex` in every example takes focus,
// whatever no sheet says, so the copy holds it too. One only some examples hold is none, and one its
// element's own binding decides stays the binding's.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Drawn, measuredOf, unbound } from '../../../src/compile/domain/back/measured.ts';
import { PLACE_MARK, SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import { component, literal, property } from '../fixtures/ir.ts';

const NONE = (): boolean => false;
const mark = `${SCOPE_MARK}="Row"`;
const at = (place: number): string => `${PLACE_MARK}="${place}"`;
const drawn = (html: string): Drawn => ({ html: `${html}\n`, values: {} });

/** The compiler's drawing: a host and the element of its action, each with its place. */
const TRACED = `<div class="wd-row" ${mark} ${at(0)}><span class="wd-row-action" ${at(1)}>Row</span></div>`;
/** The package's: the action holds a tab stop its directive's host binds. */
const stop = (value: string): Drawn =>
  drawn(
    `<div ${mark} class="wd-row"><span class="wd-row-action" tabindex="${value}">Row</span></div>`,
  );

test('a tabindex the package holds on an element in every example is a fact of it', () => {
  const examples = [
    { traced: TRACED, drawn: stop('-1') },
    { traced: TRACED, drawn: stop('-1') },
  ];
  assert.deepEqual(measuredOf(examples, NONE)?.nodes, [
    { at: 1, classes: [], attributes: { tabindex: '-1' } },
  ]);
});

test('a tabindex that differs between examples is no fact', () => {
  const examples = [
    { traced: TRACED, drawn: stop('-1') },
    { traced: TRACED, drawn: stop('0') },
  ];
  assert.equal(measuredOf(examples, NONE), undefined);
});

test("a tabindex the element's own property binding decides stays the binding's", () => {
  const host = component('Row', {
    host: { tags: ['div'], classes: ['wd-row'], bound: [property('tabIndex', literal(-1))] },
  });
  const traced = `<div class="wd-row" ${mark} ${at(0)}>Row</div>`;
  const html = `<div ${mark} class="wd-row" tabindex="-1">Row</div>`;
  const facts = measuredOf([{ traced, drawn: drawn(html) }], NONE);
  assert.deepEqual(facts?.nodes, [{ at: 0, classes: [], attributes: { tabindex: '-1' } }]);
  assert.equal(unbound(facts, host), undefined);
});
