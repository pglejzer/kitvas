// The spare picture of a carry (plan 31, CB3): a frame of the build the page already has shows the
// carried elements alone, the box around them at the view's top left, and tells that box, with
// the ground one element alone stood on.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOnly, onlyCss } from '../../../../client/frame/page/only.ts';

const CARD = 'sections/Plans:section/div/Card';
const NEXT = 'sections/Plans:section/div/Card.2';
/** The copies of one link of a `.map`: Customers, Plans and Reports (FX4). */
const LINK = 'sections/Nav:nav/ul/li/Link';

type Sheet = { textContent: string; removed: boolean; remove(): void };
type Scroll = { left: number; top: number };

type Page = { doc: Document; sheets: Sheet[]; scroll: Scroll };

/** The grey the cards and the links stand on, in a section. */
const SECTION = 'rgb(245, 246, 248)';

/**
 * A page scrolled 300 px down, with the card at 40, 900 of it, 320 by 180, and the next card
 * beside it at 380, 880, 300 by 240; the three copies of the link in a row at 40, 20, 100 px
 * apart, each 90 by 24. All paint nothing of their own and stand in a grey section, which paints
 * nothing while a sheet of `only` holds its rules.
 */
function page(): Page {
  const scroll: Scroll = { left: 0, top: 300 };
  const sheets: Sheet[] = [];
  const section = { parentElement: null };
  const clear = {
    backgroundColor: 'rgba(0, 0, 0, 0)',
    backgroundImage: 'none',
    borderRadius: '8px',
  };
  const defaultView = {
    getComputedStyle: (element: object) =>
      element === section && !sheets.some((sheet) => sheet.textContent !== '')
        ? { ...clear, backgroundColor: SECTION }
        : clear,
  };
  const at = (left: number, top: number, width: number, height: number) => ({
    parentElement: section,
    ownerDocument: { defaultView },
    getBoundingClientRect: () => ({
      left: left - scroll.left,
      top: top - scroll.top,
      width,
      height,
    }),
  });
  const links = [at(40, 20, 90, 24), at(140, 20, 90, 24), at(240, 20, 90, 24)];
  const elements = new Map([
    [`[data-ks="${CARD}"]`, at(40, 900, 320, 180)],
    [`[data-ks="${NEXT}"]`, at(380, 880, 300, 240)],
    [`[data-ks="${LINK}"]`, links[0]],
  ]);
  const copies = new Map([[`[data-ks="${LINK}"]`, links]]);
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
    querySelectorAll: (selector: string) => copies.get(selector) ?? [],
  } as unknown as Document;
  return { doc, sheets, scroll };
}

/** The selector of the element that carries `id`. */
const at = (id: string): string => `[data-ks="${id}"]`;

test('everything is hidden but the elements and what is inside them, the page paints no ground', () => {
  const a = at(CARD);
  const b = at(NEXT);
  assert.equal(
    onlyCss([a]),
    `html, body{background:transparent!important}body *:not(${a}, ${a} *){visibility:hidden!important}${a}{visibility:visible!important}`,
  );
  assert.equal(
    onlyCss([a, b]),
    `html, body{background:transparent!important}body *:not(${a}, ${b}, ${a} *, ${b} *){visibility:hidden!important}${a}, ${b}{visibility:visible!important}`,
  );
});

test('`only` with an id shows that element alone at the top left and answers its box', () => {
  const p = page();
  const only = createOnly(p.doc);
  assert.deepEqual(only.show([CARD]), {
    box: { x: 0, y: 0, width: 320, height: 180 },
    ground: { colour: SECTION, radius: '8px' },
  });
  assert.deepEqual(p.scroll, { left: 40, top: 900 });
  assert.equal(p.sheets.length, 1);
  assert.equal(p.sheets[0]?.textContent, onlyCss([at(CARD)]));
  // Asked again, the one sheet is used, the element stays where it is, and its ground is still the
  // one it stood on.
  assert.deepEqual(only.show([CARD]), {
    box: { x: 0, y: 0, width: 320, height: 180 },
    ground: { colour: SECTION, radius: '8px' },
  });
  assert.equal(p.sheets.length, 1);
});

test('several elements show as they stand, the box around them all at the top left', () => {
  const p = page();
  const only = createOnly(p.doc);
  // Several stand as they are: no ground behind them.
  assert.deepEqual(only.show([CARD, NEXT]), {
    box: { x: 0, y: 0, width: 640, height: 240 },
    ground: null,
  });
  assert.deepEqual(p.scroll, { left: 40, top: 880 });
  assert.equal(p.sheets[0]?.textContent, onlyCss([at(CARD), at(NEXT)]));
  // One the page does not have is left out of the box.
  const gone = 'sections/Plans:section/div/Gone';
  assert.deepEqual(only.show([gone, NEXT]), {
    box: { x: 0, y: 0, width: 300, height: 240 },
    ground: { colour: SECTION, radius: '8px' },
  });
});

test('`only` with one copy of a list element answers the box of that copy alone', () => {
  const p = page();
  const only = createOnly(p.doc);
  // Reports, the third copy: the copies beside it show too, outside the box the page cuts.
  assert.deepEqual(only.show([LINK], 2)?.box, { x: 0, y: 0, width: 90, height: 24 });
  assert.deepEqual(p.scroll, { left: 240, top: 20 });
  assert.equal(p.sheets[0]?.textContent, onlyCss([at(LINK)]));
  // Without one, the first copy; a copy the page does not have, none.
  assert.deepEqual(createOnly(page().doc).show([LINK])?.box, { x: 0, y: 0, width: 90, height: 24 });
  assert.equal(createOnly(page().doc).show([LINK], 3), null);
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
