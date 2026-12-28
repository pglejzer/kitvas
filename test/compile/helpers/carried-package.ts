// A package whose components' copies carry their classes, written as a build writes a module: it
// imports the framework as one namespace its declarations hand themselves. A stepper reads a root
// service, a value a provider function gives, a state its start hook sets, an input, and a function
// of a package that is not installed beside it; it also leaves a field no code of its class sets. A badge reads a
// token nothing gives. A rail finds the knobs drawn inside it through its content queries: the
// first by a token each knob gives as itself, all of them by their class. A shell draws a body of
// its own unless it is given one, and counts the marks a query of the class it extends keeps. Views
// holds classes that reach what their own views draw. A pad's view puts a directive of its package
// on an element and binds that directive's inputs. A grid lays out the cells it holds from a hook,
// though its view reads none of its members. A dial turns the needle its view draws, found by a
// token the needle gives, though the needle's view reads none of its members. A nav's class needs
// the panel its input takes, and a link that stands in the nav reads the panel through it. Tabs
// keep the tabs they are given and mark the one they pick, though their view draws no tab; piped
// tabs hear their list's changes through an operator made as a library of streams makes one. Steps
// keep steps that stand off the page, and a pressed head picks its step. Leaves draw the template
// of each leaf they find. The packages, the classes and their names are invented.

import type { PackageSource } from '../../../src/compile/ports/source.ts';
import { declaration, declared, drawn, packageOf, packageWith, typesOf } from './inline-package.ts';

/** The module's own lines, the imports first. */
export const STEPPER_LINES = [
  "import * as i0 from '@tiny/core';",
  "import { InjectionToken, inject, signal } from '@tiny/core';",
  "import { remoteCount } from '@tiny/elsewhere';",
  'const WD_PAD = 4;',
  "const TINY_CLOCK = new InjectionToken('clock');",
  "const TINY_MISSING = new InjectionToken('missing');",
  'function provideTinyClock() {',
  '  return [{ provide: TINY_CLOCK, useValue: 3 }];',
  '}',
  'class TinyLabels {',
  "  next = 'Next';",
  '  static ɵprov = i0.ɵɵngDeclareInjectable({ minVersion: "12.0.0", version: "22.0.0", ngImport: i0, type: TinyLabels, providedIn: "root" });',
  '}',
  declaration(
    'class TinyStepper',
    'Component',
    [
      ...drawn(
        'wd-stepper',
        '<span class="wd-stepper-label">{{ _label() }}</span><b class="wd-stepper-count">{{ _count() }}</b><em class="wd-stepper-ticks">{{ _ticks() }}</em><i class="wd-stepper-far" [attr.data-pending]="_pending">{{ _far() }}</i>',
      ),
      'inputs: { step: "step" }',
    ],
    [
      'step = 1;',
      '_labels = inject(TinyLabels);',
      '_clock = inject(TINY_CLOCK);',
      '_count = signal(2);',
      '_pending;',
      'ngOnInit() {',
      '  this._count.set(this._count() + 3);',
      '}',
      // Each keeps a local, so the front end leaves the member itself open.
      '_label() {',
      '  const labels = this._labels;',
      "  return labels.next + ' ' + (this.step + WD_PAD);",
      '}',
      '_ticks() {',
      '  const clock = this._clock;',
      '  return clock * 2;',
      '}',
      '_far() {',
      '  return remoteCount(this._count());',
      '}',
    ],
  ),
  declaration(
    'class TinyBadge',
    'Component',
    drawn('wd-badge', '<span class="wd-badge-text">{{ _text() }}</span>'),
    [
      '_missing = inject(TINY_MISSING);',
      '_text() {',
      '  const missing = this._missing;',
      '  return missing.label;',
      '}',
    ],
  ),
];

export const STEPPER_EXPORTS = ['TinyStepper', 'TinyBadge', 'TinyLabels', 'provideTinyClock'];

export const STEPPER = packageOf('wd-stepper', STEPPER_LINES, STEPPER_EXPORTS);

/** The file of the stepper's module among the carried files. */
export const STEPPER_MODULE = 'components/carried/wd-stepper/fesm2022/wd-stepper.js';

