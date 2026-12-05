// A template that draws a nested component and writes, on its element, a plain attribute named
// like one of its boolean props (`<button wdPress quiet>`). The package reads that attribute through
// the input's boolean transform: there with any text is true, and only the text "false" is false.
// The copy hands the nested component that boolean, as the compiler's own drawing does; never the
// attribute's text, which is empty and so false to a script. The package, the components and the
// classes are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { IrNode } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  attribute,
  CHILDREN,
  classOn,
  component,
  componentOf,
  input,
  irOf,
  literal,
  noValues,
  prop,
  slot,
  text,
} from '../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

/** A private button whose boolean prop takes a class and tells assistive tools it is off. */
const PRESS = component('Press', {
  selector: 'button[wdPress]',
  host: {
    tags: ['button'],
    classes: ['wd-press'],
    bound: [
      classOn('wd-press-quiet', prop('quiet')),
      attribute('aria-disabled', {
        kind: 'conditional',
        test: prop('quiet'),
        yes: literal('true'),
        no: literal(null),
      }),
    ],
  },
  props: [input('quiet', 'boolean', 'false')],
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-press { padding: 4px; }\n.wd-press-quiet { opacity: 0.38; }'],
  exported: false,
});

/** Press drawn with a plain attribute of the boolean's name, holding `label`. */
const press = (quiet: string, label: string): IrNode => ({
  kind: 'component',
  name: 'Press',
  tag: 'button',
  attributes: { wdPress: '', quiet },
  bound: [],
  listeners: [],
  children: [text(label)],
});

/** A pager that draws Press twice: with the attribute empty, and with its text "false". */
const PAGER = component('Pager', {
  host: { tags: ['nav'], classes: ['wd-pager'] },
  template: [press('', 'Back'), press('false', 'Next')],
});

test("a nested component's boolean prop a plain attribute sets is true, and false only for the text false", async () => {
  const compiled = describeIr(irOf([PAGER, PRESS]), noValues);
  const [atRest] = componentOf(compiled, 'Pager').examples;
  assert.ok(atRest, 'Pager has an example');
  const original = atRest.original ?? '';
  const copy = await drawCopy(compiled, 'Pager', atRest);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
  const sides: [string, string][] = [
    ['copy', copy],
    ['original', original],
  ];
  for (const [side, markup] of sides) {
    const message = `${side}: ${markup}`;
    // The empty attribute is there: the button is quiet, as the package draws it.
    assert.match(markup, /<button [^>]*\bwd-press-quiet\b[^>]*>Back</, message);
    assert.match(markup, /<button [^>]*\baria-disabled="true"[^>]*>Back</, message);
    // The text "false" leaves it off.
    assert.doesNotMatch(markup, /\bwd-press-quiet\b[^>]*>Next</, message);
  }
});
