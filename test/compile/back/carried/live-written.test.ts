// What a listener of a copy that makes its class writes to a member of the class: the view sets
// the member on the instance its copy keeps, by the name the template writes, so its setter runs
// and the copy draws again with what it then reads. A two-way binding writes so when the nested
// component says its value changed. And an input the class's own code writes, or its view, is read
// from the class: the last write wins, the page's or the class's. And the model a template binds to
// a component that takes a value reaches its class. The live tests need Chrome, Edge or Chromium;
// they skip when none starts. The packages, the classes and their names are invented.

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
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, drawLive, stopDrawing } from '../../helpers/parity.ts';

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
 * A desk that shows where it is at and binds that both ways to its knob. Its `at` is a getter and a
 * setter over a field: the setter keeps the value at 5 or under. The knob, once drawn, says its
 * value changed to 7. A method of the knob whose local keeps the member open has its copy make its
 * class.
 */
const DESK = packageOf(
  'wd-desk',
  [
    "import * as i0 from '@tiny/core';",
    "import { EventEmitter } from '@tiny/core';",
    declaration(
      'class TinyKnob',
      'Component',
      [
        ...drawn('wd-knob', '<b class="wd-knob-in" [attr.data-on]="_on()"></b>'),
        'inputs: { at: "at" }',
        'outputs: { atChange: "atChange" }',
      ],
      [
        'at = 0;',
        'atChange = new EventEmitter();',
        'ngAfterViewInit() {',
        '  setTimeout(() => this.atChange.emit(7));',
        '}',
        '_on() {',
        '  const on = 1;',
        '  return on;',
        '}',
      ],
    ),
    declaration(
      'class TinyDesk',
      'Component',
      drawn(
        'wd-desk',
        '<wd-knob [(at)]="at"></wd-knob><i class="wd-desk-in" [attr.data-at]="at"></i>',
      ),
      [
        '_held = 1;',
        'get at() {',
        '  return this._held;',
        '}',
        'set at(value) {',
        '  this._held = value > 5 ? 5 : value;',
        '}',
      ],
    ),
  ],
  ['TinyKnob', 'TinyDesk'],
);

const COMPILED = describeIr(irOfPackage(DESK), noValues);

test('the view of a copy that makes its class writes a two-way binding as a write on its instance, by the member the template names', () => {
  const view = COMPILED.files.find((file) => file.path === 'components/TinyDesk.tsx')?.text ?? '';
  assert.match(view, /onAtChange: \(\$event: unknown\) => \{\s+write\(\$made, "at", \$event\);/);
  assert.match(view, /^import \{ [^}]*\bwrite \} from '\.\/carried\/runtime';$/m, view);
  // The target is the member, never the field its getter returns.
  assert.doesNotMatch(view, /math\("="/, view);
});

// Failed before: the view wrote the write as an operator that works nothing out, on the field the
// getter returns, read from a copy of what the instance answers. Nothing was set on the instance,
// so the desk stayed at 1 whatever its knob said.
test('a two-way binding of a copy that makes its class sets the member on its instance, through its setter, and the copy draws what it then reads', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(COMPILED, 'TinyDesk').examples;
  assert.ok(first, 'TinyDesk has an example');
  const desk = await drawLive(page, COMPILED, 'TinyDesk', { ...first, code: '<TinyDesk />' });
  // The knob said 7; the desk's setter keeps 5.
  assert.match(desk, /<i [^>]*data-at="5"/, desk);
});

/**
 * A pair whose listeners write to a place of a list it holds, by a key its class works out, and to a
 * member of an object it holds. And a list that starts at a function that says which of two values
 * are the same, and hands it to its item: the item asks it as it is given its inputs, counts those
 * times and asks for a check.
 */