/**
 * A rail and its knobs: as it is drawn, the rail places its first knob (which writes on the knob's
 * own element) and marks its own element with how many knobs it holds and whether it is on the page.
 */
export const RAIL = packageOf(
  'wd-rail',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, InjectionToken, inject } from '@tiny/core';",
    "const TINY_KNOB = new InjectionToken('TinyKnob');",
    declaration(
      'class TinyKnob',
      'Component',
      [
        ...drawn('wd-knob', '<span class="wd-knob-dot" [attr.data-kind]="_kind()"></span>'),
        'providers: [{ provide: TINY_KNOB, useExisting: TinyKnob }]',
      ],
      [
        '_host = inject(ElementRef).nativeElement;',
        '_place(onPage) {',
        "  this._host.style.left = onPage ? '7px' : '0px';",
        '}',
        '_kind() {',
        "  const kind = 'round';",
        '  return kind;',
        '}',
      ],
    ),
    declaration(
      'class TinyRail',
      'Component',
      [
        ...drawn(
          'wd-rail',
          '<div class="wd-rail-track" [attr.data-count]="_count()"></div><ng-content></ng-content>',
        ),
        'queries: [{ propertyName: "_knob", first: true, predicate: TINY_KNOB, descendants: true }, { propertyName: "_knobs", predicate: TinyKnob, descendants: true }]',
      ],
      [
        '_elementRef = inject(ElementRef);',
        '_knob;',
        '_knobs;',
        'ngAfterViewInit() {',
        '  this._knob._place(this._elementRef.nativeElement.isConnected);',
        "  this._elementRef.nativeElement.setAttribute('data-knobs', String(this._count()));",
        '}',
        '_count() {',
        '  const knobs = this._knobs;',
        '  return knobs.length;',
        '}',
      ],
    ),
  ],
  ['TinyKnob', 'TinyRail'],
);

/**
 * A shell that draws a body of its own when its content holds none (a content query), and counts
 * the marks a list query of the class it extends keeps. Two bodies extend the shell's body class:
 * one gives itself as that class (its providers), one does not.
 */
export const SHELL = packageOf(
  'wd-shell',
  [
    "import * as i0 from '@tiny/core';",
    declaration('class TinyMark', 'Component', drawn('wd-mark', '')),
    declaration(
      'class TinyShellBody',
      'Component',
      drawn('wd-shell-body', '<span class="wd-shell-body-side" [attr.data-side]="_side()"></span>'),
      ['_side() {', "  const side = 'main';", '  return side;', '}'],
    ),
    declaration(
      'class TinyWideBody extends TinyShellBody',
      'Component',
      drawn('wd-wide-body', '<i [attr.data-side]="_side()"></i>'),
    ),
    declaration('class TinyOwnBody extends TinyShellBody', 'Component', [
      ...drawn('wd-own-body', '<i [attr.data-side]="_side()"></i>'),
      'providers: [{ provide: TinyShellBody, useExisting: TinyOwnBody }]',
    ]),
    declaration(
      'class ShellBase',
      'Directive',
      ['queries: [{ propertyName: "_marks", predicate: TinyMark }]'],
      ['_marks;'],
    ),
    declaration(
      'class TinyShell extends ShellBase',
      'Component',
      [
        ...drawn(
          'wd-shell',
          '<div class="wd-shell-top" [attr.data-marks]="_count()"></div><ng-content></ng-content>@if (!_body) {<wd-shell-body></wd-shell-body>}',
        ),
        'queries: [{ propertyName: "_body", first: true, predicate: TinyShellBody }]',
      ],
      ['_body;', '_count() {', '  const marks = this._marks;', '  return marks.length;', '}'],
    ),
  ],
  ['TinyMark', 'TinyOwnBody', 'TinyShell', 'TinyShellBody', 'TinyWideBody'],
);

/**
 * Classes that reach what their own views draw. A field finds its entry by the name its template
 * gives it (a view query), and its host listener focuses it; a note that reads a field nothing fills
 * stays open. A deck counts the faces its view draws (a list view query of their class). A toolbar's
 * template reads its button and its menu by the names it gives them, in bindings and in a listener,
 * and presses the button once drawn.
 */
