// A carried class's effect, in a real page: it runs again whenever a signal it read in its last run
// has changed, as the framework's effects do: an input its parent sets later, a signal read through
// a computed member that a method writes later; one that writes what it reads stops, and one that
// reads a required input no one gave stops there. A class's effect first runs before the parts its view draws start, so what they write on it as they start
// stays. A
// directive's effect does the same: a host directive's, on a signal its host's class sets in a hook,
// and a view element's, on an input the view binds to a signal set later; a binding directive whose
// module builds a table from the framework's contexts of security writes what it is given. Needs
// Chrome, Edge or Chromium; skips when none starts. The packages, the classes and their names are
// invented. Inside a parent, a value the package's render measured there stands in only where the
// part's class answers nothing: what its effect or method sets later wins over it.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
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

/** The markup of `name`, of the package `lines` make, drawn in a real page as `<name />`. */
async function drawnOf(
  page: BrowserSession,
  lines: string[],
  exported: string[],
  name: string,
  measured?: (name: string) => Drawn | undefined,
): Promise<string> {
  const head = ["import * as i0 from '@tiny/core';", ...lines];
  const compiled = describeIr(
    irOfPackage(packageOf('wd-live', head, exported)),
    noValues,
    measured,
  );
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code: `<${name} />` });
}

test('a part whose effect on an input sets its open state opens once its parent sets that input after the first drawing', async (t) => {
  // Failed while an effect ran only once: the panel's effect never saw its input turn true, and the panel stayed shut.
  const page = await opened(t);
  if (page === undefined) return;
  const tip = await drawnOf(
    page,
    [
      "import { effect, input, signal } from '@tiny/core';",
      declaration(
        'class TinyTipPanel',
        'Component',
        [
          ...drawn(
            'wd-tip-panel',
            '<span class="wd-tip-anchor"></span>@if (_open()) {<div class="wd-tip-body"></div>}',
          ),
          'inputs: { visible: { classPropertyName: "visible", publicName: "visible", isSignal: true, isRequired: false, transformFunction: null } }',
        ],
        [
          'visible = input(false);',
          '_open = signal(false);',
          'constructor() {',
          '  effect(() => {',
          '    if (this.visible()) this._open.set(true);',
          '  });',
          '}',
        ],
      ),
      declaration(
        'class TinyTip',
        'Component',
        drawn('wd-tip', '<wd-tip-panel [visible]="_shown()"></wd-tip-panel>'),
        [
          '_shown = signal(false);',
          // Later, as a press sets it.
          'ngAfterViewInit() {',
          '  setTimeout(() => this._shown.set(true));',
          '}',
        ],
      ),
    ],
    ['TinyTipPanel', 'TinyTip'],
    'TinyTip',
  );
  assert.match(tip, /<div class="wd-tip-body">/, tip);
});

// Failed while only an effect of a constructor was kept: this one ran once, and the count stayed 0.
test('an effect a hook of the class makes, with its injector, runs again when what it read changes', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const count = await drawnOf(
    page,
    [
      "import { ElementRef, Injector, effect, inject, signal } from '@tiny/core';",
      declaration('class TinyCount', 'Component', drawn('wd-count', '<i>{{ _at() }}</i>'), [
        '_host = inject(ElementRef).nativeElement;',
        '_injector = inject(Injector);',
        '_typed = signal(0);',
        'ngAfterContentInit() {',
        "  effect(() => this._host.setAttribute('data-count', String(this._typed())), { injector: this._injector });",
        '}',
        // Later, as a person types.
        'ngAfterViewInit() {',
        '  setTimeout(() => this._typed.set(3), 50);',
        '}',
        '_at() {',
        '  const at = 1;',
        '  return at;',
        '}',
      ]),
    ],
    ['TinyCount'],
    'TinyCount',
  );
  assert.match(count, /data-count="3"/, count);
});

