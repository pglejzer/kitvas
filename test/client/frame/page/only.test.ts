// The spare picture of a carry (plan 31, CB3): a frame of the build the page already has shows one
// element alone, at the view's top left, and tells its box.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOnly, onlyCss } from '../../../../client/frame/page/only.ts';

const CARD = 'sections/Plans:section/div/Card';

type Sheet = { textContent: string; removed: boolean; remove(): void };
type Scroll = { left: number; top: number };

type Page = { doc: Document; sheets: Sheet[]; scroll: Scroll };

/** A page scrolled 300 px down, with the card at 40, 900 of it, 320 by 180. */
function page(): Page {
  const scroll: Scroll = { left: 0, top: 300 };
  const sheets: Sheet[] = [];
  const card = {
    getBoundingClientRect: () => ({
      left: 40 - scroll.left,
      top: 900 - scroll.top,
      width: 320,
      height: 180,
    }),
  };
  const root = {
    get scrollLeft(): number {
      return scroll.left;
    },
    get scrollTop(): number {
      return scroll.top;
    },
    scrollBy(by: Scroll): void {
      scroll.left += by.left;
      scroll.top += by.top;
    },
    scrollTo(to: Scroll): void {
      scroll.left = to.left;
      scroll.top = to.top;
    },
  };
  const doc = {
    documentElement: root,
    head: {
      append(sheet: Sheet): void {
        sheets.push(sheet);
      },
    },
    createElement(): Sheet {
      const sheet = {
        textContent: '',
        removed: false,
        remove(): void {
          sheet.removed = true;
        },
      };
      return sheet;
    },
    querySelector: (selector: string) => (selector === `[data-ks="${CARD}"]` ? card : null),
  } as unknown as Document;
  return { doc, sheets, scroll };
}

test('everything in the body is hidden but the element and what is inside it', () => {
  const at = `[data-ks="${CARD}"]`;
  assert.equal(
    onlyCss(CARD),
    `body *:not(${at}, ${at} *){visibility:hidden!important}${at}{visibility:visible!important}`,
  );
});

test('`only` with an id shows that element alone at the top left and answers its box', () => {
  const p = page();
  const only = createOnly(p.doc);
  assert.deepEqual(only.show(CARD), { x: 0, y: 0, width: 320, height: 180 });
  assert.deepEqual(p.scroll, { left: 40, top: 900 });
  assert.equal(p.sheets.length, 1);
  assert.equal(p.sheets[0]?.textContent, onlyCss(CARD));
  // Asked again, the one sheet is used and the element stays where it is.
  assert.deepEqual(only.show(CARD), { x: 0, y: 0, width: 320, height: 180 });
  assert.equal(p.sheets.length, 1);
});

test('`only null` shows the page again where it was', () => {
  const p = page();
  const only = createOnly(p.doc);
  only.show(CARD);
  assert.equal(only.show(null), null);
  assert.equal(p.sheets[0]?.removed, true);
  assert.deepEqual(p.scroll, { left: 0, top: 300 });
  // With nothing shown alone, there is nothing to undo.
  p.scroll.top = 120;
  assert.equal(only.show(null), null);
  assert.deepEqual(p.scroll, { left: 0, top: 120 });
});

test('an element the page does not have shows the whole page and answers no box', () => {
  const p = page();
  const only = createOnly(p.doc);
  assert.equal(only.show('sections/Plans:section/div/Gone'), null);
  assert.equal(p.sheets.length, 0);
  only.show(CARD);
  assert.equal(only.show('sections/Plans:section/div/Gone'), null);
  assert.equal(p.sheets[0]?.removed, true);
  assert.deepEqual(p.scroll, { left: 0, top: 300 });
});