export const VIEWS = packageOf(
  'wd-views',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, inject } from '@tiny/core';",
    declaration(
      'class TinyField',
      'Component',
      [
        ...drawn(
          'wd-field',
          '<input class="wd-field-entry" #entry><span class="wd-field-note">{{ _note() }}</span>',
        ),
        'host: { listeners: { "click": "focus()" } }',
        'viewQueries: [{ propertyName: "_entry", first: true, predicate: ["entry"], descendants: true }]',
      ],
      [
        '_elementRef = inject(ElementRef);',
        '_entry;',
        '_spare;',
        'ngAfterViewInit() {',
        '  setTimeout(() => this._elementRef.nativeElement.click());',
        '}',
        'focus() {',
        '  const entry = this._entry.nativeElement;',
        '  entry.focus();',
        "  entry.setAttribute('data-focused', String(entry.ownerDocument.activeElement === entry));",
        '}',
        '_note() {',
        '  const spare = this._spare;',
        '  return spare;',
        '}',
      ],
    ),
    declaration(
      'class TinyFace',
      'Component',
      [
        ...drawn('wd-face', '<span class="wd-face-dot" [attr.data-kind]="_kind()"></span>'),
        'inputs: { label: "label" }',
      ],
      ["label = '';", '_kind() {', "  const kind = 'flat';", '  return kind;', '}'],
    ),
    declaration(
      'class TinyDeck',
      'Component',
      [
        ...drawn(
          'wd-deck',
          '<div class="wd-deck-row" [attr.data-count]="_count()"><wd-face label="one"></wd-face><wd-face label="two"></wd-face></div>',
        ),
        'viewQueries: [{ propertyName: "_faces", predicate: TinyFace, descendants: true }]',
      ],
      [
        '_elementRef = inject(ElementRef);',
        '_faces;',
        'ngAfterViewInit() {',
        "  this._elementRef.nativeElement.setAttribute('data-faces', this._faces.map((face) => face.label).join(','));",
        '}',
        '_count() {',
        '  const faces = this._faces;',
        '  return faces.length;',
        '}',
      ],
    ),
    declaration(
      'class TinyMenu',
      'Component',
      drawn('wd-menu', '<span class="wd-menu-dot" [attr.data-kind]="_kind()"></span>'),
      [
        '_elementRef = inject(ElementRef);',
        'size = 3;',
        'open() {',
        "  this._elementRef.nativeElement.setAttribute('data-open', 'yes');",
        '}',
        '_kind() {',
        "  const kind = 'list';",
        '  return kind;',
        '}',
      ],
    ),
    declaration(
      'class TinyToolbar',
      'Component',
      drawn(
        'wd-toolbar',
        '<button class="wd-toolbar-button" #trigger [attr.data-tag]="trigger.tagName" [attr.data-size]="menu.size" (click)="menu.open()"></button><wd-menu #menu></wd-menu>',
      ),
      [
        '_elementRef = inject(ElementRef);',
        'ngAfterViewInit() {',
        // Once the copy is drawn again with what the names read.
        "  setTimeout(() => this._elementRef.nativeElement.querySelector('button').click(), 20);",
        '}',
      ],
    ),
  ],
  ['TinyField', 'TinyFace', 'TinyDeck', 'TinyMenu', 'TinyToolbar'],
);

/**
 * A pad whose view puts a wave on an element: a directive of the package, whose host reads none of
 * its inputs, that marks its element once its trigger is pressed, unless it is off. The pad gives it
 * its face (an element the template names) as the trigger and its own `off`, and once drawn presses
 * the face when it is told to (`press`).
 */
