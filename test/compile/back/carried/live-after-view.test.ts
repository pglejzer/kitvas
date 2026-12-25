// What the framework does as a class's view is drawn, in a real page: it calls the class's check
// of its view after its start hook and again after each later drawing, and it fills the class's
// view queries, whatever draws the element they name, before it calls the class's after-view-init
// hook, once for what each finds. Needs Chrome, Edge or Chromium; skips when none starts. The packages, the classes and their
// names are invented.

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

/** A class that opens as it starts; its view calls the method that tells, so the copy carries it. */
const OPENS = [
  'ngOnInit() {',
  '  this._opened = true;',
  '}',
  '_isOpen() {',
  '  const open = this._opened;',
  '  return open;',
  '}',
];

/** The markup of `name`, of the package `lines` make, drawn in a real page with `code`. */
async function drawnOf(
  page: BrowserSession,
  lines: string[],
  exported: string[],
  name: string,
): Promise<string> {
  const head = [
    "import * as i0 from '@tiny/core';",
    "import { ChangeDetectorRef, ElementRef, contentChild, inject, signal } from '@tiny/core';",
    ...lines,
  ];
  const compiled = describeIr(irOfPackage(packageOf('wd-after', head, exported)), noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code: `<${name} />`, imports: [] });
}

test('a class whose check of its view sets an attribute on its host has it on the copy', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const lamp = await drawnOf(
    page,
    [
      declaration(
        'class TinyLamp',
        'Component',
        drawn('wd-lamp', '<i class="wd-lamp-in" [attr.data-at]="_at()"></i>'),
        [
          '_host = inject(ElementRef).nativeElement;',
          'ngAfterViewChecked() {',
          "  this._host.setAttribute('data-checked', 'yes');",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyLamp'],
    'TinyLamp',
  );
  assert.match(lamp, /<wd-lamp[^>]* data-checked="yes"/, lamp);
});

// Failed while the two checks ran only as the class started: what a later one writes was lost.
test("a class's checks run again after each later drawing, once it has started, and a signal they write anew draws nothing", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const meter = await drawnOf(
    page,
    [
      declaration(
        'class TinyMeter',
        'Component',
        drawn('wd-meter', '<i class="wd-meter-in" [attr.data-at]="_at()"></i>'),
        [
          '_host = inject(ElementRef).nativeElement;',
          '_redraw = inject(ChangeDetectorRef);',
          '_seen = signal(undefined);',
          "_level = 'low';",
          '_calls = [];',
          'ngAfterViewInit() {',
          "  this._calls.push('init');",
          '  setTimeout(() => {',
          "    this._level = 'high';",
          '    this._redraw.markForCheck();',
          '  }, 20);',
          '}',
          'ngAfterContentChecked() {',
          "  this._host.setAttribute('data-level', this._level);",
          '}',
          'ngAfterViewChecked() {',
          "  this._calls.push('checked');",
          "  this._host.setAttribute('data-calls', this._calls.join(' '));",
          '  this._seen.set({ level: this._level });',
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyMeter'],
    'TinyMeter',
  );
  assert.match(meter, /<wd-meter[^>]* data-level="high"/, meter);
  const calls = /data-calls="([^"]*)"/.exec(meter)?.[1]?.split(' ') ?? [];
  // None before the class started, and no drawing without end.
  assert.deepEqual(calls.slice(0, 2), ['init', 'checked'], meter);
  assert.ok(calls.length < 10, meter);
});

test('the check of its view that a base class declares calls what the class it extends overrides', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const knob = await drawnOf(
    page,
    [
      declaration(
        'class TinyBase',
        'Directive',
        ['selector: "[wd-base]"'],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_kind() {',
          '  return "base";',
          '}',
          'ngAfterViewChecked() {',
          "  this._host.setAttribute('data-kind', this._kind());",
          '}',
        ],
      ),
      declaration(
        'class TinyKnob extends TinyBase',
        'Component',
        drawn('wd-knob', '<i class="wd-knob-in" [attr.data-at]="_at()"></i>'),
        ['_kind() {', '  return "knob";', '}', ...AT],
      ),
    ],
    ['TinyKnob'],
    'TinyKnob',
  );
  assert.match(knob, /<wd-knob[^>]* data-kind="knob"/, knob);
});

test('a view query whose member a class only sets is given what it finds once', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const latch = await drawnOf(
    page,
    [
      declaration(
        'class TinyLatch',
        'Component',
        [
          ...drawn('wd-latch', '<i class="wd-latch-in" #mark [attr.data-at]="_at()"></i>'),
          'viewQueries: [{ propertyName: "_mark", first: true, predicate: ["mark"], descendants: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_given = 0;',
          'set _mark(mark) {',
          '  this._given += 1;',
          "  this._host.setAttribute('data-given', mark.nativeElement.tagName + this._given);",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyLatch'],
    'TinyLatch',
  );
  // Failed while the query was read back from the setter, which holds nothing: it was given the
  // element again at each drawing, and each time drew the copies again, without end.
  assert.match(latch, /<wd-latch[^>]* data-given="I1"/, latch);
});

// Failed while the start hook ran before the view was drawn: the query held nothing, the element the
// class keeps from it was lost, and what its later code writes there with it.
test('a start hook that reads a static view query finds the element, once and before the later hooks; any other runs as the class starts', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const slider = (
    name: string,
    selector: string,
    starts: string[],
    methods: string[] = [],
  ): string =>
    declaration(
      `class ${name}`,
      'Component',
      [
        ...drawn(selector, '<div class="wd-rail" #rail [attr.data-at]="_at()"></div>'),
        'viewQueries: [{ propertyName: "_railRef", first: true, predicate: ["rail"], descendants: true, static: true }]',
      ],
      [
        '_host = inject(ElementRef).nativeElement;',
        '_railRef;',
        '_rail;',
        '_calls = [];',
        'ngOnInit() {',
        ...starts,
        "  this._calls.push('init');",
        '}',
        'ngAfterContentInit() {',
        "  this._calls.push(this._host.hasChildNodes() ? 'content-drawn' : 'content');",
        '}',
        'ngAfterViewInit() {',
        "  this._calls.push('view');",
        "  this._host.setAttribute('data-calls', this._calls.join(' '));",
        "  this._rail.style.backgroundColor = 'rgb(255, 0, 0)';",
        '}',
        ...methods,
        ...AT,
      ],
    );
  const lines = [
    slider('TinySlider', 'wd-slider', ['  this._rail = this._railRef.nativeElement;']),
    slider('TinyTrack', 'wd-track', []),
    slider(
      'TinyGauge',
      'wd-gauge',
      ['  this._listen();'],
      [
        '_listen() {',
        '  [1].forEach(() => this._place());',
        '}',
        '_place() {',
        '  this._rail = this._element;',
        '}',
        'get _element() {',
        '  return this._railRef.nativeElement;',
        '}',
      ],
    ),
  ];
  const names = ['TinySlider', 'TinyTrack', 'TinyGauge'];
  const reading = await drawnOf(page, lines, names, 'TinySlider');
  assert.match(reading, /<div class="wd-rail"[^>]* style="[^"]*rgb\(255, 0, 0\)/, reading);
  assert.match(reading, /data-calls="init content-drawn view"/, reading);
  const other = await drawnOf(page, lines, names, 'TinyTrack');
  assert.match(other, /data-calls="init content view"/, other);
  // Failed while only the hook's own code was read: here a method it calls reads the element.
  const called = await drawnOf(page, lines, names, 'TinyGauge');
  assert.match(called, /<div class="wd-rail"[^>]* style="[^"]*rgb\(255, 0, 0\)/, called);
  assert.match(called, /data-calls="init content-drawn view"/, called);
});