// Failed while the framework's options of an effect were taken for when it runs: it threw, and nothing ran.
test('an effect a function of the package makes, with its options, runs and runs again', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const told = await drawnOf(
    page,
    [
      "import { ElementRef, Injector, effect, inject, signal } from '@tiny/core';",
      'function heard(run, injector) {',
      '  const watcher = effect(run, { injector, manualCleanup: true });',
      '  return watcher;',
      '}',
      declaration('class TinyTold', 'Component', drawn('wd-told', '<i>told</i>'), [
        '_host = inject(ElementRef).nativeElement;',
        '_typed = signal(0);',
        'constructor() {',
        "  heard(() => this._host.setAttribute('data-count', String(this._typed())), inject(Injector));",
        '}',
        'ngAfterViewInit() {',
        '  setTimeout(() => this._typed.set(3), 50);',
        '}',
      ]),
    ],
    ['TinyTold'],
    'TinyTold',
  );
  assert.match(told, /data-count="3"/, told);
});

test('an effect that reads a required input no one gave stops there, as in the framework: it writes nothing', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const crate = await drawnOf(
    page,
    [
      "import { ElementRef, effect, inject, input } from '@tiny/core';",
      declaration(
        'class TinyCrate',
        'Component',
        [
          ...drawn('wd-crate', '<i class="wd-crate-in" [attr.data-at]="_at()"></i>'),
          'inputs: { load: { classPropertyName: "load", publicName: "load", isSignal: true, isRequired: true, transformFunction: null } }',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          'load = input.required();',
          'constructor() {',
          '  effect(() => {',
          "    this._host.setAttribute('data-started', 'yes');",
          "    this._host.setAttribute('data-load', String(this.load()));",
          '  });',
          '}',
          '_at() {',
          '  const at = 1;',
          '  return at;',
          '}',
        ],
      ),
    ],
    ['TinyCrate'],
    'TinyCrate',
  );
  assert.match(crate, /<wd-crate[^>]* data-started="yes"/, crate);
  // Failed while such an input read as undefined there: the effect went on with it.
  assert.doesNotMatch(crate, /data-load=/, crate);
});

test('an effect that reads a signal through a computed member runs again once a method writes that signal, and what it writes shows', async (t) => {
  // Failed while an effect ran only once: it never saw the new count, and the mark kept its first value.
  const page = await opened(t);
  if (page === undefined) return;
  const tally = await drawnOf(
    page,
    [
      "import { computed, effect, signal } from '@tiny/core';",
      declaration(
        'class TinyTally',
        'Component',
        drawn('wd-tally', '<i class="wd-tally-mark" [attr.data-seen]="_seen()"></i>'),
        [
          '_count = signal(1);',
          '_double = computed(() => this._count() * 2);',
          '_seen = signal(0);',
          'constructor() {',
          '  effect(() => {',
          '    this._seen.set(this._double());',
          '  });',
          '}',
          'ngAfterViewInit() {',
          '  setTimeout(() => this._bump());',
          '}',
          '_bump() {',
          '  this._count.set(3);',
          '}',
        ],
      ),
    ],
    ['TinyTally'],
    'TinyTally',
  );
  assert.match(tally, /<i class="wd-tally-mark" data-seen="6"/, tally);
});

test('what a class runs after every drawing sees what a later drawing changed, and what it writes shows', async (t) => {
  // Failed while no such work was carried: the class lost it, and the count kept its first value.
  const page = await opened(t);
  if (page === undefined) return;
  const heap = await drawnOf(
    page,
    [
      "import { ElementRef, afterEveryRender, inject, signal } from '@tiny/core';",
      declaration(
        'class TinyHeap',
        'Component',
        drawn(
          'wd-heap',
          '<i class="wd-heap-mark" [attr.data-seen]="_seen()"></i>@if (_more()) {<b class="wd-heap-more"></b>}',
        ),
        [
          '_host = inject(ElementRef).nativeElement;',
          '_seen = signal(0);',
          '_more = signal(false);',
          'constructor() {',
          '  afterEveryRender({ read: () => this._seen.set(this._host.children.length) });',
          '}',
          'ngAfterViewInit() {',
          '  setTimeout(() => this._more.set(true), 50);',
          '}',
        ],
      ),
    ],
    ['TinyHeap'],
    'TinyHeap',
  );
  assert.match(heap, /<i class="wd-heap-mark" data-seen="2"/, heap);
});

