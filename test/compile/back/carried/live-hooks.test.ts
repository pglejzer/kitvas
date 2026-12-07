// What the framework hands a carried class and when it calls it, in a real page: the injector a
// class asks for as it is made reaches later, from where the class was made, what the class could
// reach then; the check hook runs after the start hook and again at each later drawing; a check of
// its view the class asks for draws at once; and a copy that, open, draws a panel in place of its
// element still has its class made. Needs Chrome, Edge or Chromium; skips when none starts. The
// packages, the classes and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { opened as openedBy } from '../../../../src/compile/domain/front/angular/trigger.ts';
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

/** A method of a class whose local keeps the member open: the view reads it from the class. */
const AT = ['_at() {', '  const at = 1;', '  return at;', '}'];

/** The IR of the component `name`, alone in the package its `top` lines, `members` and `template` make. */
function irOf(name: string, tag: string, template: string, members: string[], top: string[]): Ir {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { ChangeDetectorRef, ElementRef, InjectionToken, Injector, inject } from '@tiny/core';",
    ...top,
    declaration(`class ${name}`, 'Component', drawn(tag, template), [...members, ...AT]),
  ];
  return irOfPackage(packageOf(tag, lines, [name]));
}

/** The markup of `code`, which draws the component `name` of `ir`, in a real page. */
async function live(page: BrowserSession, ir: Ir, name: string, code: string): Promise<string> {
  const compiled = describeIr(ir, noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code });
}

// Fails today: the framework's injector is not carried, so the field that asks for it is lost and
// the class reaches nothing through it later.
test('the injector a class asks for as it is made reaches later what the class could reach then, answers the fallback for what it cannot, and throws with none', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const ir = irOf(
    'TinyWell',
    'wd-well',
    '<i class="wd-well-in" [attr.data-at]="_at()"></i>',
    [
      '_host = inject(ElementRef).nativeElement;',
      '_injector = inject(Injector);',
      // Once drawn, outside any step of its making, it writes what the injector gives on its element.
      'ngAfterViewInit() {',
      '  setTimeout(() => {',
      "    const on = document.querySelector('wd-well');",
      "    on.setAttribute('data-ink', this._injector.get(TINY_INK));",
      "    on.setAttribute('data-none', this._injector.get(TINY_NONE, 'nothing'));",
      "    on.setAttribute('data-own', String(this._injector.get(ElementRef).nativeElement === this._host));",
      '    try {',
      '      this._injector.get(TINY_NONE);',
      '    } catch {',
      "      on.setAttribute('data-threw', 'yes');",
      '    }',
      '  });',
      '}',
    ],
    [
      // What the root gives, and a token nothing gives.
      "const TINY_INK = new InjectionToken('TINY_INK', { providedIn: 'root', factory: () => 'blue' });",
      "const TINY_NONE = new InjectionToken('TINY_NONE');",
    ],
  );
  const well = await live(page, ir, 'TinyWell', '<TinyWell />');
  assert.match(well, /<wd-well[^>]* data-ink="blue"/, well);
  assert.match(well, /<wd-well[^>]* data-none="nothing"/, well);
  // Its own element: the injector reaches in the copy it was asked for in.
  assert.match(well, /<wd-well[^>]* data-own="true"/, well);
  assert.match(well, /<wd-well[^>]* data-threw="yes"/, well);
});

// Failed before: asking for what the kit does not carry threw though the ask was optional, so the
// step that asked was lost.
test('an optional ask of what the kit does not carry answers null, as for what nothing gives', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const ir = irOf(
    'TinyMode',
    'wd-mode',
    '<i class="wd-mode-in" [attr.data-at]="_at()"></i>',
    [
      'constructor() {',
      "  inject(ElementRef).nativeElement.setAttribute('data-mode', String(inject(FRAME_MODE, { optional: true })));",
      '}',
    ],
    ["import { FRAME_MODE } from '@tiny/core';"],
  );
  const mode = await live(page, ir, 'TinyMode', '<TinyMode />');
  assert.match(mode, /<wd-mode[^>]* data-mode="null"/, mode);
});

