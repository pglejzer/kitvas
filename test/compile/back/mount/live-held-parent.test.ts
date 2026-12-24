// A part that takes as optional a parent a component of the package gives: null where it stands
// alone, and that parent where it stands in it. The view reads that member, and each input of the
// part, from the running class, so in its parent the copy draws what the parent makes of it. The
// live tests need Chrome, Edge or Chromium; they skip when none starts. The package, the classes
// and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { each, expressions } from '../../../../src/compile/domain/back/names.ts';
import type { IrExpr } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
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

/**
 * A component `type` that gives `token` as itself and asks for each `part` it holds (`_parts`). Its
 * view reads no member: its copy makes its class only for the parts to find it.
 */
const holding = (
  type: string,
  tag: string,
  token: string,
  part: string,
  members: string[],
): string =>
  declaration(
    `class ${type}`,
    'Component',
    [
      ...drawn(tag, `<div class="${tag}-in"><ng-content></ng-content></div>`),
      `providers: [{ provide: ${token}, useExisting: ${type} }]`,
      `queries: [{ propertyName: "_parts", predicate: ${part}, descendants: true }]`,
    ],
    ['_parts;', ...members],
  );

/**
 * Two parts, each with the component that may hold it. A pick keeps its row in a field, and its size
 * asks the row, which changes its own after a while. A seat's constructor takes its bench into a
 * local, keeps it, and works a member out of it; the bench sets an input of its seats. A loner takes
 * as optional a token nothing of the package gives.
 */
const HELD = packageOf(
  'wd-held',
  [
    "import * as i0 from '@tiny/core';",
    "import { ChangeDetectorRef, InjectionToken, inject } from '@tiny/core';",
    "const TINY_ROW = new InjectionToken('TinyRow');",
    "const TINY_BENCH = new InjectionToken('TinyBench');",
    "const TINY_CREW = new InjectionToken('TinyCrew');",
    declaration(
      'class TinyPick',
      'Component',
      [
        ...drawn(
          'wd-pick',
          '<b class="wd-pick-in" [class.wd-pick-alone]="!row" [attr.data-size]="size"></b>',
        ),
        'inputs: { size: "size" }',
      ],
      [
        'row = inject(TINY_ROW, { optional: true });',
        '_redraw = inject(ChangeDetectorRef);',
        "_size = 'small';",
        'get size() {',
        '  return this.row ? this.row.size : this._size;',
        '}',
        'set size(value) {',
        '  this._size = value;',
        '}',
      ],
    ),
    holding('TinyRow', 'wd-row', 'TINY_ROW', 'TinyPick', [
      "size = 'large';",
      'ngAfterViewInit() {',
      '  setTimeout(() => {',
      "    this.size = 'huge';",
      '    this._parts.forEach((pick) => pick._redraw.markForCheck());',
      '  }, 20);',
      '}',
    ]),
    declaration(
      'class TinySeat',
      'Component',
      [
        ...drawn(
          'wd-seat',
          '<i class="wd-seat-in" [class.wd-seat-alone]="!bench" [attr.data-still]="_still" [attr.data-tab]="tab"></i>',
        ),
        'inputs: { tab: "tab" }',
      ],
      [
        'bench;',
        '_still;',
        '_redraw = inject(ChangeDetectorRef);',
        'tab = 0;',
        'constructor() {',
        '  const bench = inject(TINY_BENCH, { optional: true });',
        '  this.bench = bench;',
        '  this._still = bench?.still ?? false;',
        '}',
      ],
    ),
    holding('TinyBench', 'wd-bench', 'TINY_BENCH', 'TinySeat', [
      'still = true;',
      'ngAfterViewInit() {',
      '  this._parts.forEach((seat) => {',
      '    seat.tab = -1;',
      '    seat._redraw.markForCheck();',
      '  });',
      '}',
    ]),
    declaration(
      'class TinyLoner',
      'Component',
      [
        ...drawn(
          'wd-loner',
          '<u class="wd-loner-in" [class.wd-loner-alone]="!crew" [attr.data-size]="size"></u>',
        ),
        'inputs: { size: "size" }',
      ],
      ['crew = inject(TINY_CREW, { optional: true });', "size = 'small';"],
    ),
  ],
  ['TinyBench', 'TinyLoner', 'TinyPick', 'TinyRow', 'TinySeat'],
);

