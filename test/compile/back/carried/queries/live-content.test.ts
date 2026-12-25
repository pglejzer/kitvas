// What a copy that makes its class is given, in a real page: a part given to a slot its view draws
// only once its content query holds that part is found by the query, and then stands in the slot,
// once; the parts given to one whose view has no slot are found too, off the page;
// and a part that stands on a template (its class takes the template) is drawn where an
// outlet of the copy that keeps it draws its template, whether the outlet is given the part or the
// template the part holds, and nowhere else. Needs Chrome, Edge or Chromium; skips when none
// starts. The packages, the classes and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../../checks/adapters/site.ts';
import { tempDir } from '../../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../../helpers/parity.ts';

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

/** A method of a class whose local keeps the member open: the view reads it from the class. */
const AT = ['_at() {', '  const at = 1;', '  return at;', '}'];

/** The markup of `name`, of the package `lines` make, drawn in a real page with `code`. */
async function drawnOf(
  page: BrowserSession,
  lines: string[],
  exported: string[],
  name: string,
  code: string,
  imports: string[],
): Promise<string> {
  const head = ["import * as i0 from '@tiny/core';", ...lines];
  const compiled = describeIr(irOfPackage(packageOf('wd-content', head, exported)), noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code, imports });
}

// Failed while a content query saw only what a slot of the view drew: the slot stood inside the
// element the view draws once the query holds the part, so the query stayed empty and the copy
// drew nothing of the part.
test('a part given to a slot the view draws only once its content query holds that part is found, and then stands in the slot, once', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const tag = await drawnOf(
    page,
    [
      declaration(
        'class TinyTail',
        'Component',
        drawn('wd-tail', '<i class="wd-tail-dot" [attr.data-at]="_at()"></i>'),
        AT,
      ),
      // The tag draws its end, and the slot inside it, only once it holds a tail.
      declaration(
        'class TinyTag',
        'Component',
        [
          ...drawn(
            'wd-tag',
            '<span class="wd-tag-text" [attr.data-tails]="_count()"><ng-content></ng-content></span>@if (_hasTail()) {<span class="wd-tag-end"><ng-content select="wd-tail"></ng-content></span>}',
          ),
          'queries: [{ propertyName: "tail", first: true, predicate: TinyTail, descendants: true }, { propertyName: "_tails", predicate: TinyTail, descendants: true }]',
        ],
        [
          'tail;',
          '_tails;',
          '_hasTail() {',
          '  return !!this.tail;',
          '}',
          '_count() {',
          '  const tails = this._tails;',
          '  return tails.length;',
          '}',
        ],
      ),
    ],
    ['TinyTail', 'TinyTag'],
    'TinyTag',
    '<TinyTag wdTail={<TinyTail />}>Text</TinyTag>',
    ['TinyTail'],
  );
  assert.match(tag, /<span class="wd-tag-end"><wd-tail\b/, tag);
  assert.equal(tag.split('<wd-tail').length - 1, 1, tag);
  // The list holds the tail that stands in the slot, and not the one that stood off the page.
  assert.match(tag, /<span class="wd-tag-text" data-tails="1">/, tag);
});

// Failed while the content of a copy with no slot in its view was left out: no choice started, the
// chooser's list stayed empty, and it showed nothing of the value it was told.
test('the parts given to a copy whose view has no slot are found by its content query, which names the value it is told', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const dial = await drawnOf(
    page,
    [
      declaration(
        'class TinyChoice',
        'Component',
        [
          ...drawn('wd-choice', '<ng-template><ng-content></ng-content></ng-template>'),
          'inputs: { label: "label", value: "value" }',
          'host: { properties: { "attr.data-at": "_at()" } }',
        ],
        ["label = '';", 'value = null;', ...AT],
      ),
      declaration(
        'class TinyChooser',
        'Component',
        [
          ...drawn('wd-chooser', '<span class="wd-chooser-shown">{{ _shown }}</span>'),
          'queries: [{ propertyName: "_choices", predicate: TinyChoice, descendants: true }]',
        ],
        [
          '_choices;',
          '_value = null;',
          "_shown = '';",
          'ngAfterContentInit() {',
          '  this._choices.changes.subscribe(() => this._name());',
          '  this._name();',
          '}',
          'writeValue(value) {',
          '  this._value = value;',
          '  this._name();',
          '}',
          'registerOnChange() {}',
          '_name() {',
          '  const found = this._choices.toArray().find((one) => one.value === this._value);',
          "  this._shown = found ? found.label : '';",
          '}',
        ],
      ),
      declaration(
        'class TinyDial',
        'Component',
        drawn(
          'wd-dial',
          '<wd-chooser [ngModel]="at" (ngModelChange)="hear($event)">@for (one of all; track one.value) {<wd-choice [label]="one.label" [value]="one.value"></wd-choice>}</wd-chooser>',
        ),
        [
          'at = 2;',
          "all = [{ label: 'One', value: 1 }, { label: 'Two', value: 2 }];",
          'hear(value) {',
          '  this.at = value;',
          '}',
        ],
      ),
    ],
    ['TinyChoice', 'TinyChooser', 'TinyDial'],
    'TinyDial',
    '<TinyDial />',
    [],
  );
  assert.match(dial, /<span class="wd-chooser-shown">Two<\/span>/, dial);
  // The choices stand off the page: the chooser's view draws none of them.
  assert.doesNotMatch(dial, /<wd-choice\b/, dial);
});

