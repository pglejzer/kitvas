// The directives of the package a copy's view makes on its elements, in a real page: an element its
// template also names keeps both marks; a content query of a copy finds the directives made on the
// elements of its content, in their order; a listener on a directive's output hears what the
// directive emits; a class a directive's code puts on its element stays when
// the element's own classes are drawn again; a name the template gives an element of a loop reads,
// inside the loop, the element of the same turn; a name the template gives an element reads that
// element itself, the same at each drawing; a directive bound to what a method of the view's class
// makes anew at each call is told once per drawing; the classes a directive's host binds stand on its
// element, read with a first content query that finds nothing and an input a plain attribute sets;
// and the directive of a copy's outlet draws there
// the template another copy's class handed on, only where its code draws it. Needs Chrome, Edge or
// Chromium; skips when none starts. The packages, the classes and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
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

/** A method of a class whose local keeps the member open: the view reads it from the class. */
const AT = ['_at() {', '  const at = 1;', '  return at;', '}'];

/** The markup of `name`, of the package `lines` make, drawn in a real page with `code`. */
async function drawnOf(
  page: BrowserSession,
  lines: string[],
  exported: string[],
  name: string,
  code: string,
  imports: string[] = [],
): Promise<string> {
  const head = ["import * as i0 from '@tiny/core';", ...lines];
  const compiled = describeIr(irOfPackage(packageOf('wd-live', head, exported)), noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code, imports });
}

test('an element its template names that also makes a directive keeps both marks: the view query finds it and the directive is made on it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const lamp = await drawnOf(
    page,
    [
      "import { ElementRef, inject } from '@tiny/core';",
      declaration(
        'class TinyShine',
        'Directive',
        ['selector: "[wd-shine]"', 'inputs: { size: ["wdShineSize", "size"] }'],
        [
          '_element = inject(ElementRef);',
          'size = 0;',
          'ngOnInit() {',
          "  this._element.nativeElement.setAttribute('data-shine', String(this.size));",
          '}',
        ],
      ),
      declaration(
        'class TinyLamp',
        'Component',
        [
          ...drawn(
            'wd-lamp',
            '<i class="wd-lamp-bulb" #bulb wd-shine [wdShineSize]="4" [attr.data-at]="_at()"></i>',
          ),
          'viewQueries: [{ propertyName: "_bulb", first: true, predicate: ["bulb"], descendants: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_bulb;',
          'ngAfterViewInit() {',
          "  this._host.setAttribute('data-bulb', this._bulb.nativeElement.tagName);",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyShine', 'TinyLamp'],
    'TinyLamp',
    '<TinyLamp />',
  );
  assert.match(lamp, /<wd-lamp[^>]* data-bulb="I"/, lamp);
  assert.match(lamp, /<i class="wd-lamp-bulb"[^>]* data-shine="4"/, lamp);
});

test("a content query finds the directives made on the elements of its copy's content, in their order: the class reads them and writes on the first one's element", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const board = await drawnOf(
    page,
    [
      "import { ElementRef, inject } from '@tiny/core';",
      declaration(
        'class TinyTick',
        'Directive',
        ['selector: "[wd-tick]"', 'inputs: { size: ["wdTickSize", "size"] }'],
        ['_element = inject(ElementRef);', 'size = 0;'],
      ),
      declaration(
        'class TinyStrip',
        'Component',
        [
          ...drawn(
            'wd-strip',
            '<div class="wd-strip-row" [attr.data-at]="_at()"><ng-content></ng-content></div>',
          ),
          'queries: [{ propertyName: "_ticks", predicate: TinyTick }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_ticks;',
          'ngAfterViewInit() {',
          "  this._host.setAttribute('data-sizes', this._ticks.map((tick) => tick.size).join(','));",
          "  this._ticks.first._element.nativeElement.classList.add('wd-tick-first');",
          '}',
          ...AT,
        ],
      ),
      // The board's view makes the directives; the strip it draws them in asks for them.
      declaration(
        'class TinyBoard',
        'Component',
        drawn(
          'wd-board',
          '<wd-strip><i class="wd-board-tick" wd-tick [wdTickSize]="3" [attr.data-at]="_at()"></i><i class="wd-board-tick" wd-tick [wdTickSize]="5"></i></wd-strip>',
        ),
        AT,
      ),
    ],
    ['TinyTick', 'TinyStrip', 'TinyBoard'],
    'TinyBoard',
    '<TinyBoard />',
  );
  assert.match(board, /<wd-strip[^>]* data-sizes="3,5"/, board);
  assert.match(
    board,
    /<i class="wd-board-tick wd-tick-first"[^>]*><\/i><i class="wd-board-tick"[^>]*><\/i>/,
    board,
  );
});