test('what a method a timer calls 300 ms after the first drawing writes shows: the page is read only once the timers it set have run', async (t) => {
  // Failed while the page was read once it stayed still for a fixed time: a later timer was missed (a slow machine runs
  // a short one as late).
  const page = await opened(t);
  if (page === undefined) return;
  const late = await drawnOf(
    page,
    [
      "import { signal } from '@tiny/core';",
      declaration(
        'class TinyLate',
        'Component',
        drawn('wd-late', '<i class="wd-late-mark" [attr.data-seen]="_seen()"></i>'),
        [
          '_seen = signal(1);',
          'ngAfterViewInit() {',
          '  setTimeout(() => this._mark(), 300);',
          '}',
          '_mark() {',
          '  this._seen.set(2);',
          '}',
        ],
      ),
    ],
    ['TinyLate'],
    'TinyLate',
  );
  assert.match(late, /<i class="wd-late-mark" data-seen="2"/, late);
});

test('an effect that writes a signal it reads runs again a few times, then stops: the page settles', async (t) => {
  // Failed while an effect ran only once (it ran once); with no cap it would run again without end.
  const page = await opened(t);
  if (page === undefined) return;
  const loop = await drawnOf(
    page,
    [
      "import { effect, signal } from '@tiny/core';",
      declaration(
        'class TinyLoop',
        'Component',
        drawn('wd-loop', '<i class="wd-loop-mark" [attr.data-runs]="_runs()"></i>'),
        [
          '_runs = signal(0);',
          'constructor() {',
          '  effect(() => {',
          '    this._runs.set(this._runs() + 1);',
          '  });',
          '}',
        ],
      ),
    ],
    ['TinyLoop'],
    'TinyLoop',
  );
  const runs = Number(/data-runs="(\d+)"/.exec(loop)?.[1]);
  assert.ok(runs > 1 && runs < 50, `the effect ran ${runs} times`);
});

test("a host directive's effect runs again once its host's class sets the signal it read, in a hook after the first drawing: what it writes on the host shows", async (t) => {
  // Failed while a directive's effects ran only once: the directive, made on the element as the
  // copy first drew it, wrote nothing then and never saw the attributes its host's class set.
  const page = await opened(t);
  if (page === undefined) return;
  const badge = await drawnOf(
    page,
    [
      "import { ElementRef, effect, inject, signal } from '@tiny/core';",
      declaration(
        'class TinyStamp',
        'Directive',
        ['selector: "[wd-stamp]"', 'host: { properties: { "class": "_kind()" } }'],
        [
          '_element = inject(ElementRef);',
          '_attrs = signal(undefined);',
          'constructor() {',
          '  effect(() => {',
          '    for (const [key, value] of Object.entries(this._attrs() ?? {})) this._element.nativeElement.setAttribute(key, String(value));',
          '  });',
          '}',
          'setAttrs(attrs) {',
          '  this._attrs.set(attrs);',
          '}',
          '_kind() {',
          "  const kind = 'wd-stamp';",
          '  return kind;',
          '}',
        ],
      ),
      declaration(
        'class TinyBadge',
        'Component',
        [
          ...drawn('wd-badge', '<i class="wd-badge-dot" [attr.data-at]="_at()"></i>'),
          'hostDirectives: [{ directive: TinyStamp }]',
        ],
        [
          '_stamp = inject(TinyStamp, { self: true });',
          'ngAfterViewChecked() {',
          "  this._stamp.setAttrs({ 'data-name': 'badge' });",
          '}',
          '_at() {',
          '  const at = 1;',
          '  return at;',
          '}',
        ],
      ),
    ],
    ['TinyStamp', 'TinyBadge'],
    'TinyBadge',
  );
  assert.match(badge, /<wd-badge[^>]* class="[^"]*\bwd-stamp\b/, badge);
  assert.match(badge, /<wd-badge[^>]* data-name="badge"/, badge);
});

test("a view element's directive effect runs again once the input it read changes after the first drawing: what it writes on the element shows", async (t) => {
  // Failed while a directive's effects ran only once: the directive was given the new input and
  // its effect kept the first one.
  const page = await opened(t);
  if (page === undefined) return;
  const strip = await drawnOf(
    page,
    [
      "import { ElementRef, effect, inject, input, signal } from '@tiny/core';",
      declaration(
        'class TinyLabel',
        'Directive',
        [
          'selector: "[wd-label]"',
          'inputs: { label: { classPropertyName: "label", publicName: "wdLabel", isSignal: true, isRequired: false, transformFunction: null } }',
        ],
        [
          'label = input(undefined);',
          '_element = inject(ElementRef);',
          'constructor() {',
          '  effect(() => {',
          "    this._element.nativeElement.setAttribute('data-label', String(this.label()));",
          '  });',
          '}',
        ],
      ),
      declaration(
        'class TinyStrip',
        'Component',
        drawn('wd-strip', '<i class="wd-strip-tab" wd-label [wdLabel]="_label()"></i>'),
        [
          "_label = signal('none');",
          // Later, as a press sets it.
          'ngAfterViewInit() {',
          "  setTimeout(() => this._label.set('tab'));",
          '}',
        ],
      ),
    ],
    ['TinyLabel', 'TinyStrip'],
    'TinyStrip',
  );
  assert.match(strip, /<i class="wd-strip-tab"[^>]* data-label="tab"/, strip);
});