export const PAD = packageOf(
  'wd-pad',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, inject } from '@tiny/core';",
    declaration(
      'class TinyWave',
      'Directive',
      [
        'selector: "[wd-wave]"',
        'inputs: { trigger: ["wdWaveTrigger", "trigger"], disabled: ["wdWaveDisabled", "disabled"] }',
      ],
      [
        '_elementRef = inject(ElementRef);',
        'trigger;',
        'disabled = false;',
        '_watched;',
        '_press = () => {',
        "  if (!this.disabled) this._elementRef.nativeElement.classList.add('wd-wave-on');",
        '};',
        'ngOnInit() {',
        '  this._watch();',
        '}',
        'ngOnChanges() {',
        '  this._watch();',
        '}',
        '_watch() {',
        '  const target = this.trigger ?? this._elementRef.nativeElement;',
        '  if (target === this._watched) return;',
        "  this._watched?.removeEventListener('pointerdown', this._press);",
        '  this._watched = target;',
        "  target.addEventListener('pointerdown', this._press);",
        '}',
        'ngOnDestroy() {',
        "  this._watched?.removeEventListener('pointerdown', this._press);",
        '}',
      ],
    ),
    declaration(
      'class TinyPad',
      'Component',
      [
        ...drawn(
          'wd-pad',
          '<button class="wd-pad-face" type="button" #face></button><div class="wd-pad-wave" aria-hidden="true" wd-wave [wdWaveTrigger]="face" [wdWaveDisabled]="off"></div>',
        ),
        'inputs: { off: "off", press: "press" }',
      ],
      [
        '_elementRef = inject(ElementRef);',
        'off = false;',
        'press = false;',
        'ngAfterViewInit() {',
        '  if (!this.press) return;',
        '  setTimeout(() => {',
        "    const face = this._elementRef.nativeElement.querySelector('.wd-pad-face');",
        "    face.dispatchEvent(new Event('pointerdown'));",
        '  }, 20);',
        '}',
      ],
    ),
  ],
  ['TinyWave', 'TinyPad'],
);

/**
 * A grid, its cells and a tally, whose views read no member. Once its content is checked, the
 * grid lays out the cells a content query finds: a style on each cell's element, and its own
 * height. Each cell takes as optional a token the grid gives, so the grid may hold it. The tally's
 * start hook only reads a style of its element: it writes nothing on the page.
 */
export const GRID = packageOf(
  'wd-grid',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, InjectionToken, inject } from '@tiny/core';",
    "const TINY_GRID = new InjectionToken('TinyGrid');",
    declaration(
      'class TinyCell',
      'Component',
      drawn('wd-cell', '<div class="wd-cell-body"><ng-content></ng-content></div>'),
      ['_element = inject(ElementRef);', '_grid = inject(TINY_GRID, { optional: true });'],
    ),
    declaration(
      'class TinyGrid',
      'Component',
      [
        ...drawn('wd-grid', '<div class="wd-grid-body"><ng-content></ng-content></div>'),
        'providers: [{ provide: TINY_GRID, useExisting: TinyGrid }]',
        'queries: [{ propertyName: "_cells", predicate: TinyCell, descendants: true }]',
      ],
      [
        '_element = inject(ElementRef);',
        '_cells;',
        'ngAfterContentChecked() {',
        '  this._layout();',
        '}',
        '_layout() {',
        '  this._cells.forEach((cell, at) => {',
        "    cell._element.nativeElement.style.top = at * 10 + 'px';",
        '  });',
        "  this._element.nativeElement.style.height = this._cells.length * 10 + 'px';",
        '}',
      ],
    ),
    declaration(
      'class TinyTally',
      'Component',
      drawn('wd-tally', '<div class="wd-tally-body"><ng-content></ng-content></div>'),
      [
        '_element = inject(ElementRef);',
        '_width;',
        'ngOnInit() {',
        '  this._width = this._element.nativeElement.style.width;',
        '}',
      ],
    ),
  ],
  ['TinyCell', 'TinyGrid', 'TinyTally'],
);

/**
 * A sash, a peg and a spare, whose views read no member. Once drawn, the sash puts a span into its
 * host through the renderer; the peg's start reaches a method that puts an element beside its own
 * content. The spare's start hook only makes an element: it places none.
 */
