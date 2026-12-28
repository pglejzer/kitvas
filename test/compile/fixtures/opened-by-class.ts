// A package whose classes open what they are given from code, and the base package that puts it in
// the page: its pane takes a template and the place a class makes views in, makes the view there and
// puts its nodes in itself, beside the element it is opened by; or it makes a component there, or
// takes one made elsewhere (`made-by-class.ts`). Of the package, a menu's whole
// template is a template its class keeps, a trigger on an element takes the menu and opens it, an
// item in the menu tells it what is chosen, and a bar has a menu and its trigger in its own view.
// The packages and their classes are invented.

import { angularPackage } from '../../../src/compile/domain/front/angular/front.ts';
import type { Ir } from '../../../src/compile/domain/ir.ts';
import {
  declaration,
  declared,
  drawn,
  packageOf,
  packageWith,
  typesOf,
} from '../helpers/inline-package.ts';
import { parser } from '../helpers/tiny-ir.ts';

/** The base's pane, and a mark that makes the base a package of declarations. */
export const PANES = packageOf(
  'wd-panes',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, inject } from '@tiny/core';",
    [
      'class TinyPane {',
      '  constructor(near) {',
      "    this._pane = document.createElement('div');",
      "    this._pane.className = 'wd-pane';",
      '    near.parentElement.append(this._pane);',
      '  }',
      '  attachTemplate(place, template) {',
      '    const view = place.createEmbeddedView(template);',
      '    view.rootNodes.forEach((node) => this._pane.appendChild(node));',
      '    view.detectChanges();',
      '    this._end = () => {',
      '      const at = place.indexOf(view);',
      '      if (at !== -1) place.remove(at);',
      '    };',
      '  }',
      '  attachComponent(place, type) {',
      '    const ref = place.createComponent(type);',
      '    this.take(ref);',
      '    return ref;',
      '  }',
      '  take(ref) {',
      '    this._pane.appendChild(ref.location.nativeElement);',
      '    this._end = () => ref.destroy();',
      '  }',
      '  dispose() {',
      '    this._end();',
      '    this._pane.remove();',
      '  }',
      '}',
    ].join('\n'),
    declaration(
      'class TinyPaneMark',
      'Directive',
      ['selector: "[wdPaneMark]"'],
      ['element = inject(ElementRef);'],
    ),
  ],
  ['TinyPane', 'TinyPaneMark'],
);

const EXPORTED = ['TinyMenuItem', 'TinyMenu', 'TinyMenuTrigger', 'TinyBar'];

const MENUS = packageWith(
  'wd-menus',
  'wd-menus',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, EventEmitter, TemplateRef, ViewContainerRef, inject } from '@tiny/core';",
    "import { TinyPane } from 'wd-panes';",
    declaration(
      'class TinyMenuItem',
      'Component',
      [
        ...drawn('wd-menu-item', '<ng-content></ng-content>'),
        'inputs: { label: "label" }',
        'host: { listeners: { click: "press()" } }',
      ],
      [
        "label = '';",
        '_menu = inject(TinyMenu);',
        'press() {',
        '  this._menu.closed.emit(this.label);',
        '}',
      ],
    ),
    declaration(
      'class TinyMenu',
      'Component',
      [
        ...drawn(
          'wd-menu',
          '<ng-template><ul class="wd-menu__panel" [attr.data-count]="count()"><ng-content></ng-content></ul></ng-template>',
        ),
        'viewQueries: [{ propertyName: "template", first: true, predicate: TemplateRef, descendants: true }]',
        'queries: [{ propertyName: "items", predicate: TinyMenuItem }]',
      ],
      [
        'template;',
        'items;',
        'closed = new EventEmitter();',
        'count() {',
        '  return this.items.length;',
        '}',
      ],
    ),
    declaration(
      'class TinyMenuTrigger',
      'Directive',
      [
        'selector: "[wdMenuFor]"',
        'inputs: { menu: "menu" }',
        'outputs: { picked: "picked" }',
        'host: { listeners: { click: "toggle()" }, properties: { "attr.data-open": "isOpen" } }',
      ],
      [
        'menu;',
        'picked = new EventEmitter();',
        '_host = inject(ElementRef);',
        '_place = inject(ViewContainerRef);',
        '_pane = null;',
        'get isOpen() {',
        '  return this._pane !== null;',
        '}',
        'toggle() {',
        '  if (this._pane !== null) {',
        '    this._closed.unsubscribe();',
        '    this._pane.dispose();',
        '    this._pane = null;',
        '    return;',
        '  }',
        '  this._pane = new TinyPane(this._host.nativeElement);',
        '  this._closed = this.menu.closed.subscribe((label) => {',
        '    this.picked.emit(label);',
        '    this.toggle();',
        '  });',
        '  this._pane.attachTemplate(this._place, this.menu.template);',
        '}',
      ],
    ),
    declaration(
      'class TinyBar',
      'Component',
      [
        ...drawn(
          'wd-bar',
          '<b class="wd-bar__title">{{ title() }}</b><wd-menu #menu><wd-menu-item label="Three">Three</wd-menu-item></wd-menu><button class="wd-bar__button" wdMenuFor [menu]="menu" (picked)="hear($event)">More</button>',
        ),
      ],
      [
        "_title = 'Bar';",
        'title() {',
        '  return this._title;',
        '}',
        'hear(label) {',
        '  this._title = label;',
        '}',
      ],
    ),
  ],
  EXPORTED,
  typesOf(
    [
      ...declared('TinyMenuItem', ['label: string;'], 'cmp', 'wd-menu-item'),
      ...declared('TinyMenu', ['count(): number;'], 'cmp', 'wd-menu'),
      ...declared('TinyMenuTrigger', ['menu: TinyMenu;'], 'dir', '[wdMenuFor]'),
      ...declared('TinyBar', ['title(): string;'], 'cmp', 'wd-bar'),
    ],
    EXPORTED,
  ),
);

/** The IR the front end reads from the package, with its base. */
export const MENUS_IR: Ir = angularPackage.ir({ source: MENUS, bases: [PANES] }, parser);
