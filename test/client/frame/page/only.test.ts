// The spare picture of a carry (plan 31, CB3): a frame of the build the page already has shows the
// carried elements alone, the box around them at the view's top left, and tells that box.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOnly, onlyCss } from '../../../../client/frame/page/only.ts';

const CARD = 'sections/Plans:section/div/Card';
const NEXT = 'sections/Plans:section/div/Card.2';

type Sheet = { textContent: string; removed: boolean; remove(): void };
type Scroll = { left: number; top: number };

type Page = { doc: Document; sheets: Sheet[]; scroll: Scroll };

/**
 * A page scrolled 300 px down, with the card at 40, 900 of it, 320 by 180, and the next card
 * beside it at 380, 880, 300 by 240.
 */
function page(): Page {
  const scroll: Scroll = { left: 0, top: 300 };
  const sheets: Sheet[] = [];
  const at = (left: number, top: number, width: number, height: number) => ({
    getBoundingClientRect: () => ({
      left: left - scroll.left,
      top: top - scroll.top,
      width,
      height,
    }),
  });
  const elements = new Map([
    [`[data-ks="${CARD}"]`, at(40, 900, 320, 180)],
    [`[data-ks="${NEXT}"]`, at(380, 880, 300, 240)],
  ]);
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
    querySelector: (selector: string) => elements.get(selector) ?? null,
  } as unknown as Document;
  return { doc, sheets, scroll };
}

test('everything in the body is hidden but the elements and what is inside them', () => {
  const a = `[data-ks="${CARD}"]`;
  const b = `[data-ks="${NEXT}"]`;
  assert.equal(
    onlyCss([CARD]),
    `body *:not(${a}, ${a} *){visibility:hidden!important}${a}{visibility:visible!important}`,
  );
  assert.equal(
    onlyCss([CARD, NEXT]),
    `body *:not(${a}, ${b}, ${a} *, ${b} *){visibility:hidden!important}${a}, ${b}{visibility:visible!important}`,
  );
});

test('`only` with an id shows that element alone at the top left and answers its box', () => {
  const p = page();
  const only = createOnly(p.doc);
  assert.deepEqual(only.show([CARD]), { x: 0, y: 0, width: 320, height: 180 });
  assert.deepEqual(p.scroll, { left: 40, top: 900 });
  assert.equal(p.sheets.length, 1);
  assert.equal(p.sheets[0]?.textContent, onlyCss([CARD]));
  // Asked again, the one sheet is used and the element stays where it is.
  assert.deepEqual(only.show([CARD]), { x: 0, y: 0, width: 320, height: 180 });
  assert.equal(p.sheets.length, 1);
});

test('several elements show as they stand, the box around them all at the top left', () => {
  const p = page();
  const only = createOnly(p.doc);
  assert.deepEqual(only.show([CARD, NEXT]), { x: 0, y: 0, width: 640, height: 240 });
  assert.deepEqual(p.scroll, { left: 40, top: 880 });
  assert.equal(p.sheets[0]?.textContent, onlyCss([CARD, NEXT]));
  // One the page does not have is left out of the box.
  const gone = 'sections/Plans:section/div/Gone';
  assert.deepEqual(only.show([gone, NEXT]), { x: 0, y: 0, width: 300, height: 240 });
});

test('`only null` shows the page again where it was', () => {
  const p = page();
  const only = createOnly(p.doc);
  only.show([CARD]);
  assert.equal(only.show(null), null);
  assert.equal(p.sheets[0]?.removed, true);
  assert.deepEqual(p.scroll, { left: 0, top: 300 });
  // With nothing shown alone, there is nothing to undo.
  p.scroll.top = 120;
  assert.equal(only.show(null), null);
  assert.deepEqual(p.scroll, { left: 0, top: 120 });
});

test('elements the page does not have show the whole page and answer no box', () => {
  const p = page();
  const only = createOnly(p.doc);
  assert.equal(only.show(['sections/Plans:section/div/Gone']), null);
  assert.equal(p.sheets.length, 0);
  only.show([CARD]);
  assert.equal(only.show(['sections/Plans:section/div/Gone']), null);
  assert.equal(p.sheets[0]?.removed, true);
  assert.deepEqual(p.scroll, { left: 0, top: 300 });
});