export const SASH = packageOf(
  'wd-sash',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, Renderer2, inject } from '@tiny/core';",
    declaration(
      'class TinySash',
      'Component',
      drawn('wd-sash', '<div class="wd-sash-body"><ng-content></ng-content></div>'),
      [
        '_element = inject(ElementRef);',
        '_renderer = inject(Renderer2);',
        'ngAfterViewInit() {',
        "  const grip = this._renderer.createElement('span');",
        '  this._renderer.appendChild(this._element.nativeElement, grip);',
        '}',
      ],
    ),
    declaration(
      'class TinyPeg',
      'Component',
      drawn('wd-peg', '<div class="wd-peg-body"><ng-content></ng-content></div>'),
      [
        '_element = inject(ElementRef);',
        'ngOnInit() {',
        '  this._pin();',
        '}',
        '_pin() {',
        "  const head = document.createElement('b');",
        "  this._element.nativeElement.insertAdjacentElement('afterbegin', head);",
        '}',
      ],
    ),
    declaration(
      'class TinySpare',
      'Component',
      drawn('wd-spare', '<div class="wd-spare-body"><ng-content></ng-content></div>'),
      ['_made;', 'ngOnInit() {', "  this._made = document.createElement('span');", '}'],
    ),
  ],
  ['TinySash', 'TinyPeg', 'TinySpare'],
);

/**
 * A dial whose view draws a needle and a mark, and reads none of its members. Once drawn, the dial
 * turns the needle a list view query finds by a token the needle gives as itself, by the needle's
 * own angle. Neither the needle's view nor the mark's reads a member, and no query asks for the mark.
 */
export const DIAL = packageOf(
  'wd-dial',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, InjectionToken, inject } from '@tiny/core';",
    "const TINY_NEEDLE = new InjectionToken('TinyNeedle');",
    declaration(
      'class TinyNeedle',
      'Component',
      [
        ...drawn('wd-needle', '<i class="wd-needle-tip"></i>'),
        'providers: [{ provide: TINY_NEEDLE, useExisting: TinyNeedle }]',
      ],
      ['_element = inject(ElementRef);', 'angle = 30;'],
    ),
    declaration('class TinyMark', 'Component', drawn('wd-mark', '<b class="wd-mark-dot"></b>')),
    declaration(
      'class TinyDial',
      'Component',
      [
        ...drawn(
          'wd-dial',
          '<div class="wd-dial-face"><wd-needle></wd-needle><wd-mark></wd-mark></div>',
        ),
        'viewQueries: [{ propertyName: "_needles", predicate: TINY_NEEDLE, descendants: true }]',
      ],
      [
        '_needles;',
        'ngAfterViewInit() {',
        '  const needle = this._needles.last;',
        "  needle._element.nativeElement.style.transform = 'rotate(' + needle.angle + 'deg)';",
        '}',
      ],
    ),
  ],
  ['TinyNeedle', 'TinyMark', 'TinyDial'],
);

/** A method of a class whose local keeps the member open: the view reads it from the class. */
const at = ['_at() {', '  const at = 1;', '  return at;', '}'];

/**
 * A nav whose start throws without the panel its input takes (its declared type names the panel),
 * the panel, which holds its id, and a link whose class reads its nav and, through it, the id of
 * the nav's panel onto its own element.
 */
export const NAVS = packageWith(
  'wd-navs',
  'wd-navs',
  [
    "import * as i0 from '@tiny/core';",
    "import { inject } from '@tiny/core';",
    declaration(
      'class TinyNavPanel',
      'Component',
      drawn('wd-nav-panel', '<i class="wd-nav-panel-mark" [attr.data-at]="_at()"></i>'),
      ["id = 'wd-nav-panel-7';", ...at],
    ),
    declaration(
      'class TinyNav',
      'Component',
      [
        ...drawn(
          'wd-nav',
          '<div class="wd-nav-links" [attr.data-at]="_at()"><ng-content></ng-content></div>',
        ),
        'inputs: { panel: "panel" }',
      ],
      [
        'panel;',
        'ngAfterViewInit() {',
        '  if (!this.panel && (typeof ngDevMode === "undefined" || ngDevMode)) {',
        '    throw Error("wd-nav: give it a panel.");',
        '  }',
        '}',
        ...at,
      ],
    ),
    declaration(
      'class TinyNavLink',
      'Component',
      [
        ...drawn('wd-nav-link', '<span class="wd-nav-link-text"><ng-content></ng-content></span>'),
        'host: { properties: { "attr.aria-controls": "_controls()" } }',
      ],
      [
        '_nav = inject(TinyNav);',
        '_controls() {',
        '  const panel = this._nav.panel;',
        '  return panel ? panel.id : null;',
        '}',
      ],
    ),
  ],
  ['TinyNav', 'TinyNavLink', 'TinyNavPanel'],
  typesOf(
    [
      ...declared('TinyNavPanel', [], 'cmp', 'wd-nav-panel'),
      ...declared('TinyNav', ['panel: TinyNavPanel | undefined;'], 'cmp', 'wd-nav'),
    ],
    ['TinyNav', 'TinyNavPanel'],
  ),
);

