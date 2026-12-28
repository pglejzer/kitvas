// A query a class declares as a signal (the framework's query functions) is read by calling it: the
// class runtime gives such a query what it finds as a signal of it, a view query and a content query
// alike, the first one and a list, in a real page; a first one of a copy given nothing finds
// nothing. Needs Chrome, Edge or Chromium; skips when none starts. The packages, the classes and
// their names are invented.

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

/** The framework's names the invented package imports, its query functions among them. */
const CORE =
  "import { ElementRef, effect, inject, linkedSignal, viewChild, viewChildren, contentChildren } from '@tiny/core';";

/** The markup of `name`, of the package `lines` make, drawn in a real page with `code`. */
async function drawnOf(
  page: BrowserSession,
  lines: string[],
  exported: string[],
  name: string,
  code: string,
): Promise<string> {
  const head = ["import * as i0 from '@tiny/core';", CORE, ...lines];
  const compiled = describeIr(irOfPackage(packageOf('wd-signal', head, exported)), noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code, imports: [] });
}

/** A face the views below draw twice, each with its label. */
const FACE = declaration(
  'class TinyFace',
  'Component',
  [
    ...drawn('wd-face', '<span class="wd-face-dot" [attr.data-at]="_at()"></span>'),
    'inputs: { label: "label" }',
  ],
  ["label = '';", ...AT],
);

