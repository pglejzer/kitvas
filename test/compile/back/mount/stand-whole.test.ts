// What the copy of an example the package's run held whole is: a part that draws nothing where it
// stands is drawn by the run inside the parts it stood in, so its copy stands in the copies of the
// same parts, named with it. An example the package drew alone keeps its copy alone.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  element,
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