const IR = irOfPackage(HELD);
const COMPILED = describeIr(IR, noValues);

/** Each read of the member `member` in what the component `name` draws. */
function readsOf(name: string, member: string): IrExpr[] {
  const found: IrExpr[] = [];
  for (const { expr } of expressions(componentIn(IR, name)))
    each(expr, (inner) => {
      if (inner.kind === 'read' && inner.name === member) found.push(inner);
    });
  return found;
}

const viewOf = (name: string): string =>
  COMPILED.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';

/** The markup of `code`, drawn with the copies `imports` in a page. */
async function live(page: BrowserSession, imports: string[], code: string): Promise<string> {
  const [name = ''] = imports;
  const [first] = componentOf(COMPILED, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, COMPILED, name, { ...first, imports, code });
}

// Failed while an optional inject was null for good: the reads were folded away.
test('a member that holds the parent its part may stand in is a state, null at rest; one worked out of it is open', () => {
  const state = (name: string): IrExpr => ({ kind: 'read', from: 'open', name, rest: null });
  assert.deepEqual(readsOf('TinyPick', 'row'), [state('row')]);
  assert.deepEqual(readsOf('TinySeat', 'bench'), [state('bench')]);
  assert.deepEqual(readsOf('TinySeat', '_still'), [{ kind: 'read', from: 'open', name: '_still' }]);
});

test('a parent nothing of the package gives stays null for good', () => {
  assert.deepEqual(componentIn(IR, 'TinyLoner').open, []);
});

test("such a part's copy reads its inputs from its class, and no other's does", () => {
  assert.match(viewOf('TinyPick'), /"data-size": self\.size\b/);
  assert.match(viewOf('TinySeat'), /"data-tab": self\.tab\b/);
  assert.match(viewOf('TinyLoner'), /"data-size": size\b/);
});

test('alone, the copy draws what the package draws of a part with no parent', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const pick = await live(page, ['TinyPick'], '<TinyPick />');
  assert.match(pick, /class="wd-pick-in wd-pick-alone"/, pick);
  assert.match(pick, /data-size="small"/, pick);
  const given = await live(page, ['TinyPick'], '<TinyPick size="wide" />');
  assert.match(given, /data-size="wide"/, given);
  const seat = await live(page, ['TinySeat'], '<TinySeat />');
  assert.match(seat, /class="wd-seat-in wd-seat-alone"/, seat);
  assert.match(seat, /data-still="false"/, seat);
  assert.match(seat, /data-tab="0"/, seat);
});

// Failed before: each part in its parent was drawn as if it stood alone.
test('in its parent, the copy draws what the parent makes of it, and draws again once that changes', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const row = await live(
    page,
    ['TinyRow', 'TinyPick'],
    '<TinyRow><TinyPick /><TinyPick size="small" /></TinyRow>',
  );
  assert.doesNotMatch(row, /wd-pick-alone/, row);
  // The row was large at first, and grew.
  assert.equal(row.match(/data-size="huge"/g)?.length, 2, row);
  const bench = await live(
    page,
    ['TinyBench', 'TinySeat'],
    '<TinyBench><TinySeat /><TinySeat tab={3} /></TinyBench>',
  );
  assert.doesNotMatch(bench, /wd-seat-alone/, bench);
  assert.equal(bench.match(/data-still="true"/g)?.length, 2, bench);
  assert.equal(bench.match(/data-tab="-1"/g)?.length, 2, bench);
});