const PLACES = describeIr(
  irOfPackage(
    packageOf(
      'wd-places',
      [
        "import * as i0 from '@tiny/core';",
        "import { ChangeDetectorRef, inject } from '@tiny/core';",
        declaration(
          'class TinyPair',
          'Component',
          drawn(
            'wd-pair',
            '<button (click)="pair[at()] = \'c\'"></button><button (click)="item.name = \'d\'"></button><i [attr.data-pair]="pair.join(\' \')" [attr.data-name]="item.name"></i>',
          ),
          [
            "pair = Array.from(['a', 'b']);",
            "item = Object.assign({}, { name: 'x' });",
            'at() {',
            '  const at = 1;',
            '  return at;',
            '}',
          ],
        ),
        declaration(
          'class TinyItem',
          'Component',
          [
            ...drawn('wd-item', '<b [attr.data-on]="on" [attr.data-times]="times"></b>'),
            'inputs: { same: "same", value: "value" }',
          ],
          [
            '_redraw = inject(ChangeDetectorRef);',
            'same;',
            'value;',
            'on = false;',
            'times = 0;',
            'ngOnChanges() {',
            '  this.times += 1;',
            '  this.on = this.same(1, this.value);',
            '  this._redraw.markForCheck();',
            '}',
          ],
        ),
        declaration(
          'class TinyList',
          'Component',
          [
            ...drawn('wd-list', '<wd-item [same]="same" [value]="1"></wd-item>'),
            'inputs: { same: "same" }',
          ],
          ['same = (a, b) => a === b;'],
        ),
      ],
      ['TinyPair', 'TinyItem', 'TinyList'],
    ),
  ),
  noValues,
);

test('a listener that writes to a place of a value sets it there, and the copy draws what it then holds', async (t) => {
  const view = PLACES.files.find((file) => file.path === 'components/TinyPair.tsx')?.text ?? '';
  // Failed before: the write was an operator that works nothing out (`math("=", …)`).
  assert.match(view, /write\(self\.pair, self\.at\(\), "c"\);/, view);
  assert.match(view, /write\(self\.item, "name", "d"\);/, view);
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(PLACES, 'TinyPair').examples;
  assert.ok(first, 'TinyPair has an example');
  const press =
    "(node) => { setTimeout(() => node?.querySelectorAll('button').forEach((one) => one.click()), 100); }";
  const code = `<div ref={${press}}><TinyPair /></div>`;
  const pair = await drawLive(page, PLACES, 'TinyPair', { ...first, code });
  assert.match(pair, /<i [^>]*data-pair="a c"/, pair);
  assert.match(pair, /<i [^>]*data-name="d"/, pair);
});

test('an input that starts at a function of the class is handed on as the class holds it, the same at each drawing', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(PLACES, 'TinyList').examples;
  assert.ok(first, 'TinyList has an example');
  const list = await drawLive(page, PLACES, 'TinyList', { ...first, code: '<TinyList />' });
  // Failed before: the item was given the prop nobody gave, so asking it threw.
  assert.match(list, /<b [^>]*data-on="true"/, list);
  assert.match(list, /<b [^>]*data-times="1"/, list);
});

/**
 * A tick that takes its value as a form's control does: it is told it, and reports the other one at a
 * press. A row that binds its own `on` to the tick as its model, and hears what the tick reports.
 */
const FORM = describeIr(
  irOfPackage(
    packageOf(
      'wd-form',
      [
        "import * as i0 from '@tiny/core';",
        "import { ChangeDetectorRef, inject } from '@tiny/core';",
        declaration(
          'class TinyTick',
          'Component',
          [
            ...drawn(
              'wd-tick',
              '<button type="button" [attr.data-ticked]="ticked" (click)="press()"></button>',
            ),
            'inputs: { ticked: "ticked" }',
          ],
          [
            '_redraw = inject(ChangeDetectorRef);',
            'ticked = false;',
            '_report = () => {};',
            'writeValue(value) {',
            '  this.ticked = value;',
            '  this._redraw.markForCheck();',
            '}',
            'registerOnChange(report) {',
            '  this._report = report;',
            '}',
            'press() {',
            '  this.ticked = !this.ticked;',
            '  this._report(this.ticked);',
            '}',
          ],
        ),
        declaration(
          'class TinyRow',
          'Component',
          [
            ...drawn(
              'wd-row',
              '<wd-tick [ngModel]="on" (ngModelChange)="hear($event)"></wd-tick><i [attr.data-on]="on"></i>',
            ),
            'inputs: { on: "on" }',
          ],
          ['on = false;', 'hear(value) {', '  this.on = value;', '}'],
        ),
      ],
      ['TinyTick', 'TinyRow'],
    ),
  ),
  noValues,
);

