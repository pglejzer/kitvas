// What a carried class writes on its host, in a real page: its inline styles, the classes it adds
// (and later drops) and the elements it appends reach the element the copy draws, which is its host
// once drawn; and a class finds the copies drawn in its copy's content through its content queries
// (and those of the class it extends), never what its own view draws, and what it writes on theirs
// reaches them too. A class reaches what its own view draws through its view queries, and its
// template reads an element or a copy by the name it gives it. A directive of the package an element
// of the view makes runs its own code there, where a view query of the class finds it, and what a
// part writes on its parent as it starts is read there. A class whose view reads none of its members
// lays out the parts it holds from its hook once its content is checked, and one turns a copy its
// view draws that a query finds by a token the copy's class gives. A copy that keeps the parts it is
// given draws what its class writes on their instances, runs their methods on those instances, and
// is not drawn again without end by a part off the page. Needs Chrome, Edge or Chromium;
// skips when none starts. The packages, the classes and their names are invented.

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
import {
  DIAL,
  GRID,
  PAD,
  PIPED_TABS,
  RAIL,
  SHELL,
  STEPS,
  TABS,
  VIEWS,
} from '../../helpers/carried-package.ts';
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

const COMPILED = describeIr(
  irOfPackage(
    packageOf(
      'wd-bar',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, inject } from '@tiny/core';",
        'function elementOf(handle) { return handle instanceof ElementRef ? handle.nativeElement : handle; }',
        declaration(
          'class TinyBar',
          'Component',
          drawn('wd-bar', '<div class="wd-bar-track" [attr.data-size]="_size()"></div>'),
          [
            '_host = elementOf(inject(ElementRef));',
            'ngOnInit() {',
            "  this._host.style.width = '120px';",
            "  this._host.classList.add('wd-bar-ready');",
            "  this._host.classList.add('wd-bar-moving');",
            "  const mark = this._host.ownerDocument.createElement('span');",
            "  mark.className = 'wd-bar-mark';",
            '  this._host.appendChild(mark);',
            '}',
            'ngAfterViewInit() {',
            "  this._host.classList.remove('wd-bar-moving');",
            '}',
            '_size() {',
            '  const size = 1;',
            '  return size;',
            '}',
          ],
        ),
      ],
      ['TinyBar'],
    ),
  ),
  noValues,
);

test("what the class writes on its host reaches the element the copy draws: styles, classes, appended elements, its element's handle being the framework's", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(COMPILED, 'TinyBar').examples;
  assert.ok(first, 'TinyBar has an example');
  const drawnBar = await drawLive(page, COMPILED, 'TinyBar', { ...first, code: '<TinyBar />' });
  const root = /<wd-bar([^>]*)>(.*)<\/wd-bar>/s.exec(drawnBar);
  assert.ok(root, `the copy draws its root: ${drawnBar}`);
  const [, attributes = '', inside = ''] = root;
  assert.match(attributes, /style="width: 120px;"/);
  assert.match(attributes, /class="[^"]*\bwd-bar-ready\b/);
  // A class the class dropped once drawn leaves the element too.
  assert.doesNotMatch(attributes, /wd-bar-moving/);
  assert.match(
    inside,
    /<div class="wd-bar-track" data-size="1"><\/div><span class="wd-bar-mark"><\/span>/,
  );
});

test('a class finds the copies drawn inside it through its queries, writes on their elements, and reads its own on the page', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(RAIL), noValues);
  const [first] = componentOf(compiled, 'TinyRail').examples;
  assert.ok(first, 'TinyRail has an example');
  const code = '<TinyRail><TinyKnob /><TinyKnob /></TinyRail>';
  const drawnRail = await drawLive(page, compiled, 'TinyRail', {
    ...first,
    code,
    imports: ['TinyKnob'],
  });
  // Both knobs counted, its own element read on the page, and the first knob placed.
  assert.match(drawnRail, /<wd-rail[^>]* data-knobs="2"/);
  assert.match(drawnRail, /data-count="2"/);
  assert.match(
    drawnRail,
    /<wd-knob[^>]* style="left: 7px;"[^>]*>.*<\/wd-knob><wd-knob(?![^>]*style)/s,
  );
});