test("a class a directive's code puts on its element stays when the element's own classes are drawn again", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const flag = await drawnOf(
    page,
    [
      "import { ElementRef, inject } from '@tiny/core';",
      declaration(
        'class TinyPin',
        'Directive',
        ['selector: "[wd-pin]"', 'inputs: { size: ["wdPinSize", "size"] }'],
        [
          '_element = inject(ElementRef);',
          'size = 0;',
          'ngOnInit() {',
          "  this._element.nativeElement.classList.add('wd-pin-set');",
          '}',
        ],
      ),
      // Once drawn, the flag's class raises it: its view then draws the mark with one class more.
      declaration(
        'class TinyFlag',
        'Component',
        drawn(
          'wd-flag',
          '<i class="wd-flag-mark" wd-pin [wdPinSize]="2" [class.wd-flag-up]="_up()"></i>',
        ),
        [
          '_raised = false;',
          'ngAfterViewInit() {',
          '  this._raised = true;',
          '}',
          '_up() {',
          '  const raised = this._raised;',
          '  return raised;',
          '}',
        ],
      ),
    ],
    ['TinyPin', 'TinyFlag'],
    'TinyFlag',
    '<TinyFlag />',
  );
  assert.match(flag, /<i class="[^"]*\bwd-flag-up\b/, flag);
  assert.match(flag, /<i class="[^"]*\bwd-pin-set\b/, flag);
});