/**
 * Leaves that keep the leaves they are given and draw, for each, a head and a body. A leaf keeps
 * the caption its content holds: a part that stands on a template, whose class takes that template.
 * A head draws its leaf's caption through `outlet` (the markup of the outlet), or the leaf's label
 * where it has none; a body draws the template of the leaf's content.
 */
const leaves = (outlet: string): string[] => [
  "import { QueryList, TemplateRef, ViewContainerRef, inject } from '@tiny/core';",
  declaration(
    'class TinyCaption',
    'Directive',
    ['selector: "[wdCaption]"'],
    ['template = inject(TemplateRef);'],
  ),
  declaration(
    'class TinyOutlet',
    'Directive',
    ['selector: "[tinyOutlet]"', 'inputs: { portal: ["tinyOutlet", "portal"] }'],
    ['_viewContainer = inject(ViewContainerRef);', 'portal = null;'],
  ),
  declaration(
    'class TinyLeaf',
    'Component',
    [
      ...drawn('wd-leaf', '<ng-template><ng-content></ng-content></ng-template>'),
      // Its class answers nothing its view reads: it is made as the leaves ask for it, and so are
      // the parts its own query asks for. Failed while those were not: no caption was found.
      'inputs: { label: "label" }',
      'queries: [{ propertyName: "caption", first: true, predicate: TinyCaption, descendants: true }]',
      'viewQueries: [{ propertyName: "content", first: true, predicate: TemplateRef, descendants: true, static: true }]',
    ],
    ["label = '';", 'caption;', 'content;'],
  ),
  declaration(
    'class TinyLeaves',
    'Component',
    [
      ...drawn(
        'wd-leaves',
        `<div class="wd-leaves-heads" [attr.data-at]="_at()">@for (leaf of _leaves; track leaf) {<span class="wd-leaves-head">@if (leaf.caption) {${outlet}} @else {<b class="wd-leaves-label">{{ leaf.label }}</b>}</span>}</div><div class="wd-leaves-bodies">@for (leaf of _leaves; track leaf) {<div class="wd-leaves-body"><ng-container [ngTemplateOutlet]="leaf.content"></ng-container></div>}</div>`,
      ),
      'queries: [{ propertyName: "_allLeaves", predicate: TinyLeaf, descendants: true }]',
    ],
    [
      '_allLeaves;',
      '_leaves = new QueryList();',
      'ngAfterContentInit() {',
      '  this._allLeaves.changes.subscribe((found) => {',
      '    this._leaves.reset(found.toArray());',
      '    this._leaves.notifyOnChanges();',
      '  });',
      '}',
      ...AT,
    ],
  ),
];

/** The leaves drawn in a real page: one with a caption and a body, one with a label only. */
const drawnLeaves = (page: BrowserSession, outlet: string): Promise<string> =>
  drawnOf(
    page,
    leaves(outlet),
    ['TinyCaption', 'TinyOutlet', 'TinyLeaf', 'TinyLeaves'],
    'TinyLeaves',
    '<TinyLeaves><TinyLeaf label="One"><TinyCaption>Cap</TinyCaption>Body</TinyLeaf><TinyLeaf label="Two">Other</TinyLeaf></TinyLeaves>',
    ['TinyLeaf', 'TinyCaption'],
  );