test("a content query finds what the copy is given, never what its own view draws; a base class's list query starts empty", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(SHELL), noValues);
  const [first] = componentOf(compiled, 'TinyShell').examples;
  assert.ok(first, 'TinyShell has an example');
  const bodies = (html: string): number => html.split('<wd-shell-body').length - 1;
  // Given no body, the shell keeps the one its own view draws.
  const alone = await drawLive(page, compiled, 'TinyShell', {
    ...first,
    code: '<TinyShell>Hello</TinyShell>',
  });
  assert.equal(bodies(alone), 1, alone);
  assert.match(alone, /data-marks="0"/);
  // Given one, it draws only that one.
  const given = await drawLive(page, compiled, 'TinyShell', {
    ...first,
    code: '<TinyShell><TinyShellBody /></TinyShell>',
    imports: ['TinyShellBody'],
  });
  assert.equal(bodies(given), 1, given);
  // Failed while a query asked for a class's every subclass: a body that only extends the class
  // is not one, as the framework matches, so the shell draws its own beside it.
  const wide = await drawLive(page, compiled, 'TinyShell', {
    ...first,
    code: '<TinyShell><TinyWideBody /></TinyShell>',
    imports: ['TinyWideBody'],
  });
  assert.equal(bodies(wide), 1, wide);
  assert.match(wide, /<wd-wide-body/);
  // One that gives itself as the class is.
  const own = await drawLive(page, compiled, 'TinyShell', {
    ...first,
    code: '<TinyShell><TinyOwnBody /></TinyShell>',
    imports: ['TinyOwnBody'],
  });
  assert.equal(bodies(own), 0, own);
  assert.match(own, /<wd-own-body/);
});

const VIEWED = describeIr(irOfPackage(VIEWS), noValues);

/** The markup of `name` drawn alone in a real page. */
async function drawnAlone(page: BrowserSession, name: string): Promise<string> {
  const [first] = componentOf(VIEWED, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, VIEWED, name, { ...first, code: `<${name} />` });
}

test('a view query finds the element its view names: a host listener of the class focuses it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const field = await drawnAlone(page, 'TinyField');
  assert.match(field, /<input class="wd-field-entry"[^>]* data-focused="true"/);
});

test('a list view query of a class finds the copies its view draws, in their order', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const deck = await drawnAlone(page, 'TinyDeck');
  assert.match(deck, /<wd-deck[^>]* data-faces="one,two"/);
  assert.match(deck, /<div class="wd-deck-row" data-count="2">/);
});

test('a template reads an element and a copy by the names it gives them, in a binding and in a listener', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const toolbar = await drawnAlone(page, 'TinyToolbar');
  const button = /<button class="wd-toolbar-button"[^>]*>/.exec(toolbar)?.[0] ?? '';
  assert.match(button, / data-tag="BUTTON"/, toolbar);
  assert.match(button, / data-size="3"/, toolbar);
  // The class presses the button once drawn: its listener opens the menu.
  assert.match(toolbar, /<wd-menu[^>]* data-open="yes"/);
});

test('a directive of the package an element of the view makes does what its own code does: pressed on its trigger it marks the element, unless it is off, and at rest it adds nothing', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(PAD), noValues);
  const [first] = componentOf(compiled, 'TinyPad').examples;
  assert.ok(first, 'TinyPad has an example');
  /** The wave's element in the pad drawn with `code`. */
  const wave = async (code: string): Promise<string> => {
    const pad = await drawLive(page, compiled, 'TinyPad', { ...first, code });
    return /<div class="wd-pad-wave[^>]*><\/div>/.exec(pad)?.[0] ?? pad;
  };
  const atRest = await wave('<TinyPad />');
  assert.match(atRest, /^<div class="wd-pad-wave" aria-hidden="true"[^>]*><\/div>$/);
  assert.doesNotMatch(atRest, /wd-wave-on|trigger|disabled/i);
  // The pad presses its face, the trigger it gives the wave.
  assert.match(await wave('<TinyPad press />'), /^<div class="wd-pad-wave wd-wave-on"/);
  assert.equal(await wave('<TinyPad press off />'), atRest);
});

