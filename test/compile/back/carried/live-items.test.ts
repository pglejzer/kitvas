// The item a part is drawn for, in a real page: each part's class, as it is made inside a copy that
// is given a list of items, holds the next item of that list in the member the parent's code
// writes on the part it made last, before its start hooks; a part that stands alone holds none.
// And a list query's list is there once the first inputs are given, not before. Needs Chrome, Edge
// or Chromium; skips when none starts. The packages, the classes and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import type { Ir } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../helpers/parity.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

let session: BrowserSession | undefined;
after(async () => {
  await session?.close();
  await stopDrawing();
});

/** The browser, once; undefined (the test skipped) when this machine has none. */
async function opened(t: TestContext): Promise<BrowserSession | undefined> {
  try {
    session ??= await browser.open();
    return session;
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') {
      t.skip(NO_BROWSER);
      return undefined;
    }
    throw error;
  }
}

/** The markup of `code`, which draws the component `name` of `ir` with `imports`, in a real page. */
async function live(
  page: BrowserSession,
  ir: Ir,
  name: string,
  code: string,
  imports: string[],
): Promise<string> {
  const compiled = describeIr(ir, noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code, imports });
}

/**
 * A bud keeps the one made last for the code that draws it, and reads its item as it starts; a
 * branch draws a bud for each item of its list, and writes the item on the bud it just made.
 */
const GROVE = irOfPackage(
  packageOf(
    'wd-grove',
    [
      "import * as i0 from '@tiny/core';",
      declaration(
        'class TinyBud',
        'Component',
        drawn('wd-bud', '<i class="wd-bud-mark" [attr.data-item]="_shown()"></i>'),
        [
          'static newest = null;',
          'item;',
          '_seen;',
          'constructor() {',
          '  TinyBud.newest = this;',
          '}',
          'ngOnInit() {',
          '  this._seen = this.item;',
          '}',
          '_shown() {',
          '  const seen = this._seen;',
          '  return seen;',
          '}',
        ],
      ),
      declaration(
        'class TinyBranch',
        'Component',
        [
          ...drawn(
            'wd-branch',
            '<div class="wd-branch-in" [attr.data-at]="_at()"><ng-content></ng-content></div>',
          ),
          'inputs: { buds: "buds" }',
        ],
        [
          'buds;',
          '_grow(item) {',
          '  TinyBud.newest.item = item;',
          '}',
          '_at() {',
          '  const at = 1;',
          '  return at;',
          '}',
        ],
      ),
    ],
    ['TinyBud', 'TinyBranch'],
  ),
);

/**
 * The grove with the branch's carried file naming its list, as the front writes it for a component
 * its stand reads as drawing a part for each item of a list (`carriedText`).
 */
const FED: Ir = {
  ...GROVE,
  components: GROVE.components.map((one) =>
    one.name !== 'TinyBranch' || one.carried === undefined
      ? one
      : {
          ...one,
          carried: {
            ...one.carried,
            text: one.carried.text.replace(' };', () => ', items: "buds" };'),
          },
        },
  ),
};

// Failed while nothing gave a part the item its parent's code writes on it: every part held none,
// so a parent that counts its parts by their items counted each as the only one.
test('each part made inside a copy given a list holds the next item of the list as it starts, in the member the parent writes', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const code =
    '<TinyBranch buds={["one", "two", "three"]}><TinyBud /><TinyBud /><TinyBud /></TinyBranch>';
  const branch = await live(page, FED, 'TinyBranch', code, ['TinyBranch', 'TinyBud']);
  assert.equal(branch.match(/<wd-bud\b/g)?.length, 3, branch);
  assert.match(branch, /data-item="one"[\s\S]*data-item="two"[\s\S]*data-item="three"/, branch);
});

test('a part past the end of the list, and one that stands alone, hold no item', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const code = '<TinyBranch buds={["one"]}><TinyBud /><TinyBud /></TinyBranch>';
  const branch = await live(page, FED, 'TinyBranch', code, ['TinyBranch', 'TinyBud']);
  assert.equal(branch.match(/ data-item=/g)?.length, 1, branch);
  const alone = await live(page, FED, 'TinyBud', '<TinyBud />', ['TinyBud']);
  assert.doesNotMatch(alone, / data-item=/, alone);
});

/** A shelf whose setter starts its work only once its list of books is there, as it waits to start. */
const SHELF = irOfPackage(
  packageOf(
    'wd-shelf',
    [
      "import * as i0 from '@tiny/core';",
      declaration('class TinyBook', 'Component', drawn('wd-book', '<ng-content></ng-content>')),
      declaration(
        'class TinyShelf',
        'Component',
        [
          ...drawn(
            'wd-shelf',
            '<div class="wd-shelf-in" [attr.data-early]="_wasEarly()"><ng-content></ng-content></div>',
          ),
          'inputs: { rows: "rows" }',
          'queries: [{ propertyName: "_books", predicate: TinyBook, descendants: true }]',
        ],
        [
          '_books;',
          '_early = false;',
          '_rows = 0;',
          'get rows() {',
          '  return this._rows;',
          '}',
          'set rows(value) {',
          '  this._rows = value;',
          '  if (this._books) this._early = true;',
          '}',
          '_wasEarly() {',
          '  const early = this._early;',
          '  return String(early);',
          '}',
        ],
      ),
    ],
    ['TinyBook', 'TinyShelf'],
  ),
);

// Failed while a list query's list was made before the first inputs were given: a setter that
// waits for the list, as its class has not started yet, ran its work at once.
test("a list query's list is not there when the first inputs are given, as in the framework", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const shelf = await live(page, SHELF, 'TinyShelf', '<TinyShelf rows={2} />', ['TinyShelf']);
  assert.match(
    shelf,
    /class="wd-shelf-in"[^>]* data-early="false"|data-early="false"[^>]* class="wd-shelf-in"/,
    shelf,
  );
});