/**
 * Tabs and each tab they are given, whose template is only its content: the tabs' view draws no tab,
 * only a label for each tab they keep, marked while that tab is picked. Each time the list their
 * content query finds changes, heard through `changes` (after the module's own `lines`), the tabs
 * keep what it holds; once their content is checked, they mark the tab they pick (the second) on
 * that tab's own instance.
 */
const tabsOf = (lines: string[], changes: string): PackageSource =>
  packageOf(
    'wd-tabs',
    [
      "import * as i0 from '@tiny/core';",
      "import { QueryList } from '@tiny/core';",
      ...lines,
      declaration(
        'class TinyTab',
        'Component',
        [
          ...drawn('wd-tab', '<ng-template><ng-content></ng-content></ng-template>'),
          'inputs: { label: "label" }',
        ],
        ["label = '';", 'picked = false;'],
      ),
      declaration(
        'class TinyTabs',
        'Component',
        [
          ...drawn(
            'wd-tabs',
            '<div class="wd-tabs-labels" [attr.data-at]="_at()">@for (tab of _tabs; track tab) {<span class="wd-tabs-label" [class.wd-tabs-label-picked]="tab.picked">{{ tab.label }}</span>}</div>',
          ),
          'queries: [{ propertyName: "_allTabs", predicate: TinyTab, descendants: true }]',
        ],
        [
          '_allTabs;',
          '_tabs = new QueryList();',
          '_pick = 1;',
          'ngAfterContentInit() {',
          `  ${changes}.subscribe((tabs) => {`,
          '    this._tabs.reset(tabs.toArray());',
          '    this._tabs.notifyOnChanges();',
          '  });',
          '}',
          'ngAfterContentChecked() {',
          '  this._tabs.forEach((tab, at) => {',
          '    tab.picked = at === this._pick;',
          '  });',
          '}',
          ...at,
        ],
      ),
    ],
    ['TinyTab', 'TinyTabs'],
  );

/**
 * Steps and each step they are given, which stands nowhere on the page though its own view names a
 * mark its view query asks for. The steps keep the steps their content query finds (one the class
 * they extend declares too), number each by its place among them, draw a head for each with that
 * number, count their own drawings, and once drawn press the second head: its step tells the steps
 * it is picked, and the steps mark the head at that step's place among the steps they keep.
 */