test('a class whose view reads none of its members lays out the parts it holds from its hook: each part and its own element get the styles it writes', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(GRID), noValues);
  const [first] = componentOf(compiled, 'TinyGrid').examples;
  assert.ok(first, 'TinyGrid has an example');
  const grid = await drawLive(page, compiled, 'TinyGrid', {
    ...first,
    code: '<TinyGrid><TinyCell>One</TinyCell><TinyCell>Two</TinyCell></TinyGrid>',
    imports: ['TinyCell'],
  });
  assert.match(grid, /<wd-grid[^>]* style="height: 20px;"/, grid);
  assert.match(
    grid,
    /<wd-cell[^>]* style="top: 0px;"[^>]*>.*<\/wd-cell><wd-cell[^>]* style="top: 10px;"/s,
    grid,
  );
});

test('a class that only an effect it starts runs, by the renderer, writes on its element and on one of its view', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, Renderer2, effect, inject } from '@tiny/core';",
    declaration('class TinyStay', 'Component', drawn('wd-stay', '<ng-content></ng-content>'), [
      '_host = inject(ElementRef).nativeElement;',
      '_renderer = inject(Renderer2);',
      'constructor() {',
      '  effect(() => {',
      '    this._place();',
      '  });',
      '}',
      '_place() {',
      "  this._renderer.setStyle(this._host, 'top', '4px');",
      '}',
    ]),
    declaration('class TinyTold', 'Component', drawn('wd-told', '<ng-content></ng-content>'), [
      '_host = inject(ElementRef).nativeElement;',
      '_renderer = inject(Renderer2);',
      'ngAfterContentInit() {',
      "  effect(() => this._renderer.setAttribute(this._host, 'data-count', '4'));",
      '}',
    ]),
    declaration(
      'class TinyBound',
      'Component',
      [
        ...drawn('wd-bound', '<p #box><ng-content></ng-content></p>'),
        'viewQueries: [{ propertyName: "box", first: true, predicate: ["box"], descendants: true, static: true }]',
      ],
      [
        'box;',
        '_renderer = inject(Renderer2);',
        'constructor() {',
        '  effect(() => this._place());',
        '}',
        '_place() {',
        "  this._renderer.setStyle(this.box.nativeElement, 'top', '6px');",
        '}',
      ],
    ),
  ];
  const names = ['TinyStay', 'TinyTold', 'TinyBound'];
  const compiled = describeIr(irOfPackage(packageOf('wd-stay', lines, names)), noValues);
  const [first] = componentOf(compiled, 'TinyStay').examples;
  assert.ok(first, 'TinyStay has an example');
  const stay = await drawLive(page, compiled, 'TinyStay', first);
  // Failed while only the hooks were read for what a class writes on the page: it was left out.
  assert.match(stay, /<wd-stay[^>]* style="top: 4px;"/, stay);
  const [toldFirst] = componentOf(compiled, 'TinyTold').examples;
  assert.ok(toldFirst, 'TinyTold has an example');
  const told = await drawLive(page, compiled, 'TinyTold', toldFirst);
  // Failed while an attribute was not read as written on the page.
  assert.match(told, /<wd-told[^>]* data-count="4"/, told);
  const [boundFirst] = componentOf(compiled, 'TinyBound').examples;
  assert.ok(boundFirst, 'TinyBound has an example');
  const bound = await drawLive(page, compiled, 'TinyBound', boundFirst);
  // Failed while the effect ran before the view was drawn: it threw, and nothing ran it again.
  assert.match(bound, /<p[^>]* style="top: 6px;"/, bound);
});

test('a view query that asks for a token finds the copy its view draws whose class gives it: the class reads that copy and writes on its element', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(DIAL), noValues);
  const [first] = componentOf(compiled, 'TinyDial').examples;
  assert.ok(first, 'TinyDial has an example');
  const dial = await drawLive(page, compiled, 'TinyDial', { ...first, code: '<TinyDial />' });
  assert.match(dial, /<wd-needle[^>]* style="transform: rotate\(30deg\);"/, dial);
});

/** The tabs of `source` drawn with two tabs: the second label marked picked, and no tab on the page. */
async function picksTheSecond(page: BrowserSession, source: PackageSource): Promise<void> {
  const compiled = describeIr(irOfPackage(source), noValues);
  const [first] = componentOf(compiled, 'TinyTabs').examples;
  assert.ok(first, 'TinyTabs has an example');
  const tabs = await drawLive(page, compiled, 'TinyTabs', {
    ...first,
    code: '<TinyTabs><TinyTab label="One">First</TinyTab><TinyTab label="Two">Second</TinyTab></TinyTabs>',
    imports: ['TinyTab'],
  });
  assert.match(
    tabs,
    /<span class="wd-tabs-label">One<\/span><span class="wd-tabs-label wd-tabs-label-picked">Two<\/span>/,
    tabs,
  );
  assert.doesNotMatch(tabs, /<wd-tab[\s>]|First|Second/, tabs);
}

