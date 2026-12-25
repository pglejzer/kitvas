// A package whose components show a template somewhere else in the page once pressed, and the base
// package that puts it there. The base's directive takes the template it stands on and its place,
// and while its input is true hands both to an outlet, which makes the view and puts its nodes in a
// pane beside the copy; a second directive stands on the same template and asks for the first. A
// declaration with only styles, in the same module, holds the pane's look. Of the package, one
// component shows a list of items, the other's whole template is such a template. The packages and
// their classes are invented.

import { angularPackage } from '../../../src/compile/domain/front/angular/front.ts';
import type { Ir } from '../../../src/compile/domain/ir.ts';
import { declaration, drawn, packageOf } from '../helpers/inline-package.ts';
import { parser } from '../helpers/tiny-ir.ts';

/** The base: what shows a template in a pane. */
export const FLOATS = packageOf(
  'wd-floats',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, TemplateRef, ViewContainerRef, inject } from '@tiny/core';",
    [
      'class TinyOutlet {',
      '  constructor(pane) {',
      '    this._pane = pane;',
      '  }',
      '  attach(portal) {',
      '    const view = portal.place.createEmbeddedView(portal.template);',
      '    view.rootNodes.forEach((node) => this._pane.appendChild(node));',
      '    view.detectChanges();',
      '    this._end = () => {',
      '      const at = portal.place.indexOf(view);',
      '      if (at !== -1) portal.place.remove(at);',
      '      this._pane.remove();',
      '    };',
      '  }',
      '  detach() {',
      '    this._end();',
      '  }',
      '}',
    ].join('\n'),
    declaration('class TinyFloatStyles', 'Component', [
      ...drawn('ng-component', '', '.wd-pane { position: fixed; }'),
      'host: { attributes: { "data-wd-floats": "" } }',
    ]),
    declaration(
      'class TinyOrigin',
      'Directive',
      ['selector: "[wdOrigin]"', 'exportAs: ["wdOrigin"]'],
      ['element = inject(ElementRef);'],
    ),
    declaration(
      'class TinyFloat',
      'Directive',
      [
        'selector: "[wdFloat]"',
        'inputs: { origin: ["wdFloatOrigin", "origin"], open: ["wdFloatOpen", "open"] }',
        'exportAs: ["wdFloat"]',
        'usesOnChanges: true',
      ],
      [
        '_template = inject(TemplateRef);',
        '_place = inject(ViewContainerRef);',
        '_outlet = null;',
        "paneClass = 'wd-pane';",
        'origin = null;',
        'open = false;',
        'ngOnChanges(changes) {',
        '  if (changes.open) this._shown(this.open);',
        '}',
        'ngOnDestroy() {',
        '  this._shown(false);',
        '}',
        '_shown(open) {',
        '  if (this._outlet) this._outlet.detach();',
        '  this._outlet = null;',
        '  if (!open) return;',
        "  const pane = document.createElement('div');",
        '  pane.className = this.paneClass;',
        '  this.origin.element.nativeElement.parentElement.parentElement.append(pane);',
        '  this._outlet = new TinyOutlet(pane);',
        '  this._outlet.attach({ template: this._template, place: this._place });',
        '}',
      ],
    ),
    declaration(
      'class TinyPlaced',
      'Directive',
      ['selector: "[wdPlaced]"'],
      [
        '_float = inject(TinyFloat);',
        'ngOnInit() {',
        "  this._float.paneClass = 'wd-pane wd-pane--placed';",
        '}',
      ],
    ),
  ],
  ['TinyFloatStyles', 'TinyOrigin', 'TinyFloat', 'TinyPlaced'],
);

const PICKS = packageOf(
  'wd-picks',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, EventEmitter, inject } from '@tiny/core';",
    "import { TinyFloat, TinyOrigin } from 'wd-floats';",
    // Its list names the button it stands by, which a view query reads as an element.
    declaration(
      'class TinyPick',
      'Component',
      [
        ...drawn(
          'wd-pick',
          [
            '<button wdOrigin #origin="wdOrigin" class="wd-pick__button" (click)="toggle()">Pick</button>',
            '<ng-template wdFloat wdPlaced [wdFloatOrigin]="origin" [wdFloatOpen]="_open">',
            '<ul class="wd-pick__list" [attr.data-by]="_by()"><li class="wd-pick__chosen">{{ _chosen }}</li>',
            '@for (one of items; track one) {<li class="wd-pick__item" (click)="choose(one)">{{ one }}</li>}</ul>',
            '</ng-template>',
          ].join(''),
        ),
        'inputs: { items: "items" }',
        'outputs: { picked: "picked" }',
        'viewQueries: [{ propertyName: "_button", first: true, predicate: TinyOrigin, descendants: true, read: ElementRef }]',
      ],
      [
        'items = [];',
        'picked = new EventEmitter();',
        '_button;',
        '_open = false;',
        "_chosen = 'None';",
        '_by() {',
        '  return this._button.nativeElement.className;',
        '}',
        'toggle() {',
        '  this._open = !this._open;',
        '}',
        'choose(one) {',
        '  this._chosen = one;',
        '  this.picked.emit(one);',
        '}',
      ],
    ),
    // A press shows or hides it; its class asks for the directive by the name the template gives it.
    declaration(
      'class TinyBubble',
      'Component',
      [
        ...drawn(
          'wd-bubble',
          '<ng-template wdFloat #float="wdFloat" [wdFloatOrigin]="_from" [wdFloatOpen]="_open"><b class="wd-bubble__text">{{ title }}</b></ng-template>',
        ),
        'inputs: { title: "title" }',
        'host: { listeners: { click: "toggle()" } }',
        'viewQueries: [{ propertyName: "_float", first: true, predicate: ["float"], descendants: true }]',
      ],
      [
        "title = '';",
        '_float;',
        '_from = { element: inject(ElementRef) };',
        '_open = false;',
        'toggle() {',
        "  this._float.paneClass = 'wd-pane wd-pane--bubble';",
        '  this._open = !this._open;',
        '}',
      ],
    ),
  ],
  ['TinyPick', 'TinyBubble'],
);

/** The IR the front end reads from the package, with its base. */
export const PICKS_IR: Ir = angularPackage.ir({ source: PICKS, bases: [FLOATS] }, parser);