// Failed before: the binding was set on the tick's element as a property no one reads, so the tick
// stayed off beside a row that is on, and its press reached no one.
test('a model the template binds to a component that takes a value is told to its class, and what the class reports is heard', async (t) => {
  const view = FORM.files.find((file) => file.path === 'components/TinyRow.tsx')?.text ?? '';
  // The tick takes both as props of its copy, as it takes them from a page.
  assert.match(view, /part\(TinyTick, \{ ngModel: /, view);
  assert.match(view, /onNgModelChange: \(\$event: unknown\) =>/, view);
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(FORM, 'TinyRow').examples;
  assert.ok(first, 'TinyRow has an example');
  const on = await drawLive(page, FORM, 'TinyRow', { ...first, code: '<TinyRow on />' });
  assert.match(on, /<button [^>]*data-ticked="true"/, on);
  const press = "(node) => { setTimeout(() => node?.querySelector('button').click(), 100); }";
  const code = `<div ref={${press}}><TinyRow on /></div>`;
  const off = await drawLive(page, FORM, 'TinyRow', { ...first, code });
  assert.match(off, /<button [^>]*data-ticked="false"/, off);
  assert.match(off, /<i [^>]*data-on="false"/, off);
});

/**
 * A switch whose class keeps its input `lit` in another field and flips it at a press; a lamp whose
 * class adds one to its input `level` at a press, and the room that gives the lamp 1, presses it,
 * draws again, then gives it 7; a tag whose constructor names it; a note whose class makes its name
 * and shows the one its element held once drawn; a chip whose class clears its label as it starts;
 * and a sign whose input only its own setter keeps.
 */
const INPUTS = irOfPackage(
  packageOf(
    'wd-inputs',
    [
      "import * as i0 from '@tiny/core';",
      "import { ElementRef, EventEmitter, inject, signal } from '@tiny/core';",
      declaration(
        'class TinySwitch',
        'Component',
        [
          ...drawn(
            'wd-switch',
            '<button type="button" [attr.aria-checked]="lit" (click)="flip()"></button>',
          ),
          'inputs: { lit: "lit" }',
          'outputs: { litChange: "litChange" }',
          'host: { properties: { "class.wd-switch-lit": "lit" } }',
        ],
        [
          '_lit = false;',
          'litChange = new EventEmitter();',
          'get lit() {',
          '  return this._lit;',
          '}',
          'set lit(value) {',
          '  this._lit = value;',
          '}',
          'flip() {',
          '  this.lit = !this.lit;',
          '  this.litChange.emit(this.lit);',
          '}',
        ],
      ),
      declaration(
        'class TinyLamp',
        'Component',
        [
          ...drawn(
            'wd-lamp',
            '<button type="button" [attr.data-level]="level" (click)="press()"></button>',
          ),
          'inputs: { level: "level" }',
        ],
        ['level = 0;', 'press() {', '  this.level += 1;', '}'],
      ),
      declaration(
        'class TinyRoom',
        'Component',
        drawn(
          'wd-room',
          '<wd-lamp [level]="_level()"></wd-lamp><i [attr.data-pressed]="_pressed()" [attr.data-again]="_again()"></i>',
        ),
        [
          '_host = inject(ElementRef);',
          '_level = signal(1);',
          "_pressed = signal('');",
          "_again = signal('');",
          'ngAfterViewInit() {',
          "  const lamp = () => this._host.nativeElement.querySelector('button');",
          '  setTimeout(() => {',
          '    lamp().click();',
          '    setTimeout(() => {',
          "      this._pressed.set(lamp().getAttribute('data-level'));",
          '      setTimeout(() => {',
          "        this._again.set(lamp().getAttribute('data-level'));",
          '        this._level.set(7);',
          '      }, 100);',
          '    }, 100);',
          '  });',
          '}',
        ],
      ),
      declaration(
        'class TinyTag',
        'Component',
        [
          ...drawn('wd-tag', '<b class="wd-tag-in"></b>'),
          'inputs: { id: "id" }',
          'host: { properties: { "id": "id" } }',
        ],
        ['id;', "_own = 'wd-tag-1';", 'constructor() {', '  this.id = this._own;', '}'],
      ),
      'class TinyIds {\n  _last = 0;\n  next(head) {\n    this._last += 1;\n    return head + this._last;\n  }\n}',
      'const IDS = new TinyIds();',
      declaration(
        'class TinyNote',
        'Component',
        [
          ...drawn('wd-note', '<b [attr.data-seen]="_seen()"></b>'),
          'inputs: { id: "id" }',
          'host: { properties: { "id": "id" } }',
        ],
        [
          "id = IDS.next('wd-note-');",
          '_host = inject(ElementRef).nativeElement;',
          "_first = signal('');",
          // Read once drawn, it draws the copy again.
          'ngAfterViewInit() {',
          '  setTimeout(() => this._first.set(this._host.id));',
          '}',
          '_seen() {',
          '  const first = this._first();',
          '  return first;',
          '}',
        ],
      ),
      declaration(
        'class TinyChip',
        'Component',
        [
          ...drawn('wd-chip', '<b class="wd-chip-in" [attr.data-label]="label"></b>'),
          'inputs: { label: "label" }',
        ],
        ['label;', 'ngOnInit() {', '  this.label = undefined;', '}'],
      ),
      declaration(
        'class TinySign',
        'Component',
        [
          ...drawn('wd-sign', '<b class="wd-sign-in" [attr.data-word]="word"></b>'),
          'inputs: { word: "word" }',
        ],
        [
          "_word = '';",
          'get word() {',
          '  return this._word;',
          '}',
          'set word(value) {',
          '  this._word = value;',
          '}',
        ],
      ),
    ],
    ['TinySwitch', 'TinyLamp', 'TinyRoom', 'TinyTag', 'TinyNote', 'TinyChip', 'TinySign'],
  ),
);

const DRAWN = describeIr(INPUTS, noValues);

/** The first example of `name`, written as `code`. */
function exampleOf(name: string, code: string) {
  const [first] = componentOf(DRAWN, name).examples;
  assert.ok(first, `${name} has an example`);
  return { ...first, code };
}

// Failed before: the view read the prop, which nobody gave, so a press changed nothing it drew.
test('an input the class flips at a press is drawn as the class holds it, and the page hears of it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const press = "(node) => { setTimeout(() => node?.querySelector('button').click()); }";
  const heard = "(lit) => { document.querySelector('output').textContent = String(lit); }";
  const code = `<div ref={${press}}><TinySwitch onLitChange={${heard}} /><output /></div>`;
  const markup = await drawLive(page, DRAWN, 'TinySwitch', exampleOf('TinySwitch', code));
  assert.match(markup, /<button [^>]*aria-checked="true"/, markup);
  assert.match(markup, /<wd-switch [^>]*class="wd-switch-lit"/, markup);
  assert.match(markup, /<output>true<\/output>/, markup);
});

// Failed before: the lamp drew the 1 it was given after the press.
test('an input the class wrote holds while the same value is given again, and another value given is what shows', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const room = await drawLive(page, DRAWN, 'TinyRoom', exampleOf('TinyRoom', '<TinyRoom />'));
  assert.match(room, /data-pressed="2"/, room);
  assert.match(room, /data-again="2"/, room);
  assert.match(room, /<button [^>]*data-level="7"/, room);
});

