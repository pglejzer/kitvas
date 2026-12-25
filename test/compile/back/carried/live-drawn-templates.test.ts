// What a copy whose class draws the content templates of the parts it finds draws, in a real page:
// the parts it is given start off the page as its content, each part's class is given the template
// of its own view, which a view query asks for by the reference name of the `<ng-template>` that
// holds that view, and the copy draws each part's content where its own elements draw that
// template, in order. Two shapes: a parent that maps the parts it finds to their templates in its
// code and draws that list, and one that draws the member of each part it finds in its view; a
// part the parent's slot puts on the page too, which then holds nothing there; and a part of the
// copy's own view whose class takes its element off the page. Needs
// Chrome, Edge or Chromium; skips when none starts. The packages, the classes and their names are
// invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { LEAVES } from '../../helpers/carried-package.ts';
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

/** A view that is only a template of the content, which `field` keeps by the name `ref`. */
const onlyContent = (tag: string, ref: string, field: string): string[] => [
  ...drawn(tag, `<ng-template #${ref}><ng-content></ng-content></ng-template>`),
  `viewQueries: [{ propertyName: "${field}", first: true, predicate: ["${ref}"], descendants: true, isSignal: true }]`,
];

/** A content query that keeps every match of `predicate` in `field`. */
const every = (field: string, predicate: string): string =>
  `queries: [{ propertyName: "${field}", predicate: ${predicate}, descendants: true, isSignal: true }]`;

/** The markup of `name` of the package `source`, drawn in a real page with `code`. */
async function drawnFrom(
  page: BrowserSession,
  source: PackageSource,
  name: string,
  code: string,
  imports: string[],
): Promise<string> {
  const compiled = describeIr(irOfPackage(source), noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code, imports });
}

/** The markup of `name`, of the package `lines` make, drawn in a real page with `code`. */
function drawnOf(
  page: BrowserSession,
  lines: string[],
  exported: string[],
  name: string,
  code: string,
  imports: string[],
): Promise<string> {
  const head = [
    "import * as i0 from '@tiny/core';",
    "import { computed, contentChildren, viewChild } from '@tiny/core';",
    ...lines,
  ];
  return drawnFrom(page, packageOf('wd-drawn', head, exported), name, code, imports);
}

// Failed while the copy dropped what it was given (no pane's class started, so its query found
// none) and no pane's class was given the template its view query names: the panes drew nothing.
test("a parent that maps the parts it finds to their templates in its code draws each part's content in its own elements, in order", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const panes = await drawnOf(
    page,
    [
      declaration('class TinyPane', 'Component', onlyContent('wd-pane', 'body', 'bodyTemplate'), [
        'bodyTemplate = viewChild("body");',
      ]),
      declaration(
        'class TinyPanes',
        'Component',
        [
          ...drawn(
            'wd-panes',
            '@for (pane of panes(); track $index) {<div class="wd-panes__pane"><ng-container *ngTemplateOutlet="pane"></ng-container></div>}',
          ),
          every('paneItems', 'TinyPane'),
        ],
        [
          'paneItems = contentChildren(TinyPane);',
          'panes = computed(() => this.paneItems().map((pane) => pane.bodyTemplate()));',
        ],
      ),
    ],
    ['TinyPane', 'TinyPanes'],
    'TinyPanes',
    '<TinyPanes><TinyPane>First</TinyPane><TinyPane>Second</TinyPane></TinyPanes>',
    ['TinyPane'],
  );
  assert.match(
    panes,
    /<wd-panes[^>]*><div class="wd-panes__pane">First<\/div><div class="wd-panes__pane">Second<\/div><\/wd-panes>/,
    panes,
  );
  // No pane stands on the page: its content shows only where the parent draws its template.
  assert.doesNotMatch(panes, /<wd-pane[\s>]/, panes);
});

// Failed while such a part kept its content too: the words showed in the head and in the body.
test("a part that stands on the page in a parent's slot holds nothing there while the parent draws its template elsewhere", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const box = await drawnOf(
    page,
    [
      declaration('class TinyHead', 'Component', onlyContent('wd-head', 'words', 'wordsTemplate'), [
        'wordsTemplate = viewChild("words");',
      ]),
      declaration(
        'class TinyBox',
        'Component',
        [
          ...drawn(
            'wd-box',
            '<div class="wd-box__head"><ng-container *ngTemplateOutlet="head()"></ng-container></div><div class="wd-box__body"><ng-content></ng-content></div>',
          ),
          every('heads', 'TinyHead'),
        ],
        [
          'heads = contentChildren(TinyHead);',
          'head = computed(() => this.heads()[0]?.wordsTemplate());',
        ],
      ),
    ],
    ['TinyHead', 'TinyBox'],
    'TinyBox',
    '<TinyBox><TinyHead>Words</TinyHead></TinyBox>',
    ['TinyHead'],
  );
  assert.match(box, /<div class="wd-box__head">Words<\/div>/, box);
  assert.match(box, /<div class="wd-box__body"><wd-head[^>]*><\/wd-head><\/div>/, box);
});

