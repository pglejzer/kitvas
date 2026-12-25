// Parts the content queries of a class find, in a real page: a directive finds the parts inside its
// element, and a component with an empty template finds the part on a template it is given, reads
// that template, and has a service its package's module lists draw it. Needs Chrome, Edge or
// Chromium; skips when none starts. The packages, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Compiled } from '../../../../../src/compile/domain/back/describe.ts';
import { angularPackage } from '../../../../../src/compile/domain/front/angular/front.ts';
import type { Ir } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { PANES } from '../../../fixtures/opened-by-class.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';
import { parser } from '../../../helpers/tiny-ir.ts';

const HEAD = "import * as i0 from '@tiny/core';";

/** The kit of `ir` with the person's page `Page`, which draws `code` with the components `names`. */
function withPage(ir: Ir, names: string[], code: string): Compiled {
  const compiled = describeIr(ir, noValues);
  const text = [
    ...names.map((name) => `import { ${name} } from './${name}';`),
    `export const Page = () => ${code};`,
    '',
  ].join('\n');
  return { ...compiled, files: [...compiled.files, { path: 'components/Page.tsx', text }] };
}

const CHOICES = packageOf(
  'wd-choices',
  [
    HEAD,
    "import { ElementRef, inject } from '@tiny/core';",
    declaration(
      'class TinyChoices',
      'Directive',
      [
        'selector: "ul[wdChoices]"',
        'queries: [{ propertyName: "all", predicate: TinyChoice, descendants: true }]',
        'host: { properties: { "attr.data-count": "count()" } }',
      ],
      [
        'all;',
        'count() {',
        '  return this.all.length;',
        '}',
        'pick(one) {',
        '  this.all.forEach((each) => each.mark(each === one));',
        '}',
      ],
    ),
    declaration(
      'class TinyChoice',
      'Directive',
      ['selector: "li[wdChoice]"', 'host: { listeners: { click: "press()" } }'],
      [
        '_choices = inject(TinyChoices);',
        '_element = inject(ElementRef);',
        'press() {',
        '  this._choices.pick(this);',
        '}',
        'mark(on) {',
        "  this._element.nativeElement.classList.toggle('wd-choice-on', on);",
        '}',
      ],
    ),
  ],
  ['TinyChoices', 'TinyChoice'],
);

test('a directive finds the parts inside its element, and marks the one a person picks', async (t) => {
  const kit = withPage(
    irOfPackage(CHOICES),
    ['TinyChoices', 'TinyChoice'],
    '<TinyChoices><TinyChoice>One</TinyChoice><TinyChoice>Two</TinyChoice></TinyChoices>',
  );
  const picked = await pressed(t, kit, 'Page', '<Page />', ['li:last-child']);
  if (picked === undefined) return;
  // Failed while what stands inside a directive's element was not its content: its list held none.
  assert.match(picked, /<ul[^>]* data-count="2"/, picked);
  assert.match(picked, /<li[^>]*class="[^"]*\bwd-choice-on\b[^>]*>Two</, picked);
  assert.doesNotMatch(picked, /<li[^>]*class="[^"]*\bwd-choice-on\b[^>]*>One</, picked);
});

const SHEETS = packageOf(
  'wd-sheets',
  [
    HEAD,
    "import { ElementRef, TemplateRef, ViewContainerRef, inject } from '@tiny/core';",
    "import { TinyPane } from 'wd-panes';",
    declaration(
      'class TinySheetBody',
      'Directive',
      ['selector: "[wdSheetBody]"'],
      ['template = inject(TemplateRef);'],
    ),
    // It says nothing of the root: the module below gives it.
    [
      'class TinySheets {',
      '  open(near, place, body) {',
      '    const pane = new TinyPane(near);',
      '    if (body instanceof TemplateRef) pane.attachTemplate(place, body);',
      '    return pane;',
      '  }',
      '  static ɵprov = i0.ɵɵngDeclareInjectable({ minVersion: "12.0.0", version: "22.0.0", ngImport: i0, type: TinySheets });',
      '}',
    ].join('\n'),
    declaration(
      'class TinySheet',
      'Component',
      [
        ...drawn('wd-sheet', ''),
        'queries: [{ propertyName: "body", first: true, predicate: TinySheetBody, descendants: true, read: TemplateRef, static: true }]',
        'host: { listeners: { click: "open()" }, properties: { "attr.data-open": "isOpen" } }',
      ],
      [
        'body;',
        '_host = inject(ElementRef);',
        '_place = inject(ViewContainerRef);',
        '_sheets = inject(TinySheets);',
        '_pane = null;',
        'get isOpen() {',
        '  return this._pane !== null;',
        '}',
        'open() {',
        '  this._pane = this._sheets.open(this._host.nativeElement, this._place, this.body);',
        '}',
      ],
    ),
    [
      'class TinySheetsModule {',
      '  static ɵinj = i0.ɵɵngDeclareInjector({ minVersion: "12.0.0", version: "22.0.0", ngImport: i0, type: TinySheetsModule, providers: [TinySheets] });',
      '}',
    ].join('\n'),
  ],
  ['TinySheetBody', 'TinySheet', 'TinySheets', 'TinySheetsModule'],
);