test('a copy that keeps the parts it is given draws what its class writes on their instances, and draws no part on the page', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  await picksTheSecond(page, TABS);
});

test("a class that pipes its list's changes through an operator made as a library of streams makes one hears them", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  await picksTheSecond(page, PIPED_TABS);
});

/** The steps drawn with three steps, once the second head is pressed. */
async function drawnSteps(page: BrowserSession): Promise<string> {
  const compiled = describeIr(irOfPackage(STEPS), noValues);
  const [first] = componentOf(compiled, 'TinySteps').examples;
  assert.ok(first, 'TinySteps has an example');
  return drawLive(page, compiled, 'TinySteps', {
    ...first,
    code: '<TinySteps><TinyStep label="One" /><TinyStep label="Two" /><TinyStep label="Three" /></TinySteps>',
    imports: ['TinyStep'],
  });
}

test("each kept part stands once in its class's list, in drawn order, though the class it extends queries it too; a pressed head runs its part's method on that part's own instance", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const steps = await drawnSteps(page);
  const heads = [
    ...steps.matchAll(/<button class="([^"]*)"[^>]*? data-at="(\d+)"[^>]*>(\w+)<\/button>/g),
  ].map(([, classes = '', at = '', label = '']) =>
    [label, at, classes.includes('wd-steps-head-on') ? 'on' : 'off'].join(' '),
  );
  assert.deepEqual(heads, ['One 1 off', 'Two 2 on', 'Three 3 off'], steps);
});

test('a kept part off the page whose view names an element its class asks for never draws the copies again without end', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const steps = await drawnSteps(page);
  const drawings = Number(/data-drawn="(\d+)"/.exec(steps)?.[1]);
  assert.ok(drawings > 0 && drawings < 10, `the steps were drawn ${drawings} times`);
});

test('a part that registers with its parent as it starts is read by the parent: the copies draw again once their classes have started', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(
    irOfPackage(
      packageOf(
        'wd-range',
        [
          "import * as i0 from '@tiny/core';",
          "import { inject } from '@tiny/core';",
          declaration(
            'class TinyRange',
            'Component',
            drawn(
              'wd-range',
              '<span class="wd-range-sep" [class.wd-range-sep-hidden]="empty">-</span><ng-content></ng-content>',
            ),
            ['_first;', 'get empty() {', '  return this._first ? this._first.blank : false;', '}'],
          ),
          declaration(
            'class TinyRangeEnd',
            'Component',
            drawn('wd-range-end', '<i class="wd-range-end-mark" [attr.data-at]="_at()"></i>'),
            [
              '_range = inject(TinyRange);',
              'blank = true;',
              'ngOnInit() {',
              '  this._range._first = this;',
              '}',
              '_at() {',
              '  const at = 1;',
              '  return at;',
              '}',
            ],
          ),
        ],
        ['TinyRange', 'TinyRangeEnd'],
      ),
    ),
    noValues,
  );
  const [first] = componentOf(compiled, 'TinyRange').examples;
  assert.ok(first, 'TinyRange has an example');
  const range = await drawLive(page, compiled, 'TinyRange', {
    ...first,
    code: '<TinyRange><TinyRangeEnd /></TinyRange>',
    imports: ['TinyRangeEnd'],
  });
  assert.match(range, /<span class="wd-range-sep wd-range-sep-hidden"/, range);
});

test("what a class runs through the framework's zone, inside it or outside, runs at once", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(
    irOfPackage(
      packageOf(
        'wd-zoned',
        [
          "import * as i0 from '@tiny/core';",
          "import { ElementRef, NgZone, inject } from '@tiny/core';",
          declaration(
            'class TinyZoned',
            'Component',
            drawn('wd-zoned', '<i class="wd-zoned-mark" [attr.data-at]="_at()"></i>'),
            [
              '_host = inject(ElementRef).nativeElement;',
              '_zone = inject(NgZone);',
              'ngOnInit() {',
              "  this._zone.runOutsideAngular(() => this._host.classList.add('wd-zoned-out'));",
              "  this._zone.run(() => this._host.classList.add('wd-zoned-in'));",
              '}',
              '_at() {',
              '  const at = 1;',
              '  return at;',
              '}',
            ],
          ),
        ],
        ['TinyZoned'],
      ),
    ),
    noValues,
  );
  const [first] = componentOf(compiled, 'TinyZoned').examples;
  assert.ok(first, 'TinyZoned has an example');
  const zoned = await drawLive(page, compiled, 'TinyZoned', { ...first, code: '<TinyZoned />' });
  assert.match(zoned, /<wd-zoned[^>]* class="[^"]*\bwd-zoned-out\b[^"]*\bwd-zoned-in\b/, zoned);
});