// Failed while the directive on the parent's element opened the part it takes: a part drew its
// template only once opened, so each leaf's element stood empty.
test("a parent whose directive takes each part it finds draws each part's content by the getter that gives its template", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const leaves = await drawnFrom(
    page,
    LEAVES,
    'TinyLeaves',
    '<TinyLeaves><TinyLeaf>First</TinyLeaf><TinyLeaf>Second</TinyLeaf></TinyLeaves>',
    ['TinyLeaf'],
  );
  assert.match(
    leaves,
    /<wd-leaves[^>]*><div class="wd-leaves__leaf"[^>]*>First<\/div><div class="wd-leaves__leaf"[^>]*>Second<\/div><\/wd-leaves>/,
    leaves,
  );
});

// Failed while a name on a part off the page found nothing: the list read no template of its rows
// and drew nothing.
test('a part of the view whose class takes its own element off the page shows where the view draws its template, found by its name', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const list = await drawnOf(
    page,
    [
      "import { ElementRef, Renderer2, inject } from '@tiny/core';",
      declaration(
        'class TinyRows',
        'Component',
        [
          ...drawn(
            'wd-rows',
            '<ng-template #rowsTemplate><ul class="wd-rows__list"><li [attr.data-at]="_at()">Row</li></ul></ng-template>',
          ),
          'viewQueries: [{ propertyName: "template", first: true, predicate: ["rowsTemplate"], descendants: true, static: true }]',
        ],
        [
          'template;',
          'constructor() {',
          '  const el = inject(ElementRef).nativeElement;',
          '  const renderer = inject(Renderer2);',
          '  renderer.removeChild(renderer.parentNode(el), el);',
          '}',
          '_at() {',
          '  const at = 1;',
          '  return at;',
          '}',
        ],
      ),
      declaration(
        'class TinyList',
        'Component',
        drawn(
          'wd-list',
          '<div class="wd-list__box" [attr.data-of]="_of()"><ng-template [ngTemplateOutlet]="rows.template"></ng-template></div><wd-rows #rows></wd-rows><p>After</p>',
        ),
        ['_of() {', '  const of = 2;', '  return of;', '}'],
      ),
    ],
    ['TinyRows', 'TinyList'],
    'TinyList',
    '<TinyList />',
    [],
  );
  assert.match(
    list,
    /<wd-list[^>]*><div class="wd-list__box" data-of="2"><ul class="wd-rows__list"><li data-at="1">Row<\/li><\/ul><\/div><p>After<\/p><\/wd-list>/,
    list,
  );
});

// Failed while a part held its content in place until something drew its template: the parts the
// parent's query does not keep showed theirs in the body.
test("a part a parent's query finds holds nothing where it stands though the parent draws only the first one's template", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const box = await drawnOf(
    page,
    [
      declaration('class TinyLeaf', 'Component', onlyContent('wd-leaf', 'words', 'wordsTemplate'), [
        'wordsTemplate = viewChild("words");',
      ]),
      declaration(
        'class TinyBook',
        'Component',
        [
          ...drawn(
            'wd-book',
            '<div class="wd-book__open"><ng-container *ngTemplateOutlet="open()"></ng-container></div><div class="wd-book__body"><ng-content></ng-content></div>',
          ),
          every('leaves', 'TinyLeaf'),
        ],
        [
          'leaves = contentChildren(TinyLeaf);',
          'open = computed(() => this.leaves()[0]?.wordsTemplate());',
        ],
      ),
    ],
    ['TinyLeaf', 'TinyBook'],
    'TinyBook',
    '<TinyBook><TinyLeaf>One</TinyLeaf><TinyLeaf>Two</TinyLeaf></TinyBook>',
    ['TinyLeaf'],
  );
  assert.match(box, /<div class="wd-book__open">One<\/div>/, box);
  assert.match(
    box,
    /<div class="wd-book__body"><wd-leaf[^>]*><\/wd-leaf><wd-leaf[^>]*><\/wd-leaf><\/div>/,
    box,
  );
});

// Failed for the same two reasons as the first: the thumbs drew an empty item for no slide.
test("a parent that draws the template member of each part it finds in its view draws each part's content in its own elements, in order", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const thumbs = await drawnOf(
    page,
    [
      declaration(
        'class TinySlide',
        'Component',
        onlyContent('wd-slide', 'content', 'templateRef'),
        ['templateRef = viewChild("content");'],
      ),
      declaration(
        'class TinyThumbs',
        'Component',
        [
          ...drawn(
            'wd-thumbs',
            '@for (item of slides(); track item) {<span class="wd-thumbs__item"><ng-container *ngTemplateOutlet="item.templateRef()"></ng-container></span>}',
          ),
          every('slides', 'TinySlide'),
        ],
        ['slides = contentChildren(TinySlide);'],
      ),
    ],
    ['TinySlide', 'TinyThumbs'],
    'TinyThumbs',
    '<TinyThumbs><TinySlide>North</TinySlide><TinySlide>South</TinySlide><TinySlide>West</TinySlide></TinyThumbs>',
    ['TinySlide'],
  );
  assert.match(
    thumbs,
    /<wd-thumbs[^>]*><span class="wd-thumbs__item">North<\/span><span class="wd-thumbs__item">South<\/span><span class="wd-thumbs__item">West<\/span><\/wd-thumbs>/,
    thumbs,
  );
  assert.doesNotMatch(thumbs, /<wd-slide[\s>]/, thumbs);
});