test("a class's effect first runs before the parts its view draws start: a record it sets keeps what a part writes into it as it starts", async (t) => {
  // Failed while a class's first effects ran after its parts' start hooks: the board's effect put a
  // new record in place of the one the note had written into, and the note, drawn again later, read
  // nothing back.
  const page = await opened(t);
  if (page === undefined) return;
  const board = await drawnOf(
    page,
    [
      "import { effect, inject, input, signal } from '@tiny/core';",
      declaration(
        'class TinyBoard',
        'Component',
        [
          ...drawn(
            'wd-board',
            '<wd-note></wd-note><b class="wd-board-at" [attr.data-at]="_at()"></b>',
          ),
          'inputs: { notesIn: { classPropertyName: "notesIn", publicName: "notesIn", isSignal: true, isRequired: false, transformFunction: null } }',
        ],
        [
          'notesIn = input(undefined);',
          'notes = {};',
          'constructor() {',
          '  effect(() => {',
          '    this.notes = this.notesIn() ?? {};',
          '  });',
          '}',
          ...AT,
        ],
      ),
      declaration(
        'class TinyNote',
        'Component',
        drawn(
          'wd-note',
          `<i class="wd-note-mark" [attr.data-seen]="_board.notes.first ? 'kept' : 'lost'" [attr.data-tick]="_tick()"></i>`,
        ),
        [
          '_board = inject(TinyBoard);',
          '_tick = signal(0);',
          'ngOnInit() {',
          "  this._board.notes['first'] = { value: null };",
          '}',
          // A later drawing, as a press makes one.
          'ngAfterViewInit() {',
          '  setTimeout(() => this._tick.set(1));',
          '}',
        ],
      ),
    ],
    ['TinyBoard', 'TinyNote'],
    'TinyBoard',
  );
  assert.match(board, /<i class="wd-note-mark" data-seen="kept" data-tick="1"/, board);
});

test("a class's effect first runs before the parts its view draws start: a list it sets keeps each part that joins it as it starts", async (t) => {
  // Failed while a class's first effects ran after its parts' start hooks: the group's effect put a
  // new list in place of the one both members had joined, and each member, drawn again later, read
  // an empty list. The members reach the group through a token the group's own providers give.
  const page = await opened(t);
  if (page === undefined) return;
  const group = await drawnOf(
    page,
    [
      "import { InjectionToken, effect, forwardRef, inject, input, signal } from '@tiny/core';",
      "const TINY_GROUP = new InjectionToken('group');",
      declaration(
        'class TinyGroup',
        'Component',
        [
          ...drawn(
            'wd-group',
            '<wd-member></wd-member><wd-member></wd-member><b class="wd-group-at" [attr.data-at]="_at()"></b>',
          ),
          'inputs: { preset: { classPropertyName: "preset", publicName: "preset", isSignal: true, isRequired: false, transformFunction: null } }',
          'providers: [{ provide: TINY_GROUP, useExisting: forwardRef(() => TinyGroup) }]',
        ],
        [
          'preset = input(undefined);',
          'members = [];',
          'constructor() {',
          '  effect(() => {',
          '    this.members = [...(this.preset() ?? [])];',
          '  });',
          '}',
          ...AT,
        ],
      ),
      declaration(
        'class TinyMember',
        'Component',
        drawn(
          'wd-member',
          '<u class="wd-member-mark" [attr.data-size]="_group.members.length" [attr.data-tick]="_tick()"></u>',
        ),
        [
          '_group = inject(TINY_GROUP);',
          '_tick = signal(0);',
          'ngOnInit() {',
          '  this._group.members.push(this);',
          '}',
          // A later drawing, as a press makes one.
          'ngAfterViewInit() {',
          '  setTimeout(() => this._tick.set(1));',
          '}',
        ],
      ),
    ],
    ['TinyGroup', 'TinyMember'],
    'TinyGroup',
  );
  assert.equal(
    group.match(/<u class="wd-member-mark" data-size="2" data-tick="1"/g)?.length,
    2,
    group,
  );
});