// Failed before: the copy drew the prop nobody gave, `id="undefined"`, and made no class.
test('an input the constructor of the class names is drawn by that name, and by the prop where the page gives one', async () => {
  const own = await drawCopy(DRAWN, 'TinyTag', exampleOf('TinyTag', '<TinyTag />'));
  assert.match(own, /<wd-tag [^>]*id="wd-tag-1"/, own);
  const given = await drawCopy(DRAWN, 'TinyTag', exampleOf('TinyTag', '<TinyTag id="mine" />'));
  assert.match(given, /<wd-tag [^>]*id="mine"/, given);
});

// Failed before: no code writes that input after its start, so the copy drew the prop nobody gave.
test('an input that starts at what the class makes is drawn by it, the same at the next drawing, and by the prop where the page gives one', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const code = '<div><TinyNote /><TinyNote id="mine" /></div>';
  const notes = await drawLive(page, DRAWN, 'TinyNote', exampleOf('TinyNote', code));
  assert.match(notes, /<wd-note [^>]*id="wd-note-1"[^>]*><b data-seen="wd-note-1"/, notes);
  assert.match(notes, /<wd-note [^>]*id="mine"[^>]*><b data-seen="mine"/, notes);
});

// Failed before: the copy drew the prop, though its class had cleared the input.
test('an input the class clears is drawn as nothing, though the page gave it a value', async () => {
  const chip = await drawCopy(DRAWN, 'TinyChip', exampleOf('TinyChip', '<TinyChip label="Tea" />'));
  assert.match(chip, /wd-chip-in/, chip);
  assert.doesNotMatch(chip, /data-label/, chip);
});