// Failed while the runtime gave a signal view query the element's handle itself: the class's code
// called it, which threw, so the class wrote nothing on its element (as a press that should open a
// panel and focus a field did nothing).
test('a first view query declared as a signal is read by calling it: the class reaches the element its template names', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const field = await drawnOf(
    page,
    [
      declaration(
        'class TinyField',
        'Component',
        [
          ...drawn('wd-field', '<input class="wd-field-entry" #entry [attr.data-at]="_at()" />'),
          'viewQueries: [{ propertyName: "_entry", first: true, predicate: ["entry"], descendants: true, isSignal: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_entry = viewChild("entry");',
          'ngAfterViewInit() {',
          "  this._host.setAttribute('data-entry', this._entry().nativeElement.tagName);",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyField'],
    'TinyField',
    '<TinyField />',
  );
  assert.match(field, /<wd-field[^>]* data-entry="INPUT"/, field);
});

// Failed while the runtime gave a signal list view query the list itself: the class's code called
// it, which threw, so the class wrote nothing of the parts its view draws.
test('a list view query declared as a signal is read by calling it: the class reads each part its view draws', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const deck = await drawnOf(
    page,
    [
      FACE,
      declaration(
        'class TinyDeck',
        'Component',
        [
          ...drawn(
            'wd-deck',
            '<div class="wd-deck-row" [attr.data-at]="_at()"><wd-face label="one"></wd-face><wd-face label="two"></wd-face></div>',
          ),
          'viewQueries: [{ propertyName: "_faces", predicate: TinyFace, descendants: true, isSignal: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_faces = viewChildren(TinyFace);',
          'ngAfterViewInit() {',
          "  this._host.setAttribute('data-faces', this._faces().map((face) => face.label).join(','));",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyFace', 'TinyDeck'],
    'TinyDeck',
    '<TinyDeck />',
  );
  assert.match(deck, /<wd-deck[^>]* data-faces="one,two"/, deck);
});

// Failed while the runtime gave a signal content query the list itself: the class's code called
// it, which threw, so the class wrote nothing of the parts it is given.
test('a list content query declared as a signal is read by calling it: the class reads each part it is given', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const shelf = await drawnOf(
    page,
    [
      FACE,
      declaration(
        'class TinyShelf',
        'Component',
        [
          ...drawn(
            'wd-shelf',
            '<div class="wd-shelf-row" [attr.data-at]="_at()"><ng-content></ng-content></div>',
          ),
          'queries: [{ propertyName: "_faces", predicate: TinyFace, isSignal: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_faces = contentChildren(TinyFace);',
          'ngAfterViewInit() {',
          "  this._host.setAttribute('data-faces', this._faces().map((face) => face.label).join(','));",
          '}',
          ...AT,
        ],
      ),
      declaration(
        'class TinyCase',
        'Component',
        drawn(
          'wd-case',
          '<div class="wd-case-box" [attr.data-at]="_at()"><wd-shelf><wd-face label="one"></wd-face><wd-face label="two"></wd-face></wd-shelf></div>',
        ),
        AT,
      ),
    ],
    ['TinyFace', 'TinyShelf', 'TinyCase'],
    'TinyCase',
    '<TinyCase />',
  );
  assert.match(shelf, /<wd-shelf[^>]* data-faces="one,two"/, shelf);
});

/** A post that looks bare while the content it is given holds no face. */
const POST = declaration(
  'class TinyPost',
  'Component',
  [
    ...drawn(
      'wd-post',
      '<div class="wd-post-in" [class]="_looks()"><ng-content select="wd-face"></ng-content></div>',
    ),
    'queries: [{ propertyName: "_face", first: true, predicate: TinyFace, descendants: true, isSignal: true }]',
  ],
  [
    '_face = contentChild(TinyFace);',
    '_looks() {',
    '  const bare = this._face() === undefined;',
    "  return { 'wd-post-bare': bare, 'wd-post-held': !bare };",
    '}',
  ],
);

// Failed while each signal a class holds was read as the class was made: this one read the list
// before there was one, which threw, and the class never started.
test('a value a class works out from the parts it is given is worked out once they are there', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const row = await drawnOf(
    page,
    [
      FACE,
      declaration(
        'class TinySplit',
        'Component',
        [
          ...drawn(
            'wd-split',
            '<p class="wd-split-row" [attr.data-sizes]="told()"><ng-content></ng-content></p>',
          ),
          'queries: [{ propertyName: "_faces", predicate: TinyFace, isSignal: true }]',
        ],
        [
          '_faces = contentChildren(TinyFace);',
          '_sizes = linkedSignal({ source: () => this._faces(), computation: (faces) => faces.map((face) => face.label) });',
          'told() {',
          '  const sizes = this._sizes();',
          "  return sizes.join(' ');",
          '}',
        ],
      ),
      declaration(
        'class TinyCase',
        'Component',
        drawn(
          'wd-case',
          '<div [attr.data-at]="_at()"><wd-split><wd-face label="a"></wd-face><wd-face label="b"></wd-face></wd-split></div>',
        ),
        AT,
      ),
    ],
    ['TinyFace', 'TinySplit', 'TinyCase'],
    'TinyCase',
    '<TinyCase />',
  );
  assert.match(row, /data-sizes="a b"/, row);
});

test('a first content query declared as a signal finds nothing in a copy given nothing, and the part in one given it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const lines = ["import { contentChild } from '@tiny/core';", FACE, POST];
  const exported = ['TinyFace', 'TinyPost'];
  const bare = await drawnOf(page, lines, exported, 'TinyPost', '<TinyPost />');
  // Failed while the query stayed unfound in a copy given nothing: what the class answers from it
  // was lost for good. And failed while a class bound to an object of names gave none.
  assert.match(bare, /<div class="wd-post-in wd-post-bare"/, bare);
  const held = await drawnOf(
    page,
    [
      ...lines,
      declaration(
        'class TinyFence',
        'Component',
        drawn(
          'wd-fence',
          '<div class="wd-fence-row" [attr.data-at]="_at()"><wd-post><wd-face label="one"></wd-face></wd-post></div>',
        ),
        AT,
      ),
    ],
    [...exported, 'TinyFence'],
    'TinyFence',
    '<TinyFence />',
  );
  assert.match(held, /<div class="wd-post-in wd-post-held"/, held);
});

/** A query of the box below, a first one read as a signal. */
const asked = (member: string, type: string, more = ''): string =>
  `{ propertyName: "${member}", first: true, predicate: ${type}, descendants: true, isSignal: true${more} }`;

// Failed while a part that stood off the page, for no slot drew it yet, was not found, and a query
// that found none stayed lost beside one that found its part: the box drew its bare form. And failed
// while a query that reads the element held the directive itself, or the element its slot left.
test('a box that draws its slots by what its signal queries find is drawn round the parts it is given, and holds the element that stands on the page', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const form = await drawnOf(
    page,
    [
      "import { contentChild } from '@tiny/core';",
      declaration('class TinyLead', 'Directive', ['selector: "[wdLead]"']),
      declaration('class TinyTail', 'Directive', ['selector: "[wdTail]"']),
      declaration('class TinyEntry', 'Directive', ['selector: "[wdEntry]"']),
      declaration(
        'class TinyBox',
        'Component',
        [
          ...drawn(
            'wd-box',
            '@if (_ends()) {<span class="wd-box-in" [attr.data-entry]="_held()"><ng-content select="[wdLead]"></ng-content><ng-content select="[wdEntry]"></ng-content></span>} @else {<ng-content select="[wdEntry]"></ng-content>}',
          ),
          `queries: [${[
            asked('_lead', 'TinyLead'),
            asked('_tail', 'TinyTail'),
            asked('_field', 'TinyEntry', ', read: ElementRef'),
          ].join(', ')}]`,
        ],
        [
          '_lead = contentChild(TinyLead);',
          '_tail = contentChild(TinyTail);',
          '_field = contentChild(TinyEntry, { read: ElementRef });',
          '_ends() {',
          '  const tail = this._tail();',
          '  return !!tail || !!this._lead();',
          '}',
          '_held() {',
          '  const field = this._field();',
          '  return String(field.nativeElement.isConnected);',
          '}',
        ],
      ),
      declaration(
        'class TinyForm',
        'Component',
        drawn(
          'wd-form',
          '<div class="wd-form-row" [attr.data-at]="_at()"><wd-box><i wdLead></i><input wdEntry /></wd-box></div>',
        ),
        AT,
      ),
    ],
    ['TinyLead', 'TinyTail', 'TinyEntry', 'TinyBox', 'TinyForm'],
    'TinyForm',
    '<TinyForm />',
  );
  const box =
    /<span class="wd-box-in"[^>]* data-entry="true"[^>]*><i[^>]*><\/i><input[^>]*><\/span>/;
  assert.match(form, box, form);
  assert.equal(form.match(/<input/g)?.length, 1, form);
});

