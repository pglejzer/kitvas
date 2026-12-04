// A package whose components' copies carry their classes, written as a build writes a module: it
// imports the framework as one namespace its declarations hand themselves. A stepper reads a root
// service, a value a provider function gives, a state its start hook sets, an input, and a function
// of a package that is not installed beside it; it also leaves a field no code of its class sets. A badge reads a
// token nothing gives. A rail finds the knobs drawn inside it through its content queries: the
// first by a token each knob gives as itself, all of them by their class. A shell draws a body of
// its own unless it is given one, and counts the marks a query of the class it extends keeps. The
// packages, the classes and their names are invented.

import { declaration, drawn, packageOf } from './inline-package.ts';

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
 * the marks a list query of the class it extends keeps.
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
  ['TinyMark', 'TinyShell', 'TinyShellBody'],
);