test("a listener the template sets on an output of a directive the element makes hears what the directive's code emits", async (t) => {
  // Failed while the copy kept only the element's own events: the directive's output reached no one.
  const page = await opened(t);
  if (page === undefined) return;
  const drum = await drawnOf(
    page,
    [
      "import { ElementRef, EventEmitter, inject } from '@tiny/core';",
      declaration(
        'class TinyBeat',
        'Directive',
        ['selector: "[wd-beat]"', 'outputs: { struck: "wdBeatStruck" }'],
        ['struck = new EventEmitter();', 'ngAfterViewInit() {', '  this.struck.emit(3);', '}'],
      ),
      declaration(
        'class TinyDrum',
        'Component',
        drawn(
          'wd-drum',
          '<i class="wd-drum-skin" wd-beat (wdBeatStruck)="_heard($event)" [attr.data-at]="_at()"></i>',
        ),
        [
          '_host = inject(ElementRef).nativeElement;',
          '_heard(count) {',
          "  this._host.setAttribute('data-heard', String(count));",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyBeat', 'TinyDrum'],
    'TinyDrum',
    '<TinyDrum />',
  );
  assert.match(drum, /<wd-drum[^>]* data-heard="3"/, drum);
});

test("the classes a directive's host binds stand on its element, as the directive made there answers them at each drawing, with the element's own", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const spot = await drawnOf(
    page,
    [
      declaration(
        'class TinyDot',
        'Directive',
        [
          'selector: "[wd-dot]"',
          'inputs: { size: ["wdDotSize", "size"] }',
          `host: { properties: { "class": "_name('wd-dot')", "class.wd-dot-on": "_on()" } }`,
        ],
        [
          'size = 0;',
          '_name(head) {',
          "  const name = head + '-' + this.size;",
          '  return name;',
          '}',
          '_on() {',
          '  const on = this.size > 2;',
          '  return on;',
          '}',
        ],
      ),
      // Once drawn, the spot grows its dot: its view then gives the dot another size.
      declaration(
        'class TinySpot',
        'Component',
        drawn(
          'wd-spot',
          '<i class="wd-spot-dot" wd-dot [wdDotSize]="_size()" [attr.data-at]="_at()"></i>',
        ),
        [
          '_grown = false;',
          'ngAfterViewInit() {',
          '  this._grown = true;',
          '}',
          '_size() {',
          '  const grown = this._grown;',
          '  return grown ? 3 : 2;',
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyDot', 'TinySpot'],
    'TinySpot',
    '<TinySpot />',
  );
  // Failed while a directive's host bindings of its classes were left out of the copy: the element
  // held only its own class, as no binding of the view writes the directive's. A class the host
  // gave at the first drawing (`wd-dot-2`) leaves once the host gives it no more.
  assert.match(spot, /<i class="wd-spot-dot wd-dot-3 wd-dot-on"/, spot);
  assert.doesNotMatch(spot, /wd-dot-2/, spot);
});

test("the classes a directive's host binds read a first content query that finds nothing as nothing, and an input its element sets by a plain attribute", async (t) => {
  // Failed while the framework's query for one part was not carried: the member it made was lost,
  // the host's classes called it and threw, and the element held only its own class. And failed
  // while a plain attribute named for the directive's input stayed on the element alone: the
  // directive kept its own default.
  const page = await opened(t);
  if (page === undefined) return;
  const dial = await drawnOf(
    page,
    [
      "import { contentChild } from '@tiny/core';",
      declaration(
        'class TinyKnob',
        'Directive',
        [
          'selector: "[wd-knob]"',
          'inputs: { round: ["wdRound", "round"] }',
          'host: { properties: { "class": "_name()" } }',
        ],
        [
          'round = false;',
          "_cap = contentChild('cap');",
          '_name() {',
          '  const bare = this._cap() === undefined;',
          "  return bare && this.round === '' ? 'wd-knob-round' : 'wd-knob-flat';",
          '}',
        ],
      ),
      declaration(
        'class TinyDial',
        'Component',
        drawn('wd-dial', '<i class="wd-dial-knob" wd-knob wdRound [attr.data-at]="_at()"></i>'),
        AT,
      ),
    ],
    ['TinyKnob', 'TinyDial'],
    'TinyDial',
    '<TinyDial />',
  );
  assert.match(dial, /<i class="wd-dial-knob wd-knob-round"/, dial);
});

/**
 * A directive others declare as their host directive: its host binds a class, and it writes on its
 * element the name it is told, once its host's class asks for it.
 */
const RING = declaration(
  'class TinyRing',
  'Directive',
  ['selector: "[wd-ring]"', 'host: { properties: { "class": "_name()" } }'],
  [
    '_element = inject(ElementRef);',
    '_name() {',
    "  const name = 'wd-ring';",
    '  return name;',
    '}',
    'mark(by) {',
    "  this._element.nativeElement.setAttribute('data-rung', by);",
    '}',
  ],
);

test("a component's host directive is made on its copy's element: its host's class is given it when it asks, and its host's classes stand there", async (t) => {
  // Failed while the declaration's host directives were not read: the class asked for one it
  // stands on and was given one made nowhere, which wrote on no element, and the copy's element
  // lacked the class the host directive's host binds.
  const page = await opened(t);
  if (page === undefined) return;
  const bell = await drawnOf(
    page,
    [
      "import { ElementRef, inject } from '@tiny/core';",
      RING,
      declaration(
        'class TinyBell',
        'Component',
        [
          ...drawn('wd-bell', '<i class="wd-bell-knob" [attr.data-at]="_at()"></i>'),
          'hostDirectives: [{ directive: TinyRing }]',
        ],
        [
          '_ring = inject(TinyRing, { self: true });',
          'ngAfterViewInit() {',
          "  this._ring.mark('bell');",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyRing', 'TinyBell'],
    'TinyBell',
    '<TinyBell />',
  );
  assert.match(bell, /<wd-bell[^>]* class="[^"]*\bwd-ring\b/, bell);
  assert.match(bell, /<wd-bell[^>]* data-rung="bell"/, bell);
});

test("a directive's host directive is made on the element that makes the directive: the directive is given it when it asks, and its host's classes stand there", async (t) => {
  // Failed while the declaration's host directives were not read: the element made the directive
  // alone, which was given one made nowhere, and the element lacked the host directive's class.
  const page = await opened(t);
  if (page === undefined) return;
  const pad = await drawnOf(
    page,
    [
      "import { ElementRef, inject } from '@tiny/core';",
      RING,
      declaration(
        'class TinyPress',
        'Directive',
        ['selector: "[wd-press]"', 'hostDirectives: [{ directive: TinyRing }]'],
        [
          '_ring = inject(TinyRing, { self: true });',
          'ngOnInit() {',
          "  this._ring.mark('press');",
          '}',
        ],
      ),
      declaration(
        'class TinyKeypad',
        'Component',
        drawn('wd-keypad', '<i class="wd-keypad-key" wd-press [attr.data-at]="_at()"></i>'),
        AT,
      ),
    ],
    ['TinyRing', 'TinyPress', 'TinyKeypad'],
    'TinyKeypad',
    '<TinyKeypad />',
  );
  assert.match(pad, /<i class="wd-keypad-key wd-ring"[^>]* data-rung="press"/, pad);
});

test('a name the template gives an element of a loop reads, inside the loop, the element of the same turn', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const keys = await drawnOf(
    page,
    [
      "import { ElementRef, inject } from '@tiny/core';",
      // The echo writes on its own element the letter of the element it is given.
      declaration(
        'class TinyEcho',
        'Directive',
        ['selector: "[wd-echo]"', 'inputs: { from: ["wdEchoFrom", "from"] }'],
        [
          '_element = inject(ElementRef);',
          'from;',
          'ngOnChanges() {',
          "  if (this.from) this._element.nativeElement.setAttribute('data-from', this.from.getAttribute('data-letter'));",
          '}',
        ],
      ),
      declaration(
        'class TinyKeys',
        'Component',
        [
          ...drawn(
            'wd-keys',
            '@for (letter of letters; track letter) {<button class="wd-keys-key" type="button" #cap [attr.data-letter]="letter"><i class="wd-keys-echo" wd-echo [wdEchoFrom]="cap" [attr.data-at]="_at()"></i></button>}',
          ),
          'inputs: { letters: "letters" }',
        ],
        ['letters = [];', ...AT],
      ),
    ],
    ['TinyEcho', 'TinyKeys'],
    'TinyKeys',
    "<TinyKeys letters={['a', 'b']} />",
  );
  const echoes = [...keys.matchAll(/<i class="wd-keys-echo"[^>]* data-from="(\w)"/g)].map(
    ([, from = '']) => from,
  );
  assert.deepEqual(echoes, ['a', 'b'], keys);
});

test('a name the template gives an element reads the element itself, the same at each drawing: the directive given it is told once', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const pad = await drawnOf(
    page,
    [
      "import { ChangeDetectorRef, ElementRef, inject } from '@tiny/core';",
      // The glow counts what it is told, and writes whether that is the element on the page.
      declaration(
        'class TinyGlow',
        'Directive',
        ['selector: "[wd-glow]"', 'inputs: { from: ["wdGlowFrom", "from"] }'],
        [
          '_element = inject(ElementRef);',
          '_told = 0;',
          'set from(value) {',
          '  this._told += 1;',
          "  this._element.nativeElement.setAttribute('data-told', String(this._told));",
          "  this._element.nativeElement.setAttribute('data-own', String(value === document.querySelector('.wd-pad-key')));",
          '}',
        ],
      ),
      declaration(
        'class TinyPad',
        'Component',
        [
          ...drawn(
            'wd-pad',
            '<button class="wd-pad-key" type="button" #key>Go</button><i class="wd-pad-glow" wd-glow [wdGlowFrom]="key" [attr.data-at]="_at()"></i>',
          ),
        ],
        [
          '_redraw = inject(ChangeDetectorRef);',
          // Drawn once more after the name marks its element.
          'ngAfterViewInit() {',
          '  setTimeout(() => this._redraw.markForCheck());',
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyGlow', 'TinyPad'],
    'TinyPad',
    '<TinyPad />',
  );
  assert.match(pad, /<i class="wd-pad-glow"[^>]* data-told="1"/, pad);
  assert.match(pad, /<i class="wd-pad-glow"[^>]* data-own="true"/, pad);
});

test("a directive bound to what a method of its view's class makes anew at each call is told once per drawing: the read is the view's, and asks for no drawing of its own", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const pane = await drawnOf(
    page,
    [
      "import { ElementRef, inject } from '@tiny/core';",
      declaration(
        'class TinyTag',
        'Directive',
        ['selector: "[wd-tag]"', 'inputs: { attrs: ["wdTag", "attrs"] }'],
        [
          '_element = inject(ElementRef);',
          '_told = 0;',
          'set attrs(value) {',
          '  this._told += 1;',
          "  this._element.nativeElement.setAttribute('data-told', String(this._told));",
          "  this._element.nativeElement.setAttribute('data-part', value.part);",
          '}',
        ],
      ),
      // A copy drawn ahead of the bound element: its drawing ends before that element's is read.
      declaration('class TinyDot', 'Component', [...drawn('wd-dot', '<b>{{ _at() }}</b>')], AT),
      declaration(
        'class TinyPane',
        'Component',
        [
          ...drawn(
            'wd-pane',
            '<wd-dot></wd-dot><i class="wd-pane-label" wd-tag [wdTag]="_part(\'label\')"></i>',
          ),
        ],
        ['_part(name) {', '  const part = { part: name };', '  return part;', '}'],
      ),
    ],
    ['TinyTag', 'TinyDot', 'TinyPane'],
    'TinyPane',
    '<TinyPane />',
  );
  assert.match(pane, /<i class="wd-pane-label"[^>]* data-part="label"/, pane);
  assert.match(pane, /<i class="wd-pane-label"[^>]* data-told="[1-9]"/, pane);
});

test("a directive's signal input bound to what a method of its view's class answers the same at each call is told once, and checked once per drawing", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const card = await drawnOf(
    page,
    [
      "import { ElementRef, inject, input } from '@tiny/core';",
      declaration(
        'class TinyMark',
        'Directive',
        [
          'selector: "[wd-mark]"',
          'inputs: { mark: { classPropertyName: "mark", publicName: "wdMark", isSignal: true, isRequired: false, transformFunction: null } }',
        ],
        [
          'mark = input(undefined);',
          '_element = inject(ElementRef);',
          '_told = 0;',
          'ngOnChanges() {',
          '  this._told += 1;',
          "  this._element.nativeElement.setAttribute('data-told', String(this._told));",
          "  this._element.nativeElement.setAttribute('data-mark', this.mark());",
          '}',
          '_checked = 0;',
          'ngDoCheck() {',
          '  this._checked += 1;',
          "  this._element.nativeElement.setAttribute('data-checked', String(this._checked));",
          '}',
        ],
      ),
      declaration('class TinyDot', 'Component', [...drawn('wd-dot', '<b>{{ _at() }}</b>')], AT),
      declaration(
        'class TinyCard',
        'Component',
        [
          ...drawn(
            'wd-card',
            '<wd-dot></wd-dot><i class="wd-card-mark" wd-mark [wdMark]="_label()"></i>',
          ),
        ],
        ['_label() {', "  const label = 'label';", '  return label;', '}'],
      ),
    ],
    ['TinyMark', 'TinyDot', 'TinyCard'],
    'TinyCard',
    '<TinyCard />',
  );
  assert.match(card, /<i class="wd-card-mark"[^>]* data-told="1"/, card);
  assert.match(card, /<i class="wd-card-mark"[^>]* data-mark="label"/, card);
  assert.match(card, /<i class="wd-card-mark"[^>]* data-checked="[1-9]"/, card);
});

test("a copy's outlet draws what its directive's code draws there: the template of a kept part's view, handed on by the part's class, only where that code draws it", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const panes = await drawnOf(
    page,
    [
      "import { EventEmitter, QueryList, TemplateRef, ViewContainerRef, inject } from '@tiny/core';",
      // A pane's view is only the template of its content, which its class hands on with its place.
      declaration(
        'class TinyPane',
        'Component',
        [
          ...drawn('wd-pane', '<ng-template><ng-content></ng-content></ng-template>'),
          'viewQueries: [{ propertyName: "_own", first: true, predicate: TemplateRef, descendants: true, static: true }]',
        ],
        [
          '_place = inject(ViewContainerRef);',
          '_own;',
          '_held = null;',
          'picked = false;',
          'get content() {',
          '  return this._held;',
          '}',
          'ngOnInit() {',
          '  this._held = { template: this._own, place: this._place };',
          '}',
        ],
      ),
      // The outlet's directive draws what its body holds once the body says it is shown.
      declaration(
        'class TinyPaneHost',
        'Directive',
        ['selector: "[wdPaneHost]"'],
        [
          '_place = inject(ViewContainerRef);',
          '_body = inject(TinyPaneBody);',
          'ngOnInit() {',
          '  this._body._shows.subscribe((shown) => {',
          '    if (shown && this._body.content) this._place.createEmbeddedView(this._body.content.template);',
          '    else this._place.clear();',
          '  });',
          '}',
        ],
      ),
      declaration(
        'class TinyPaneBody',
        'Component',
        [
          ...drawn(
            'wd-pane-body',
            '<div class="wd-pane-body-in" [attr.data-at]="_at()"><ng-template wdPaneHost></ng-template></div>',
          ),
          'inputs: { content: "content", shown: "shown" }',
          'viewQueries: [{ propertyName: "_host", first: true, predicate: TinyPaneHost, descendants: true }]',
        ],
        [
          'content;',
          'shown = false;',
          '_host;',
          '_shows = new EventEmitter();',
          'ngOnChanges(changes) {',
          '  if (changes.shown) this._shows.emit(this.shown);',
          '}',
          ...AT,
        ],
      ),
      // The panes keep the panes they are given, pick the second, and draw a body for each.
      declaration(
        'class TinyPanes',
        'Component',
        [
          ...drawn(
            'wd-panes',
            '<div class="wd-panes-in" [attr.data-at]="_at()">@for (pane of _panes; track pane) {<wd-pane-body [content]="pane.content" [shown]="pane.picked"></wd-pane-body>}</div>',
          ),
          'queries: [{ propertyName: "_allPanes", predicate: TinyPane, descendants: true }]',
        ],
        [
          '_allPanes;',
          '_panes = new QueryList();',
          'ngAfterContentInit() {',
          '  this._allPanes.changes.subscribe((panes) => {',
          '    this._panes.reset(panes.toArray());',
          '    this._panes.notifyOnChanges();',
          '  });',
          '}',
          'ngAfterContentChecked() {',
          '  this._panes.forEach((pane, at) => {',
          '    pane.picked = at === 1;',
          '  });',
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyPane', 'TinyPaneHost', 'TinyPaneBody', 'TinyPanes'],
    'TinyPanes',
    '<TinyPanes><TinyPane>First</TinyPane><TinyPane>Second</TinyPane></TinyPanes>',
    ['TinyPane'],
  );
  // The picked pane's content stands in its body, the other body holds nothing, and no pane is on
  // the page.
  assert.match(
    panes,
    /<div class="wd-pane-body-in"[^>]*><\/div><\/wd-pane-body><wd-pane-body[^>]*><div class="wd-pane-body-in"[^>]*>Second<\/div>/,
    panes,
  );
  assert.doesNotMatch(panes, /<wd-pane[\s>]|First/, panes);
});