test("a listener a class adds through the framework's renderer, asked for or made by its factory, hears what its element sends, on the page by its name and with its options", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(
    irOfPackage(
      packageOf(
        'wd-heard',
        [
          "import * as i0 from '@tiny/core';",
          "import { ElementRef, Renderer2, RendererFactory2, inject } from '@tiny/core';",
          declaration(
            'class TinyHeard',
            'Component',
            drawn('wd-heard', '<i class="wd-heard-mark" [attr.data-at]="_at()"></i>'),
            [
              '_host = inject(ElementRef).nativeElement;',
              '_renderer = inject(Renderer2);',
              '_made = inject(RendererFactory2).createRenderer(null, null);',
              'ngOnInit() {',
              "  this._renderer.listen(this._host, 'wd-ping', () => this._host.classList.add('wd-heard-on'));",
              "  this._host.dispatchEvent(new Event('wd-ping'));",
              "  this._made.listen('document', 'wd-near', (event) => event.target.setAttribute('data-near', 'heard'), { capture: true });",
              '}',
              // Sent from the element on the page, as a person's input is: an event that does not bubble
              // reaches the page only while it is captured.
              'ngAfterViewInit() {',
              "  setTimeout(() => document.querySelector('wd-heard').dispatchEvent(new Event('wd-near')));",
              '}',
              '_at() {',
              '  const at = 1;',
              '  return at;',
              '}',
            ],
          ),
        ],
        ['TinyHeard'],
      ),
    ),
    noValues,
  );
  const [first] = componentOf(compiled, 'TinyHeard').examples;
  assert.ok(first, 'TinyHeard has an example');
  const heard = await drawLive(page, compiled, 'TinyHeard', { ...first, code: '<TinyHeard />' });
  assert.match(heard, /<wd-heard[^>]* class="[^"]*\bwd-heard-on\b/, heard);
  assert.match(heard, /<wd-heard[^>]* data-near="heard"/, heard);
});

// Failed while the renderer only listened: making the element threw, and the veil was never drawn.
test("an element a class makes through the framework's renderer, written on and put before its view's own, is drawn there", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(
    irOfPackage(
      packageOf(
        'wd-veiled',
        [
          "import * as i0 from '@tiny/core';",
          "import { ElementRef, Renderer2, inject } from '@tiny/core';",
          declaration(
            'class TinyVeiled',
            'Component',
            drawn('wd-veiled', '<i class="wd-veiled-mark" [attr.data-at]="_at()"></i>'),
            [
              '_host = inject(ElementRef).nativeElement;',
              '_renderer = inject(Renderer2);',
              'ngAfterViewInit() {',
              "  const veil = this._renderer.createElement('div');",
              "  this._renderer.addClass(veil, 'wd-veil');",
              "  this._renderer.setAttribute(veil, 'data-veil', 'on');",
              "  this._renderer.setStyle(veil, 'z-index', '3');",
              "  const mark = this._host.querySelector('.wd-veiled-mark');",
              '  this._renderer.insertBefore(mark.parentNode, veil, mark);',
              '}',
              '_at() {',
              '  const at = 1;',
              '  return at;',
              '}',
            ],
          ),
        ],
        ['TinyVeiled'],
      ),
    ),
    noValues,
  );
  const [first] = componentOf(compiled, 'TinyVeiled').examples;
  assert.ok(first, 'TinyVeiled has an example');
  const veiled = await drawLive(page, compiled, 'TinyVeiled', { ...first, code: '<TinyVeiled />' });
  assert.match(
    veiled,
    /<wd-veiled[^>]*><div class="wd-veil" data-veil="on" style="z-index: 3;"><\/div><i class="wd-veiled-mark"/,
    veiled,
  );
});