/** A path that tells the last of the steps it finds that it is the last; a step only starts at false. */
const PATH = describeIr(
  irOfPackage(
    packageOf(
      'wd-path',
      [
        "import * as i0 from '@tiny/core';",
        declaration(
          'class TinyStep',
          'Component',
          drawn('wd-step', '<b class="wd-step-in" [class.wd-step-last]="last"></b>'),
          ['last = false;'],
        ),
        declaration(
          'class TinyPath',
          'Component',
          [
            ...drawn('wd-path', '<i [attr.data-count]="count"></i><ng-content></ng-content>'),
            'queries: [{ propertyName: "steps", predicate: TinyStep }]',
          ],
          [
            'steps;',
            'count = 0;',
            'ngAfterViewInit() {',
            '  this.count = this.steps.length;',
            '  this.steps.forEach((step, at) => {',
            '    step.last = at === this.steps.length - 1;',
            '  });',
            '}',
          ],
        ),
      ],
      ['TinyStep', 'TinyPath'],
    ),
  ),
  noValues,
);

// Failed while a step's `last` was read as a constant, as its own class never writes it: no step
// was drawn as the last.
test('a field that starts with a literal and another class writes is drawn as that class wrote it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(PATH, 'TinyPath').examples;
  assert.ok(first, 'TinyPath has an example');
  const code = '<TinyPath><TinyStep /><TinyStep /></TinyPath>';
  const path = await drawLive(page, PATH, 'TinyPath', { ...first, code, imports: ['TinyStep'] });
  const steps = [...path.matchAll(/<b class="([^"]*)"/g)].map(([, classes]) => classes);
  assert.deepEqual(steps, ['wd-step-in', 'wd-step-in wd-step-last'], path);
});

test('a signal input that starts at nothing or at a literal is read from the prop: no class is made for it', () => {
  const input =
    '{ classPropertyName: "size", publicName: "size", isSignal: true, isRequired: false, transformFunction: null }';
  for (const start of ['input()', 'input(undefined)', 'model(1)', 'input.required()']) {
    const lines = [
      "import * as i0 from '@tiny/core';",
      "import { input, model } from '@tiny/core';",
      declaration(
        'class TinyBox',
        'Component',
        [...drawn('wd-box', '<i [attr.data-size]="size()"></i>'), `inputs: { size: ${input} }`],
        [`size = ${start};`],
      ),
    ];
    const box = componentIn(irOfPackage(packageOf('wd-box', lines, ['TinyBox'])), 'TinyBox');
    assert.equal(box.carried, undefined, start);
  }
});

test('an input only its own setter keeps is read from the prop, and no class is made for it', async () => {
  assert.equal(componentIn(INPUTS, 'TinySign').carried, undefined);
  assert.equal(
    DRAWN.files.find((file) => file.path === 'components/TinySign.carried.js'),
    undefined,
  );
  const sign = await drawCopy(DRAWN, 'TinySign', exampleOf('TinySign', '<TinySign word="Tea" />'));
  assert.match(sign, /data-word="Tea"/, sign);
});

/**
 * A dial that holds a form value: it shows the one it is given and says 9 at a press. The shelf
 * binds one on it, 4 at first, and notes what it hears; a press of the dial changes what the dial
 * holds and not what is bound. Then the shelf binds 6.
 */
