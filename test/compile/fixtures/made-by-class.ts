// A package whose classes make its own components from code, on the base whose pane holds them
// (`opened-by-class.ts`): a directive on an element makes a tip in the element's place while the
// pointer is over it, a notice takes such an element away once it is pressed, and a dialog's class asks a service of the root to make a box in no place,
// with an injector that gives the box its data; the service writes in the box as soon as it is made.
// The packages and their classes are invented.

import { angularPackage } from '../../../src/compile/domain/front/angular/front.ts';
import type { Ir } from '../../../src/compile/domain/ir.ts';
import { declaration, declared, drawn, packageWith, typesOf } from '../helpers/inline-package.ts';
import { parser } from '../helpers/tiny-ir.ts';
import { PANES } from './opened-by-class.ts';

const EXPORTED = ['TinyTip', 'TinyTipFor', 'TinyNotice', 'TinyBox', 'TinyDialog'];

const MADE = packageWith(
  'wd-made',
  'wd-made',
  [
    "import * as i0 from '@tiny/core';",
    "import { ApplicationRef, ElementRef, InjectionToken, Injector, ViewContainerRef, createComponent, inject } from '@tiny/core';",
    "import { TinyPane } from 'wd-panes';",
    "const WD_DATA = new InjectionToken('wd data');",
    declaration(
      'class TinyTip',
      'Component',
      [
        ...drawn('wd-tip', '<span class="wd-tip__text">{{ text() }}</span>'),
        'inputs: { message: "message" }',
      ],
      [
        "message = '';",
        "side = 'above';",
        'text() {',
        "  return this.side + ' ' + this.message;",
        '}',
      ],
    ),
    declaration(
      'class TinyTipFor',
      'Directive',
      ['selector: "[wdTipFor]"', 'inputs: { tip: "tip" }'],
      [
        "tip = '';",
        '_host = inject(ElementRef);',
        '_place = inject(ViewContainerRef);',
        '_pane = null;',
        'ngAfterViewInit() {',
        '  const host = this._host.nativeElement;',
        "  host.addEventListener('mouseenter', () => this.show());",
        "  host.addEventListener('mouseleave', () => this._pane.dispose());",
        '}',
        'show() {',
        '  this._pane = new TinyPane(this._host.nativeElement);',
        '  const made = this._pane.attachComponent(this._place, TinyTip);',
        "  made.instance.side = 'below';",
        "  made.setInput('message', this.tip);",
        '}',
      ],
    ),
    declaration(
      'class TinyNotice',
      'Component',
      drawn(
        'wd-notice',
        '@if (!read()) {<button wdTipFor tip="Read" (click)="mark()">Read</button>}<i>Late</i>',
      ),
      [
        '_read = false;',
        'read() {',
        '  return this._read;',
        '}',
        'mark() {',
        '  this._read = true;',
        '}',
      ],
    ),
    declaration(
      'class TinyBox',
      'Component',
      [
        ...drawn(
          'wd-box',
          '<b class="wd-box__title">{{ title() }}</b><div #body class="wd-box__body"></div>',
        ),
        'viewQueries: [{ propertyName: "body", first: true, predicate: ["body"], descendants: true, static: true }]',
      ],
      ['body;', '_data = inject(WD_DATA);', 'title() {', '  return this._data.title;', '}'],
    ),
    [
      'class TinyDialogs {',
      '  _app = inject(ApplicationRef);',
      '  _injector = inject(Injector);',
      '  open(near, data) {',
      '    const providers = [{ provide: WD_DATA, useValue: data }];',
      '    const elementInjector = Injector.create({ providers, parent: this._injector });',
      '    const made = createComponent(TinyBox, { elementInjector, environmentInjector: this._injector });',
      '    this._app.attachView(made.hostView);',
      '    const pane = new TinyPane(near);',
      '    pane.take(made);',
      '    made.instance.body.nativeElement.textContent = data.text;',
      '    return pane;',
      '  }',
      '  static ɵprov = i0.ɵɵngDeclareInjectable({ minVersion: "12.0.0", version: "22.0.0", ngImport: i0, type: TinyDialogs, providedIn: "root" });',
      '}',
    ].join('\n'),
    declaration(
      'class TinyDialog',
      'Component',
      [
        ...drawn('wd-dialog', '<ng-content></ng-content>'),
        'inputs: { shown: "shown", title: "title" }',
        'usesOnChanges: true',
      ],
      [
        'shown = false;',
        "title = '';",
        '_host = inject(ElementRef);',
        '_dialogs = inject(TinyDialogs);',
        '_pane = null;',
        'ngOnChanges(changes) {',
        '  if (!changes.shown) return;',
        '  this._pane?.dispose();',
        '  this._pane = this.shown',
        "    ? this._dialogs.open(this._host.nativeElement, { title: this.title, text: 'Sure?' })",
        '    : null;',
        '}',
      ],
    ),
  ],
  EXPORTED,
  typesOf(
    [
      ...declared('TinyTip', ['message: string;', 'text(): string;'], 'cmp', 'wd-tip'),
      ...declared('TinyTipFor', ['tip: string;'], 'dir', '[wdTipFor]'),
      ...declared('TinyNotice', ['read(): boolean;'], 'cmp', 'wd-notice'),
      ...declared('TinyBox', ['title(): string;'], 'cmp', 'wd-box'),
      ...declared('TinyDialog', ['shown: boolean;', 'title: string;'], 'cmp', 'wd-dialog'),
    ],
    EXPORTED,
  ),
);

/** The IR the front end reads from the package, with its base. */
export const MADE_IR: Ir = angularPackage.ir({ source: MADE, bases: [PANES] }, parser);
