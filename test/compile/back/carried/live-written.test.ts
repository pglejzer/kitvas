// What a listener of a copy that makes its class writes to a member of the class: the view sets
// the member on the instance its copy keeps, by the name the template writes, so its setter runs
// and the copy draws again with what it then reads. A two-way binding writes so when the nested
// component says its value changed. And an input the class's own code writes, or its view, is read
// from the class: the last write wins, the page's or the class's. The live tests need Chrome, Edge
// or Chromium; they skip when none starts. The packages, the classes and their names are invented.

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
 * A switch whose class keeps its input `lit` in another field and flips it at a press; a lamp whose
 * class adds one to its input `level` at a press, and the room that gives the lamp 1, presses it,
 * draws again, then gives it 7; a tag whose constructor names it; a chip whose class clears its
 * label as it starts; and a sign whose input only its own setter keeps.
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
    ['TinySwitch', 'TinyLamp', 'TinyRoom', 'TinyTag', 'TinyChip', 'TinySign'],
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

// Failed before: the copy drew the prop, though its class had cleared the input.
test('an input the class clears is drawn as nothing, though the page gave it a value', async () => {
  const chip = await drawCopy(DRAWN, 'TinyChip', exampleOf('TinyChip', '<TinyChip label="Tea" />'));
  assert.match(chip, /wd-chip-in/, chip);
  assert.doesNotMatch(chip, /data-label/, chip);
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

// Failed before: `carried` named only open members, and an input is none.
test('the carried members name an input the view reads whichever way the class writes it, or when the view writes it', () => {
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