const DIAL = irOfPackage(
  packageOf(
    'wd-dials',
    [
      "import * as i0 from '@tiny/core';",
      "import { ElementRef, inject, signal } from '@tiny/core';",
      declaration(
        'class TinyDial',
        'Component',
        drawn(
          'wd-dial',
          '<button type="button" [attr.data-at]="_at()" (click)="_press()"></button>',
        ),
        [
          '_held = signal(0);',
          '_say = () => {};',
          '_at() {',
          '  const at = this._held();',
          '  return at;',
          '}',
          '_press() {',
          '  this._held.set(9);',
          '  this._say(9);',
          '}',
          'writeValue(value) {',
          '  this._held.set(value);',
          '}',
          'registerOnChange(say) {',
          '  this._say = say;',
          '}',
        ],
      ),
      declaration(
        'class TinyShelf',
        'Component',
        drawn(
          'wd-shelf',
          '<wd-dial [ngModel]="_bound()" (ngModelChange)="_hear($event)"></wd-dial><i [attr.data-first]="_first()" [attr.data-kept]="_kept()" [attr.data-heard]="_heard()"></i>',
        ),
        [
          '_host = inject(ElementRef);',
          '_bound = signal(4);',
          "_first = signal('');",
          "_kept = signal('');",
          '_heard = signal(0);',
          '_hear(value) {',
          '  this._heard.set(value);',
          '}',
          'ngAfterViewInit() {',
          "  const dial = () => this._host.nativeElement.querySelector('button');",
          '  setTimeout(() => {',
          "    this._first.set(dial().getAttribute('data-at'));",
          '    dial().click();',
          '    setTimeout(() => {',
          "      this._kept.set(dial().getAttribute('data-at'));",
          '      this._bound.set(6);',
          '    }, 100);',
          '  }, 100);',
          '}',
        ],
      ),
    ],
    ['TinyDial', 'TinyShelf'],
  ),
);

test('a form value bound on a component goes to its class, which keeps what a person gives it until another value is bound', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(DIAL, noValues);
  const [first] = componentOf(compiled, 'TinyShelf').examples;
  assert.ok(first, 'TinyShelf has an example');
  const shelf = await drawLive(page, compiled, 'TinyShelf', { ...first, code: '<TinyShelf />' });
  // Failed while the value was a property of the dial's element, which has none: the dial stayed at 0.
  assert.match(shelf, /data-first="4"/, shelf);
  assert.match(shelf, /data-heard="9"/, shelf);
  assert.match(shelf, /data-kept="9"/, shelf);
  assert.match(shelf, /<button [^>]*data-at="6"/, shelf);
});

// Failed before: `carried` named only open members, and an input is none.
test('the carried members name an input the view reads whichever way the class writes it, when the view writes it, or when it starts at what the class makes', () => {
  const signalInput =
    '{ classPropertyName: "size", publicName: "size", isSignal: true, isRequired: false, transformFunction: null }';
  const read = '<i [attr.data-size]="size"></i>';
  const ways: { template?: string; input?: string; members: string[] }[] = [
    { members: ['size = 1;', 'grow() {', '  this.size = 2;', '}'] },
    { members: ['size = 1;', 'grow() {', '  this.size += 2;', '}'] },
    { members: ['size = 1;', 'grow() {', '  this.size++;', '}'] },
    {
      members: [
        '_size = 1;',
        'get size() {',
        '  return this._size;',
        '}',
        'set size(value) {',
        '  this._size = value;',
        '}',
        'grow() {',
        '  this._size = 2;',
        '}',
      ],
    },
    {
      template: '<i [attr.data-size]="size()"></i>',
      input: signalInput,
      members: ['size = model(1);', 'grow() {', '  this.size.update((size) => size + 1);', '}'],
    },
    { template: `${read}<button (click)="size = 2"></button>`, members: ['size = 1;'] },
    // Failed while only a write counted: no prop's default holds what the class makes.
    { members: ['size = new Date(0);'] },
    { members: ['size = new Map().size;'] },
    { members: ['size = this._own;', '_own = 3;'] },
    // Failed while a function was read as a value a prop's default holds.
    { members: ['size = (a, b) => a === b;'] },
    { members: ['size = (one) => one;'] },
  ];
  for (const { template = read, input = '"size"', members } of ways) {
    const lines = [
      "import * as i0 from '@tiny/core';",
      "import { model } from '@tiny/core';",
      declaration(
        'class TinyBox',
        'Component',
        [...drawn('wd-box', template), `inputs: { size: ${input} }`],
        members,
      ),
    ];
    const box = componentIn(irOfPackage(packageOf('wd-box', lines, ['TinyBox'])), 'TinyBox');
    assert.deepEqual(box.carried?.members, ['size'], `${template} ${members.join(' ')}`);
  }
});