/**
 * A binding directive whose effect writes each attribute it is given on its element, past a table
 * the module builds at its top from the framework's contexts of security (the attributes it would
 * clean first).
 */
const BINDS = [
  'const WD_CLEANED = { href: SecurityContext.URL, src: SecurityContext.URL, innerhtml: SecurityContext.HTML };',
  declaration(
    'class TinyBind',
    'Directive',
    ['selector: "[wd-bind]"'],
    [
      '_element = inject(ElementRef);',
      '_attrs = signal(undefined);',
      'constructor() {',
      '  effect(() => {',
      '    for (const [key, value] of Object.entries(this._attrs() ?? {})) {',
      '      if (WD_CLEANED[key.toLowerCase()] !== undefined) continue;',
      '      this._element.nativeElement.setAttribute(key, String(value));',
      '    }',
      '  });',
      '}',
      'setAttrs(attrs) {',
      '  this._attrs.set(attrs);',
      '}',
    ],
  ),
  declaration(
    'class TinyPart',
    'Directive',
    ['selector: "[wd-part]"'],
    ['onAfterViewChecked() {}', 'ngAfterViewChecked() {', '  this.onAfterViewChecked();', '}'],
  ),
];

/**
 * A method whose local keeps it open: a view that reads it reads its class, so the copy makes that
 * class and runs its hooks (a view that reads nothing of its class makes none).
 */
const AT = ['_at() {', '  const at = 1;', '  return at;', '}'];

/**
 * A component `Tiny<Name>` drawn as `<wd-<name>>` that extends the base above, its binding directive
 * on its host: its own hook, which the base's check of its view calls, gives the directive its
 * sections.
 */
const boundPart = (name: string): string =>
  declaration(
    `class Tiny${name[0]?.toUpperCase()}${name.slice(1)} extends TinyPart`,
    'Component',
    [
      ...drawn(`wd-${name}`, `<i class="wd-${name}-in" [attr.data-at]="_at()"></i>`),
      'hostDirectives: [{ directive: TinyBind }]',
    ],
    [
      '_bind = inject(TinyBind, { self: true });',
      'onAfterViewChecked() {',
      `  this._bind.setAttrs({ 'data-wd-name': '${name}', 'data-wd-section': 'root', 'data-wd-on': 'true' });`,
      '}',
      ...AT,
    ],
  );

test("a base class's check of its view writes its sections on the host through a binding directive whose module reads the framework's contexts of security", async (t) => {
  // Failed while those contexts were not carried: the table built from them was a lost value, the
  // directive's effect threw at its first attribute, and the host held no section.
  const page = await opened(t);
  if (page === undefined) return;
  const chip = await drawnOf(
    page,
    [
      "import { ElementRef, SecurityContext, effect, inject, signal } from '@tiny/core';",
      ...BINDS,
      boundPart('chip'),
    ],
    ['TinyBind', 'TinyChip'],
    'TinyChip',
  );
  assert.match(chip, /<wd-chip[^>]* data-wd-name="chip"/, chip);
  assert.match(chip, /<wd-chip[^>]* data-wd-section="root"/, chip);
});