test('what a class asks the framework to run after its next drawing runs then, a function or its phases in order', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(
    irOfPackage(
      packageOf(
        'wd-later',
        [
          "import * as i0 from '@tiny/core';",
          "import { ElementRef, afterNextRender, inject } from '@tiny/core';",
          declaration(
            'class TinyLater',
            'Component',
            drawn('wd-later', '<i class="wd-later-mark" [attr.data-at]="_at()"></i>'),
            [
              '_host = inject(ElementRef).nativeElement;',
              'ngOnInit() {',
              "  afterNextRender(() => this._host.classList.add('wd-later-run'));",
              '  afterNextRender({',
              "    write: () => 'phased',",
              "    read: (written) => this._host.classList.add('wd-later-' + written),",
              '  });',
              '}',
              '_at() {',
              '  const at = 1;',
              '  return at;',
              '}',
            ],
          ),
        ],
        ['TinyLater'],
      ),
    ),
    noValues,
  );
  const [first] = componentOf(compiled, 'TinyLater').examples;
  assert.ok(first, 'TinyLater has an example');
  const later = await drawLive(page, compiled, 'TinyLater', { ...first, code: '<TinyLater />' });
  assert.match(later, /<wd-later[^>]* class="[^"]*\bwd-later-run\b[^"]*\bwd-later-phased\b/, later);
});

test('what a class asks the framework to run as an effect after drawing runs then: a host its effect hid shows again', async (t) => {
  // Failed while the framework's effect after drawing was `$absent`: the host stayed hidden.
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(
    irOfPackage(
      packageOf(
        'wd-fade',
        [
          "import * as i0 from '@tiny/core';",
          "import { ElementRef, afterRenderEffect, effect, inject } from '@tiny/core';",
          declaration(
            'class TinyFade',
            'Component',
            drawn('wd-fade', '<i class="wd-fade-mark" [attr.data-at]="_at()"></i>'),
            [
              '_host = inject(ElementRef).nativeElement;',
              'constructor() {',
              "  effect(() => { this._host.style.display = 'none'; });",
              "  afterRenderEffect(() => { this._host.style.display = ''; this._host.classList.add('wd-fade-shown'); });",
              '}',
              '_at() {',
              '  const at = 1;',
              '  return at;',
              '}',
            ],
          ),
        ],
        ['TinyFade'],
      ),
    ),
    noValues,
  );
  const [first] = componentOf(compiled, 'TinyFade').examples;
  assert.ok(first, 'TinyFade has an example');
  const fade = await drawLive(page, compiled, 'TinyFade', { ...first, code: '<TinyFade />' });
  assert.match(fade, /<wd-fade[^>]* class="[^"]*\bwd-fade-shown\b/, fade);
  assert.doesNotMatch(fade, /<wd-fade[^>]* style="display: none;"/, fade);
});

test('a view query that asks for a directive of the package finds the one an element of its view makes: the class reads it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(
    irOfPackage(
      packageOf(
        'wd-ring',
        [
          "import * as i0 from '@tiny/core';",
          "import { ElementRef, inject } from '@tiny/core';",
          declaration(
            'class TinyGlow',
            'Directive',
            ['selector: "[wd-glow]"', 'inputs: { size: ["wdGlowSize", "size"] }'],
            ['size = 0;'],
          ),
          declaration(
            'class TinyRing',
            'Component',
            [
              ...drawn(
                'wd-ring',
                '<i class="wd-ring-glow" wd-glow [wdGlowSize]="12" [attr.data-at]="_at()"></i>',
              ),
              'viewQueries: [{ propertyName: "_glow", first: true, predicate: TinyGlow, descendants: true }]',
            ],
            [
              '_host = inject(ElementRef).nativeElement;',
              '_glow;',
              'ngAfterViewInit() {',
              "  this._host.style.width = this._glow.size + 'px';",
              '}',
              '_at() {',
              '  const at = 1;',
              '  return at;',
              '}',
            ],
          ),
        ],
        ['TinyGlow', 'TinyRing'],
      ),
    ),
    noValues,
  );
  const [first] = componentOf(compiled, 'TinyRing').examples;
  assert.ok(first, 'TinyRing has an example');
  const ring = await drawLive(page, compiled, 'TinyRing', { ...first, code: '<TinyRing />' });
  assert.match(ring, /<wd-ring[^>]* style="width: 12px;"/, ring);
});