// Failed while a signal list query was a reader no effect noted, filled in place: the effect ran
// once, before the parts it is given started, saw none, and never ran again (as panes that size
// themselves from the parts they are given stayed unsized).
test('an effect that reads a list content query declared as a signal runs again once the parts it is given start', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const rack = await drawnOf(
    page,
    [
      FACE,
      declaration(
        'class TinyRack',
        'Component',
        [
          ...drawn(
            'wd-rack',
            '<div class="wd-rack-row" [attr.data-at]="_at()"><ng-content></ng-content></div>',
          ),
          'queries: [{ propertyName: "_faces", predicate: TinyFace, isSignal: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_faces = contentChildren(TinyFace);',
          'constructor() {',
          '  effect(() => {',
          "    this._host.setAttribute('data-faces', String(this._faces().length));",
          '  });',
          '}',
          ...AT,
        ],
      ),
      declaration(
        'class TinyStand',
        'Component',
        drawn(
          'wd-stand',
          '<div class="wd-stand-box" [attr.data-at]="_at()"><wd-rack><wd-face label="one"></wd-face><wd-face label="two"></wd-face><wd-face label="three"></wd-face></wd-rack></div>',
        ),
        AT,
      ),
    ],
    ['TinyFace', 'TinyRack', 'TinyStand'],
    'TinyStand',
    '<TinyStand />',
  );
  assert.match(rack, /<wd-rack[^>]* data-faces="3"/, rack);
});

// Failed while a required query was not carried, and while a query for one part was filled with
// another signal than the one the effect had read: the effect saw no part, and never ran again.
test('an effect that reads a required content query for one part runs again once that part starts', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const dial = await drawnOf(
    page,
    [
      "import { contentChild } from '@tiny/core';",
      FACE,
      declaration(
        'class TinyKnob',
        'Component',
        [
          ...drawn(
            'wd-knob',
            '<div class="wd-knob-in" [attr.data-at]="_at()"><ng-content></ng-content></div>',
          ),
          `queries: [${asked('_face', 'TinyFace')}]`,
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_face = contentChild.required(TinyFace);',
          'constructor() {',
          '  effect(() => {',
          '    const face = this._face();',
          "    if (face) this._host.setAttribute('data-face', face.label);",
          '  });',
          '}',
          ...AT,
        ],
      ),
      declaration(
        'class TinyDial',
        'Component',
        drawn(
          'wd-dial',
          '<div class="wd-dial-row" [attr.data-at]="_at()"><wd-knob><wd-face label="one"></wd-face></wd-knob></div>',
        ),
        AT,
      ),
    ],
    ['TinyFace', 'TinyKnob', 'TinyDial'],
    'TinyDial',
    '<TinyDial />',
  );
  assert.match(dial, /<wd-knob[^>]* data-face="one"/, dial);
});

// Failed while a signal list view query was filled in place with no change an effect could see:
// the effect counted the marks before the view drew them, and kept that count.
test('an effect that reads a list view query by name declared as a signal runs again once the view draws what it names', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const strip = await drawnOf(
    page,
    [
      declaration(
        'class TinyStrip',
        'Component',
        [
          ...drawn(
            'wd-strip',
            '<ul class="wd-strip-list" [attr.data-at]="_at()"><li #mark>a</li><li #mark>b</li></ul>',
          ),
          'viewQueries: [{ propertyName: "_marks", predicate: ["mark"], descendants: true, isSignal: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_marks = viewChildren("mark");',
          'constructor() {',
          '  effect(() => {',
          "    this._host.setAttribute('data-marks', String(this._marks().length));",
          '  });',
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyStrip'],
    'TinyStrip',
    '<TinyStrip />',
  );
  assert.match(strip, /<wd-strip[^>]* data-marks="2"/, strip);
});
