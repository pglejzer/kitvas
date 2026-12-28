// Two packages whose directives draw views where the template they stand on stands, each its own
// way. The first draws a template it is given with a context, or its own template with the text it
// is given; it writes on the context of the view it holds when only that changes. The second draws
// its own template while its input is true, or another it is given by a second input. The packages
// and their classes are invented.

import type { Ir } from '../../../src/compile/domain/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../helpers/inline-package.ts';

const SAYS = packageOf(
  'wd-says',
  [
    "import * as i0 from '@tiny/core';",
    "import { ChangeDetectorRef, TemplateRef, ViewContainerRef, inject } from '@tiny/core';",
    declaration(
      'class TinySays',
      'Directive',
      [
        'selector: "[wdSays]"',
        'inputs: { wdSays: "wdSays", wdSaysContext: "wdSaysContext" }',
        'usesOnChanges: true',
      ],
      [
        '_place = inject(ViewContainerRef);',
        '_own = inject(TemplateRef);',
        '_said = { $implicit: null };',
        '_view = null;',
        'wdSays = null;',
        'wdSaysContext = null;',
        'ngOnChanges(changes) {',
        '  const says = changes.wdSays;',
        '  const given = this.wdSays instanceof TemplateRef;',
        '  this._said.$implicit = this.wdSays;',
        '  if (says && (says.firstChange || given || says.previousValue instanceof TemplateRef)) {',
        '    this._place.clear();',
        '    this._view = given',
        '      ? this._place.createEmbeddedView(this.wdSays, this.wdSaysContext)',
        '      : this._place.createEmbeddedView(this._own, this._said);',
        '  } else if (given) {',
        '    Object.assign(this._view.context, this.wdSaysContext);',
        '  }',
        '}',
      ],
    ),
    declaration(
      'class TinyTag',
      'Component',
      [
        ...drawn(
          'wd-tag',
          '<span class="wd-tag__in"><ng-container *wdSays="label; let said"><b class="wd-tag__said">{{ said }}</b></ng-container></span>',
        ),
        'inputs: { label: "label" }',
      ],
      ['label = null;'],
    ),
    declaration(
      'class TinyCell',
      'Component',
      [
        ...drawn(
          'wd-cell',
          '<div class="wd-cell__in"><ng-template [wdSays]="render" [wdSaysContext]="{ $implicit: value }"><i class="wd-cell__own">{{ value }}</i></ng-template></div>',
        ),
        'inputs: { render: "render", value: "value" }',
      ],
      ['render = null;', 'value = 0;'],
    ),
    // Its template calls the function it is given.
    declaration(
      'class TinyMeter',
      'Component',
      [
        ...drawn(
          'wd-meter',
          '<div class="wd-meter__in"><ng-container *wdSays="wording; let word">{{ word(value) }}</ng-container></div>',
        ),
        'inputs: { wording: "wording", value: "value" }',
      ],
      ['wording = null;', 'value = 0;'],
    ),
    // Its class takes the next of what it says a moment after each, `last` times.
    declaration(
      'class TinyTurns',
      'Component',
      [
        ...drawn(
          'wd-turns',
          '<div class="wd-turns__in"><ng-container *wdSays="_now(); context: { $implicit: _turn }; let said"><b class="wd-turns__said">{{ said }}</b></ng-container></div>',
        ),
        'inputs: { says: "says", last: "last" }',
      ],
      [
        '_checks = inject(ChangeDetectorRef);',
        'says = [];',
        'last = 0;',
        '_turn = 0;',
        '_now() {',
        '  const at = Math.min(this._turn, this.says.length - 1);',
        '  return this.says[at];',
        '}',
        'ngOnInit() {',
        '  this._later();',
        '}',
        '_later() {',
        '  if (this._turn >= this.last) return;',
        '  setTimeout(() => {',
        '    this._turn += 1;',
        '    this._checks.markForCheck();',
        '    this._later();',
        '  }, 20);',
        '}',
      ],
    ),
  ],
  ['TinySays', 'TinyTag', 'TinyCell', 'TinyMeter', 'TinyTurns'],
);

const WHEN = packageOf(
  'wd-when',
  [
    "import * as i0 from '@tiny/core';",
    "import { TemplateRef, ViewContainerRef, inject } from '@tiny/core';",
    declaration(
      'class TinyWhen',
      'Directive',
      ['selector: "[wdWhen]"', 'inputs: { wdWhen: "wdWhen", wdWhenElse: "wdWhenElse" }'],
      [
        '_place = inject(ViewContainerRef);',
        '_own = inject(TemplateRef);',
        '_on = false;',
        '_other = null;',
        'set wdWhen(on) {',
        '  this._on = on;',
        '  this._draw();',
        '}',
        'set wdWhenElse(other) {',
        '  this._other = other;',
        '  this._draw();',
        '}',
        '_draw() {',
        '  this._place.clear();',
        "  if (this._on) this._place.createEmbeddedView(this._own, { reason: 'now' });",
        '  else if (this._other) this._place.createEmbeddedView(this._other);',
        '}',
      ],
    ),
    declaration(
      'class TinyDoor',
      'Component',
      [
        ...drawn(
          'wd-door',
          '<p class="wd-door__in" *wdWhen="ready; else shut; let why = reason">Open {{ why }}</p><ng-template #shut><i class="wd-door__shut">Shut</i></ng-template>',
        ),
        'inputs: { ready: "ready" }',
      ],
      ['ready = false;'],
    ),
    // The other template takes a name of its own from the context the directive gives it.
    declaration(
      'class TinyGate',
      'Component',
      [
        ...drawn(
          'wd-gate',
          '<p class="wd-gate__in" *wdWhen="ready; else shut">Open</p><ng-template #shut let-why><i class="wd-gate__shut">{{ why }}</i></ng-template>',
        ),
        'inputs: { ready: "ready" }',
      ],
      ['ready = false;'],
    ),
  ],
  ['TinyWhen', 'TinyDoor', 'TinyGate'],
);

/** The IR the front end reads from each package. */
export const SAYS_IR: Ir = irOfPackage(SAYS);
export const WHEN_IR: Ir = irOfPackage(WHEN);