test('a parent that finds its active child by the sections the child writes through a binding directive places its bar by a style variable', async (t) => {
  // Failed while the framework's contexts of security were not carried: the child wrote no section,
  // the parent found no active child, and its bar kept no place.
  const page = await opened(t);
  if (page === undefined) return;
  const row = await drawnOf(
    page,
    [
      "import { ElementRef, SecurityContext, effect, inject, signal } from '@tiny/core';",
      ...BINDS,
      boundPart('pick'),
      declaration(
        'class TinyRow',
        'Component',
        drawn(
          'wd-row',
          '<wd-pick></wd-pick><span class="wd-row-bar" [attr.data-at]="_at()"></span>',
        ),
        [
          ...AT,
          '_host = inject(ElementRef);',
          'ngAfterViewInit() {',
          '  setTimeout(() => this._place());',
          '}',
          '_place() {',
          '  const root = this._host.nativeElement;',
          `  const active = root.querySelector('[data-wd-name="pick"][data-wd-on="true"]');`,
          "  root.querySelector('.wd-row-bar').style.setProperty('--wd-row-at', active ? 'found' : 'none');",
          '}',
        ],
      ),
    ],
    ['TinyBind', 'TinyPick', 'TinyRow'],
    'TinyRow',
  );
  assert.match(row, /<span class="wd-row-bar"[^>]*style="--wd-row-at: found/, row);
});

/**
 * What the package's render held where `parent` drew `part`: its `member` as `value`, the same in
 * every example, and nothing of the part standing alone.
 */
const heldWithin =
  (parent: string, part: string, member: string, value: unknown) =>
  (name: string): Drawn | undefined =>
    name === parent
      ? {
          html: `<wd-${parent} ${SCOPE_MARK}="${parent}" class="wd-${parent}"><wd-${part} class="wd-${part}"></wd-${part}></wd-${parent}>\n`,
          values: { [`${part}.${member}`]: value },
        }
      : undefined;

test("inside a parent, what a part's effect sets from an input after a press shows, not the value measured there at rest", async (t) => {
  // Failed while the measured value came after the class's answers: the panel stayed shut inside its parent.
  const page = await opened(t);
  if (page === undefined) return;
  const tip = await drawnOf(
    page,
    [
      "import { effect, input, signal } from '@tiny/core';",
      declaration(
        'class TinyTipPanel',
        'Component',
        [
          ...drawn('wd-tip-panel', '@if (_open()) {<div class="wd-tip-body"></div>}'),
          'inputs: { visible: { classPropertyName: "visible", publicName: "visible", isSignal: true, isRequired: false, transformFunction: null } }',
        ],
        [
          'visible = input(false);',
          '_open = signal(false);',
          'constructor() {',
          '  effect(() => {',
          '    if (this.visible()) this._open.set(true);',
          '  });',
          '}',
        ],
      ),
      declaration(
        'class TinyTip',
        'Component',
        drawn('wd-tip', '<wd-tip-panel [visible]="_shown()"></wd-tip-panel>'),
        [
          '_shown = signal(false);',
          'ngAfterViewInit() {',
          '  setTimeout(() => this._shown.set(true));',
          '}',
        ],
      ),
    ],
    ['TinyTipPanel', 'TinyTip'],
    'TinyTip',
    heldWithin('TinyTip', 'TinyTipPanel', '_open', false),
  );
  assert.match(tip, /<div class="wd-tip-body">/, tip);
});

test("inside a parent, what a part's method sets on a timer shows, not the value measured there at rest", async (t) => {
  // Failed while the measured value came after the class's answers: the drawer stayed shut inside its parent.
  const page = await opened(t);
  if (page === undefined) return;
  const desk = await drawnOf(
    page,
    [
      "import { signal } from '@tiny/core';",
      declaration(
        'class TinyDrawer',
        'Component',
        drawn('wd-drawer', '@if (_open()) {<div class="wd-drawer-body"></div>}'),
        [
          '_open = signal(false);',
          'ngAfterViewInit() {',
          '  setTimeout(() => this._pull());',
          '}',
          '_pull() {',
          '  this._open.set(true);',
          '}',
        ],
      ),
      declaration('class TinyDesk', 'Component', drawn('wd-desk', '<wd-drawer></wd-drawer>')),
    ],
    ['TinyDrawer', 'TinyDesk'],
    'TinyDesk',
    heldWithin('TinyDesk', 'TinyDrawer', '_open', false),
  );
  assert.match(desk, /<div class="wd-drawer-body">/, desk);
});

test("inside a parent, the value measured there at rest still draws where the part's class answers nothing", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const shelf = await drawnOf(
    page,
    [
      declaration(
        'class TinyTag',
        'Component',
        drawn('wd-tag', '<b class="wd-tag-label">{{ _label }}</b>'),
      ),
      declaration('class TinyShelf', 'Component', drawn('wd-shelf', '<wd-tag></wd-tag>')),
    ],
    ['TinyTag', 'TinyShelf'],
    'TinyShelf',
    heldWithin('TinyShelf', 'TinyTag', '_label', 'May'),
  );
  assert.match(shelf, /<b class="wd-tag-label">May<\/b>/, shelf);
});