/** The caption stands in its leaf's head and nowhere else; the other head holds its label. */
function captionInHead(markup: string): void {
  assert.match(
    markup,
    /<span class="wd-leaves-head"><div[^>]*>Cap<\/div><\/span><span class="wd-leaves-head"><b class="wd-leaves-label">Two<\/b><\/span>/,
    markup,
  );
  assert.equal(markup.split('Cap').length - 1, 1, markup);
  assert.match(markup, /<div class="wd-leaves-body">Body<\/div>/, markup);
  assert.match(markup, /<div class="wd-leaves-body">Other<\/div>/, markup);
}

// Failed while no class could take the template it stands on: the part's class did not start, the
// leaf's query kept nothing, and the caption stood in the leaf's body where it was written.
test('a part on a template that a copy keeps is drawn where an outlet is given the part, and nowhere else', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  captionInHead(await drawnLeaves(page, '<ng-template [tinyOutlet]="leaf.caption"></ng-template>'));
});

// Failed while the template a part's class asked for was lost: the head's outlet drew nothing and
// the caption stood in the leaf's body where it was written.
test('a part on a template that a copy keeps is drawn where an outlet is given the template it holds, and nowhere else', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  captionInHead(
    await drawnLeaves(
      page,
      '<ng-container [ngTemplateOutlet]="leaf.caption.template"></ng-container>',
    ),
  );
});

/** A shelf that keeps the veil in its content and draws its template only once it is veiled. */
const SHELF = [
  "import { TemplateRef, inject } from '@tiny/core';",
  declaration(
    'class TinyVeil',
    'Directive',
    ['selector: "[wdVeil]"'],
    ['template = inject(TemplateRef);'],
  ),
  declaration(
    'class TinyShelf',
    'Component',
    [
      ...drawn(
        'wd-shelf',
        '<div class="wd-shelf-body" [attr.data-at]="_at()"><ng-content></ng-content></div>@if (veiled) {<div class="wd-shelf-veil"><ng-container [ngTemplateOutlet]="veil.template"></ng-container></div>}',
      ),
      'inputs: { veiled: "veiled" }',
      'queries: [{ propertyName: "veil", first: true, predicate: TinyVeil, descendants: true }]',
    ],
    ['veiled = false;', 'veil;', ...AT],
  ),
];

// Failed while a part on a template stood where it was written until something drew its template:
// the shelf's body held the veil's element beside the books.
test("a part on a template a parent's query holds stands nowhere while the parent's view does not draw its template", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const shelf = (veiled: string): Promise<string> =>
    drawnOf(
      page,
      SHELF,
      ['TinyVeil', 'TinyShelf'],
      'TinyShelf',
      `<TinyShelf${veiled}>Books<TinyVeil>Dust</TinyVeil></TinyShelf>`,
      ['TinyVeil'],
    );
  const body = /<div class="wd-shelf-body" data-at="1">Books<\/div>/;
  const bare = await shelf('');
  assert.match(bare, body, bare);
  assert.doesNotMatch(bare, /Dust/, bare);
  const veiled = await shelf(' veiled');
  assert.match(veiled, body, veiled);
  assert.match(veiled, /<div class="wd-shelf-veil"><div[^>]*>Dust<\/div><\/div>/, veiled);
});

/** Writes on the element it stands on the name of each element that is taken off inside it. */
const NOTES_LEFT =
  '{(box) => { if (box === null) return; const left = []; new MutationObserver((all) => { for (const one of all) left.push(...[...one.removedNodes].map((node) => node.nodeName)); box.dataset.left = left.join(" "); }).observe(box, { childList: true, subtree: true }); }}';

// Failed while the part's own element stood there: a `div` for a moment, which no table may hold.
test('while its class waits, a part on a template its parent draws leaves an element there that draws nothing', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const shelf = await drawnOf(
    page,
    SHELF,
    ['TinyVeil', 'TinyShelf'],
    'TinyShelf',
    `<section ref=${NOTES_LEFT}><TinyShelf>Books<TinyVeil>Dust</TinyVeil></TinyShelf></section>`,
    ['TinyVeil'],
  );
  assert.match(shelf, /<section data-left="TEMPLATE">/, shelf);
});