test('a component with an empty template opens the template of the part it is given, through a service the module of the package lists', async (t) => {
  const kit = withPage(
    angularPackage.ir({ source: SHEETS, bases: [PANES] }, parser),
    ['TinySheet', 'TinySheetBody'],
    '<TinySheet><TinySheetBody>Send the link.</TinySheetBody></TinySheet>',
  );
  const rest = await pressed(t, kit, 'Page', '<Page />', []);
  if (rest === undefined) return;
  assert.doesNotMatch(rest, /wd-pane|Send the link/, rest);
  const open = (await pressed(t, kit, 'Page', '<Page />', ['wd-sheet'])) ?? '';
  // Failed three times over: nothing gave the service, so the class did not start; the copy dropped
  // what it was given; and the query held the part itself, which is no template to the service.
  assert.match(open, /<div class="wd-pane">.*Send the link\./s, open);
});

const FOLDS = packageOf(
  'wd-folds',
  [
    HEAD,
    declaration(
      'class TinyFoldBody',
      'Directive',
      ['selector: "[wdFoldBody]"'],
      ["title = 'Body';"],
    ),
    declaration(
      'class TinyFold',
      'Component',
      [
        ...drawn('wd-fold', '<div [attr.data-found]="_found"><ng-content></ng-content></div>'),
        'queries: [{ propertyName: "body", first: true, predicate: TinyFoldBody, descendants: true }, { propertyName: "all", predicate: TinyFoldBody, descendants: true }]',
      ],
      [
        'body;',
        'all;',
        "_found = 'nothing';",
        'ngAfterContentInit() {',
        '  this._found = `${this.body?.title} of ${this.all.length}`;',
        '}',
      ],
    ),
  ],
  ['TinyFoldBody', 'TinyFold'],
);

test('a class reads the parts of its content in the hook the framework calls once that content has started', async (t) => {
  const kit = withPage(
    irOfPackage(FOLDS),
    ['TinyFold', 'TinyFoldBody'],
    '<TinyFold><TinyFoldBody>One</TinyFoldBody><TinyFoldBody>Two</TinyFoldBody></TinyFold>',
  );
  const fold = await pressed(t, kit, 'Page', '<Page />', []);
  if (fold === undefined) return;
  // Failed while the hook ran as the class started, before a part of its content was made.
  assert.match(fold, /data-found="Body of 2"/, fold);
});

/** A step tells what its lazy part holds once its row says which steps it has. */
const STEPS = packageOf(
  'wd-steps',
  [
    "import * as i0 from '@tiny/core';",
    "import { inject } from '@tiny/core';",
    declaration(
      'class TinyStepBody',
      'Directive',
      ['selector: "[wdStepBody]"'],
      ["title = 'Body';"],
    ),
    declaration(
      'class TinySteps',
      'Component',
      [
        ...drawn('wd-steps', '<ng-content></ng-content>'),
        'queries: [{ propertyName: "_all", predicate: TinyStep, descendants: true }]',
      ],
      [
        '_all;',
        'heard = [];',
        'ngAfterContentInit() {',
        '  this._all.changes.subscribe(() => this.heard.forEach((hears) => hears()));',
        '}',
      ],
    ),
    declaration(
      'class TinyStep',
      'Component',
      [
        ...drawn('wd-step', '<div [attr.data-holds]="_holds"><ng-content></ng-content></div>'),
        'queries: [{ propertyName: "body", first: true, predicate: TinyStepBody, descendants: true }]',
      ],
      [
        'row = inject(TinySteps);',
        'body;',
        "_holds = 'nothing';",
        'ngAfterContentInit() {',
        '  this.row.heard.push(() => { this._holds = this.body?.title; });',
        '}',
      ],
    ),
  ],
  ['TinyStepBody', 'TinySteps', 'TinyStep'],
);

test('a class hears of a part in its content once that part has read its own content', async (t) => {
  const kit = withPage(
    irOfPackage(STEPS),
    ['TinySteps', 'TinyStep', 'TinyStepBody'],
    '<TinySteps><TinyStep><TinyStepBody>One</TinyStepBody></TinyStep></TinySteps>',
  );
  const steps = await pressed(t, kit, 'Page', '<Page />', []);
  if (steps === undefined) return;
  // Failed while the row told its steps of the list before the step's own hook, which waits, listened.
  assert.match(steps, /data-holds="Body"/, steps);
});
