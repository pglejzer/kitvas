// A template a component declares in its own template and draws through an outlet with a context:
// the copy draws it in place, as the framework does, each of its `let-` names reading the value
// the context gives under that key (a shorthand key reads the name it spells), and a name the
// context does not give reading nothing. A template drawn so may draw another the same way, and
// one that draws itself is drawn once. The outlet may be written on the container's own line, and
// an object written in the context is read by its keys. The package is invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/**
 * A list that draws its heading and each row through templates of its own, given their values by
 * a context; a menu whose one template draws a list of rows, each through another template; a
 * tree whose template draws itself for each child.
 */
const LISTS = packageOf(
  '@tiny/lists',
  [
    declaration(
      'class TinyList',
      'Component',
      [
        ...drawn(
          'wd-list',
          [
            '<ng-template #head let-text="text" let-note="note"><h3 class="wd-list__head">{{ text }}<small>{{ note }}</small></h3></ng-template>',
            '<ng-template #line let-entry="entry"><b class="wd-list__line">{{ entry }}</b></ng-template>',
            '<ng-container [ngTemplateOutlet]="head" [ngTemplateOutletContext]="{ text: title }" />',
            '@for (row of rows; track row) {<ng-container [ngTemplateOutlet]="line" [ngTemplateOutletContext]="{ entry: row }" />}',
          ].join(''),
        ),
        'inputs: { rows: "rows", title: "title" }',
        'host: { classAttribute: "wd-list" }',
      ],
      ['rows = [];', "title = '';"],
    ),
    declaration(
      'class TinyMenu',
      'Component',
      [
        ...drawn(
          'wd-menu',
          [
            '<ng-template #item let-row="row"><li class="wd-menu__item">{{ row }}</li></ng-template>',
            '<ng-template #all let-rows="rows"><ul class="wd-menu__all">@for (row of rows; track row) {<ng-container [ngTemplateOutlet]="item" [ngTemplateOutletContext]="{ row }" />}</ul></ng-template>',
            '<ng-container [ngTemplateOutlet]="all" [ngTemplateOutletContext]="{ rows }" />',
          ].join(''),
        ),
        'inputs: { rows: "rows" }',
        'host: { classAttribute: "wd-menu" }',
      ],
      ['rows = [];'],
    ),
    declaration(
      'class TinyTree',
      'Component',
      [
        ...drawn(
          'wd-tree',
          [
            '<ng-template #branch let-node="node"><i class="wd-tree__node">{{ node.name }}</i>@for (child of node.children; track child) {<ng-container [ngTemplateOutlet]="branch" [ngTemplateOutletContext]="{ node: child }" />}</ng-template>',
            '<ng-container [ngTemplateOutlet]="branch" [ngTemplateOutletContext]="{ node: root }" />',
          ].join(''),
        ),
        'inputs: { root: "root" }',
        'host: { classAttribute: "wd-tree" }',
      ],
      ['root = null;'],
    ),
    // A board whose outlet is written on the container's own line (`*ngTemplateOutlet="…; context:
    // …"`), its context holding an object written in place.
    declaration(
      'class TinyBoard',
      'Component',
      [
        ...drawn(
          'wd-board',
          [
            '<ng-template #sheet let-entries let-shape="shape"><ol class="wd-board__sheet" [attr.data-kind]="shape.kind">@for (entry of entries; track entry) {<li>{{ entry }}</li>}</ol></ng-template>',
            '<ng-container *ngTemplateOutlet="sheet; context: { $implicit: rows, shape: { kind } }"></ng-container>',
          ].join(''),
        ),
        'inputs: { rows: "rows", kind: "kind" }',
        'host: { classAttribute: "wd-board" }',
      ],
      ['rows = [];', "kind = '';"],
    ),
  ],
  ['TinyBoard', 'TinyList', 'TinyMenu', 'TinyTree'],
);

const COMPILED = describeIr(irOfPackage(LISTS), noValues);

/** The copy of `name` drawn from `code`, which uses only that component. */
async function copyOf(name: string, code: string): Promise<string> {
  const [first] = componentOf(COMPILED, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawCopy(COMPILED, name, { ...first, code, imports: [name] });
}

test("a template drawn by an outlet with a context is drawn in place, its `let-` names reading the context's values", async () => {
  const copy = await copyOf('TinyList', '<TinyList title="Fruit" rows={["Apple", "Pear"]} />');
  assert.match(
    copy,
    /<h3 class="wd-list__head">Fruit<small><\/small><\/h3><b class="wd-list__line">Apple<\/b><b class="wd-list__line">Pear<\/b>/,
    copy,
  );
});

test('a template drawn with a context draws another the same way, a shorthand key reading the name it spells', async () => {
  const copy = await copyOf('TinyMenu', '<TinyMenu rows={["Apple", "Pear", "Plum"]} />');
  assert.match(
    copy,
    /<ul class="wd-menu__all"><li class="wd-menu__item">Apple<\/li><li class="wd-menu__item">Pear<\/li><li class="wd-menu__item">Plum<\/li><\/ul>/,
    copy,
  );
});

test('a template that draws itself through an outlet with a context is drawn in place once, so the reading ends', async () => {
  const root = '{ name: "Top", children: [{ name: "Leaf", children: [] }] }';
  const copy = await copyOf('TinyTree', `<TinyTree root={${root}} />`);
  assert.match(copy, /<i class="wd-tree__node">Top<\/i>/, copy);
});

test("an outlet with a context written on the container's own line draws its template in place too", async () => {
  const copy = await copyOf('TinyBoard', '<TinyBoard kind="flat" rows={["Apple", "Pear"]} />');
  // Failed while only the bound form was read: the copy drew `null` where the list stands.
  assert.match(copy, /<ol class="wd-board__sheet"[^>]*><li>Apple<\/li><li>Pear<\/li><\/ol>/, copy);
});

test('a `let-` name given an object written in the context reads each of its values by its key', async () => {
  const copy = await copyOf('TinyBoard', '<TinyBoard kind="flat" rows={[]} />');
  // Failed while an object written in a context was not read: its member read nothing.
  assert.match(copy, /<ol class="wd-board__sheet" data-kind="flat"><\/ol>/, copy);
});