// Fails today: the check hook is not among the hooks the runtime calls, so it never runs.
test('the check hook runs after the start hook, and again when the copy draws again', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const ir = irOf(
    'TinyDial',
    'wd-dial',
    '<i class="wd-dial-in" [attr.data-at]="_at()"></i>',
    [
      '_redraw = inject(ChangeDetectorRef);',
      "_order = '';",
      '_checks = 0;',
      'ngOnInit() {',
      "  this._order += 'start,';",
      '}',
      'ngDoCheck() {',
      "  this._order += 'check,';",
      '  this._checks += 1;',
      '}',
      // Once drawn it writes the order so far on its element, asks for a check and writes whether one came.
      'ngAfterViewInit() {',
      '  setTimeout(() => {',
      "    const on = document.querySelector('wd-dial');",
      "    on.setAttribute('data-order', this._order.slice(0, 12));",
      '    const before = this._checks;',
      '    this._redraw.markForCheck();',
      "    setTimeout(() => on.setAttribute('data-again', String(this._checks > before)), 20);",
      '  });',
      '}',
    ],
    [],
  );
  const dial = await live(page, ir, 'TinyDial', '<TinyDial />');
  assert.match(dial, /<wd-dial[^>]* data-order="start,check,"/, dial);
  assert.match(dial, /<wd-dial[^>]* data-again="true"/, dial);
});

// Failed while the check a class asked for waited until its code had run, and a view query listed
// what its view drew in the order it was drawn: the list still missed what the check drew, then held
// it last, so a slider that draws its first thumb only once it knows it has two placed both on one.
test("a check of its view the class asks for draws at once, and a view query lists what it finds in the view's order", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const ir = irOfPackage(
    packageOf(
      'wd-pair',
      [
        "import * as i0 from '@tiny/core';",
        "import { ChangeDetectorRef, ElementRef, inject } from '@tiny/core';",
        declaration(
          'class TinyKnob',
          'Directive',
          ['selector: "[wd-knob]"', 'inputs: { at: ["wdKnobAt", "at"] }'],
          ['at = 0;'],
        ),
        declaration(
          'class TinyPair',
          'Component',
          [
            ...drawn(
              'wd-pair',
              '@if (_isTwo()) {<i class="wd-pair-knob" wd-knob [wdKnobAt]="1"></i>}<i class="wd-pair-knob" wd-knob [wdKnobAt]="2" [attr.data-at]="_at()"></i>',
            ),
            'viewQueries: [{ propertyName: "_knobs", predicate: TinyKnob, descendants: true }]',
          ],
          [
            '_host = inject(ElementRef).nativeElement;',
            '_redraw = inject(ChangeDetectorRef);',
            '_knobs;',
            '_two = false;',
            // Once drawn it learns it has two knobs, asks for a check and writes the knobs it finds.
            'ngAfterViewInit() {',
            '  this._two = true;',
            '  this._redraw.detectChanges();',
            "  this._host.setAttribute('data-knobs', this._knobs.map((knob) => knob.at).join(','));",
            '}',
            '_isTwo() {',
            '  const two = this._two;',
            '  return two;',
            '}',
            ...AT,
          ],
        ),
      ],
      ['TinyKnob', 'TinyPair'],
    ),
  );
  const pair = await live(page, ir, 'TinyPair', '<TinyPair />');
  assert.match(pair, /<wd-pair[^>]* data-knobs="1,2"/, pair);
});

// Failed before the class of such a copy was made on a detached element: no element of its own was
// drawn, so the drawing threw and the page held nothing.
test('a copy that, open, draws a panel in place of its element has its class made, and its start hook runs', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const ir = irOf(
    'TinyLid',
    'wd-lid',
    '<i class="wd-lid-in" [attr.data-at]="_at()"></i>',
    [
      // The class, started, marks the panel on the page.
      'ngOnInit() {',
      "  setTimeout(() => document.querySelector('.wd-lid-in').setAttribute('data-made', 'yes'));",
      '}',
    ],
    [],
  );
  // The lid as the front end leaves one a trigger opens: its parts drawn only when it is open.
  const lid: Ir = {
    ...ir,
    components: ir.components.map((one) =>
      openedBy(one, { name: 'TinyLidTrigger', input: 'lid' }, undefined),
    ),
  };
  const open = await live(page, lid, 'TinyLid', '<TinyLid open />');
  assert.match(open, /<i [^>]*data-made="yes"/, open);
  // Its own element is not drawn: the panel stands in its place.
  assert.doesNotMatch(open, /<wd-lid[ >]/, open);
});