export const STEPS = packageOf(
  'wd-steps',
  [
    "import * as i0 from '@tiny/core';",
    "import { ChangeDetectorRef, ElementRef, QueryList, inject } from '@tiny/core';",
    declaration(
      'class TinyStep',
      'Component',
      [
        ...drawn('wd-step', '<i class="wd-step-mark" #mark></i>'),
        'inputs: { label: "label" }',
        'viewQueries: [{ propertyName: "_mark", first: true, predicate: ["mark"], descendants: true }]',
      ],
      [
        "label = '';",
        'at = 0;',
        '_mark;',
        '_steps = inject(TinySteps);',
        'select() {',
        '  this._steps._pick(this);',
        '}',
      ],
    ),
    declaration(
      'class StepsBase',
      'Directive',
      ['queries: [{ propertyName: "_allSteps", predicate: TinyStep, descendants: true }]'],
      ['_allSteps;'],
    ),
    declaration(
      'class TinySteps extends StepsBase',
      'Component',
      [
        ...drawn(
          'wd-steps',
          '<div class="wd-steps-heads" [attr.data-drawn]="_drawn()">@for (step of steps; track step) {<button class="wd-steps-head" type="button" [class.wd-steps-head-on]="_on($index)" [attr.data-at]="step.at" (click)="step.select()">{{ step.label }}</button>}</div>',
        ),
        'queries: [{ propertyName: "_allSteps", predicate: TinyStep, descendants: true }]',
      ],
      [
        '_element = inject(ElementRef);',
        '_changes = inject(ChangeDetectorRef);',
        '_allSteps;',
        'steps = new QueryList();',
        '_picked = 0;',
        '_times = 0;',
        'ngAfterContentInit() {',
        '  this._allSteps.changes.subscribe((steps) => {',
        '    this.steps.reset(steps.toArray());',
        '    this.steps.forEach((step, at) => {',
        '      step.at = at + 1;',
        '    });',
        '  });',
        '}',
        'ngAfterViewInit() {',
        "  setTimeout(() => this._element.nativeElement.querySelectorAll('button')[1].click(), 20);",
        '}',
        '_pick(step) {',
        '  this._picked = this.steps.toArray().indexOf(step);',
        '  this._changes.markForCheck();',
        '}',
        '_on(at) {',
        '  const picked = this._picked;',
        '  return picked === at;',
        '}',
        '_drawn() {',
        '  this._times += 1;',
        '  const times = this._times;',
        '  return times;',
        '}',
      ],
    ),
  ],
  ['TinyStep', 'TinySteps'],
);

/** The tabs hearing the list's own changes. */
export const TABS = tabsOf([], 'this._allTabs.changes');

/**
 * The tabs hearing those changes piped through an operator of their module's own, made as a library
 * of streams makes one: it lifts the stream it is given, and is handed each subscriber (`this`) with
 * that stream, to which it first sends a value, then what the stream sends, adding what it subscribed
 * to the subscriber.
 */
export const PIPED_TABS = tabsOf(
  [
    'function startFrom(first) {',
    '  return (source) => source.lift(function (lifted) {',
    '    this.next(first);',
    '    this.add(lifted.subscribe((value) => this.next(value)));',
    '  });',
    '}',
  ],
  'this._allTabs.changes.pipe(startFrom(this._allTabs))',
);

/**
 * Leaves that draw each leaf's template they find by a getter of the leaf's class, on an element a
 * directive that takes the leaf stands on. A leaf's view is two templates: one of its head, and one
 * of its content, which its view query keeps.
 */
export const LEAVES = packageWith(
  'wd-leaves',
  'wd-leaves',
  [
    "import * as i0 from '@tiny/core';",
    "import { contentChildren } from '@tiny/core';",
    declaration(
      'class TinyLeaf',
      'Component',
      [
        ...drawn(
          'wd-leaf',
          '<ng-template #head><ng-content select="[wdLeafHead]"></ng-content></ng-template><ng-template #body><ng-content></ng-content></ng-template>',
        ),
        'viewQueries: [{ propertyName: "bodyTemplate", first: true, predicate: ["body"], descendants: true, static: true }]',
      ],
      ['bodyTemplate;', 'get shown() {', '  return this.bodyTemplate;', '}'],
    ),
    declaration(
      'class TinyLeafMark',
      'Directive',
      ['selector: "[wdLeafMark]"', 'inputs: { leaf: "wdLeafMark" }'],
      ['leaf;'],
    ),
    declaration(
      'class TinyLeaves',
      'Component',
      [
        ...drawn(
          'wd-leaves',
          '@for (leaf of leaves(); track $index) {<div class="wd-leaves__leaf" [wdLeafMark]="leaf"><ng-container *ngTemplateOutlet="leaf.shown"></ng-container></div>}',
        ),
        'queries: [{ propertyName: "leaves", predicate: TinyLeaf, descendants: true, isSignal: true }]',
      ],
      ['leaves = contentChildren(TinyLeaf);'],
    ),
  ],
  ['TinyLeaf', 'TinyLeafMark', 'TinyLeaves'],
  typesOf(
    [
      ...declared('TinyLeaf', [], 'cmp', 'wd-leaf'),
      ...declared('TinyLeafMark', ['leaf: TinyLeaf;'], 'dir', '[wdLeafMark]'),
    ],
    ['TinyLeaf', 'TinyLeafMark'],
  ),
);