test('a view query holds the element of a template a nested part draws when the after-view-init hook runs', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  // A slot that draws the template named `label` its user gives, at an outlet, once its own class
  // has opened it as it starts: the template is drawn in the slot's own later drawing.
  const slot = declaration(
    'class TinySlot',
    'Component',
    [
      ...drawn(
        'wd-slot',
        '<div class="wd-slot-in">@if (_isOpen()) {<ng-container *ngTemplateOutlet="body()"></ng-container>}</div>',
      ),
      'queries: [{ propertyName: "body", first: true, predicate: ["label"], isSignal: true }]',
    ],
    ['body = contentChild("label");', '_opened = false;', ...OPENS],
  );
  const dial = await drawnOf(
    page,
    [
      slot,
      declaration(
        'class TinyDial',
        'Component',
        [
          ...drawn(
            'wd-dial',
            '<wd-slot><ng-template #label><div class="wd-dial-box" #mark [attr.data-at]="_at()"></div></ng-template></wd-slot>',
          ),
          'viewQueries: [{ propertyName: "_mark", first: true, predicate: ["mark"], descendants: true }]',
        ],
        [
          '_mark;',
          'ngAfterViewInit() {',
          "  if (this._mark) this._mark.nativeElement.style.backgroundColor = 'rgb(255, 0, 0)';",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinySlot', 'TinyDial'],
    'TinyDial',
  );
  assert.match(
    dial,
    /<div class="wd-dial-box"[^>]* style="[^"]*background-color: rgb\(255, 0, 0\)/,
    dial,
  );
});

test('a view query holds an element the class projects into a nested part when the after-view-init hook runs', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  // A frame that shows what it is given once its own class has opened it as it starts.
  const frame = declaration(
    'class TinyFrame',
    'Component',
    drawn(
      'wd-frame',
      '<section class="wd-frame-in">@if (_isOpen()) {<ng-content></ng-content>}</section>',
    ),
    ['_opened = false;', ...OPENS],
  );
  const desk = await drawnOf(
    page,
    [
      frame,
      declaration(
        'class TinyDesk',
        'Component',
        [
          ...drawn(
            'wd-desk',
            '<wd-frame><b class="wd-desk-pin" #pin [attr.data-at]="_at()"></b></wd-frame>',
          ),
          'viewQueries: [{ propertyName: "_pin", first: true, predicate: ["pin"], descendants: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_pin;',
          'ngAfterViewInit() {',
          "  this._host.setAttribute('data-pin', this._pin ? this._pin.nativeElement.tagName : 'none');",
          '}',
          ...AT,
        ],
      ),
    ],
    ['TinyFrame', 'TinyDesk'],
    'TinyDesk',
  );
  assert.match(desk, /<wd-desk[^>]* data-pin="B"/, desk);
});
