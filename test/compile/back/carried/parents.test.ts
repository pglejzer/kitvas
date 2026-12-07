// Parts drawn inside a copy that carries its class: a part's class that asks for its parent's
// class, or for a token its parent's own providers give, gets the parent's instance; a class that
// asks for what its own providers give gets it, unless it asks past itself; and an object
// the parent's class builds that names a part's class draws that part's copy where an outlet holds
// it. The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled } from '../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

const LINES = [
  "import * as i0 from '@tiny/core';",
  "import { InjectionToken, ViewContainerRef, forwardRef, inject } from '@tiny/core';",
  "const TINY_GROUP = new InjectionToken('group');",
  declaration(
    'class TinyList',
    'Component',
    drawn(
      'wd-list',
      '<ul class="wd-list" [attr.data-size]="_size()"><ng-content></ng-content></ul>',
    ),
    ["label = 'From the list';", '_size() {', '  const size = 2;', '  return size;', '}'],
  ),
  declaration(
    'class TinyItem',
    'Component',
    drawn('wd-item', '<li class="wd-item">{{ _label() }}</li>'),
    [
      '_list = inject(TinyList);',
      '_label() {',
      '  const list = this._list;',
      '  return list.label;',
      '}',
    ],
  ),
  declaration(
    'class TinyGroup',
    'Component',
    [
      ...drawn(
        'wd-group',
        '<div class="wd-group" [attr.data-size]="_size()"><ng-content></ng-content></div>',
      ),
      'providers: [{ provide: TINY_GROUP, useExisting: forwardRef(() => TinyGroup) }]',
    ],
    ["name = 'From the group';", '_size() {', '  const size = 3;', '  return size;', '}'],
  ),
  declaration(
    'class TinyMember',
    'Component',
    drawn('wd-member', '<span class="wd-member">{{ _name() }}</span>'),
    [
      '_group = inject(TINY_GROUP);',
      '_name() {',
      '  const group = this._group;',
      '  return group.name;',
      '}',
    ],
  ),
  "const TINY_BADGE = new InjectionToken('badge');",
  'class TinyBadgeStyle {',
  "  classes = { root: 'wd-badge wd-badge-round' };",
  '}',
  declaration(
    'class TinyBadge',
    'Component',
    [
      ...drawn('wd-badge', '<span [class]="_classOf()">Badge</span>'),
      'providers: [TinyBadgeStyle, { provide: TINY_BADGE, useExisting: forwardRef(() => TinyBadge) }]',
    ],
    [
      '_style = inject(TinyBadgeStyle);',
      '_outer = inject(TINY_BADGE, { optional: true, skipSelf: true });',
      '_classOf() {',
      '  const outer = this._outer;',
      "  return outer === null ? this._style.classes.root : '';",
      '}',
    ],
  ),
  declaration(
    'class TinyOutlet',
    'Directive',
    ['selector: "[tinyOutlet]"', 'inputs: { portal: ["tinyOutlet", "portal"] }'],
    ['_viewContainer = inject(ViewContainerRef);', 'portal = null;'],
  ),
  declaration(
    'class TinyHeading',
    'Component',
    drawn('wd-heading', '<h2 class="wd-heading">Heading</h2>'),
  ),
  declaration(
    'class TinyFrame',
    'Component',
    drawn(
      'wd-frame',
      '<section class="wd-frame"><ng-template [tinyOutlet]="_header"></ng-template><p class="wd-frame-body">Body</p></section>',
    ),
    ['_header;', 'ngOnInit() {', '  this._header = { component: TinyHeading };', '}'],
  ),
];

const COMPILED = describeIr(
  irOfPackage(
    packageOf('wd-parents', LINES, [
      'TinyList',
      'TinyItem',
      'TinyGroup',
      'TinyMember',
      'TinyBadge',
      'TinyOutlet',
      'TinyHeading',
      'TinyFrame',
    ]),
  ),
  noValues,
);

/** The copy of `name` drawn with the example `code`, which also uses `imports`. */
async function copyOf(compiled: Compiled, name: string, code: string, imports: string[] = []) {
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawCopy(compiled, name, { ...first, code, imports: [...first.imports, ...imports] });
}

test("a part whose class asks for its parent's class gets the instance of the copy it stands in", async () => {
  const drawnList = await copyOf(COMPILED, 'TinyList', '<TinyList><TinyItem /></TinyList>', [
    'TinyItem',
  ]);
  assert.match(drawnList, /<li class="wd-item">From the list<\/li>/);
});

test("a part whose class asks for a token gets what its parent's own providers give for it", async () => {
  const drawnGroup = await copyOf(COMPILED, 'TinyGroup', '<TinyGroup><TinyMember /></TinyGroup>', [
    'TinyMember',
  ]);
  assert.match(drawnGroup, /<span class="wd-member">From the group<\/span>/);
});

test('a class that asks for a class its own providers list gets an instance of it, and one that asks past itself for a token its own providers give gets nothing', async () => {
  // Failed while a class's own providers gave it nothing: the class it asked for was lost, and the
  // member that reads it drew no class.
  const badge = await copyOf(COMPILED, 'TinyBadge', '<TinyBadge />');
  assert.match(badge, /<span class="wd-badge wd-badge-round">Badge<\/span>/);
});

test("an object the class builds that names a part's class draws that part's copy where the outlet holds it", async () => {
  const frame = await copyOf(COMPILED, 'TinyFrame', '<TinyFrame />');
  assert.match(
    frame,
    /<section class="wd-frame">.*<h2 class="wd-heading">Heading<\/h2>.*<p class="wd-frame-body">Body<\/p><\/section>/s,
  );
});
