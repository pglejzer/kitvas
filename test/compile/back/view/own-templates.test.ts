// The template's own `<ng-template #name>` in a copy: written in a loop, it reads what its turn of
// the loop holds; given to a part as a value, the part draws it. And the template's own text around
// a bound one: the copy writes them as one. The packages, the classes and
// their names are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** The copy of `name`, of the package `classes` make, drawn from `code`. */
async function copyOf(
  classes: string[],
  exported: string[],
  name: string,
  code: string,
): Promise<string> {
  const lines = ["import * as i0 from '@tiny/core';", ...classes];
  const compiled = describeIr(irOfPackage(packageOf('wd-own', lines, exported)), noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawCopy(compiled, name, { ...first, code, imports: [name] });
}

test('a bound text and the spaces around it are written as one text, as the framework makes one', () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration('class TinyWord', 'Component', [
      ...drawn('wd-word', '<b> {{ word }} </b>'),
      'inputs: { word: "word" }',
    ]),
  ];
  const compiled = describeIr(irOfPackage(packageOf('wd-own', lines, ['TinyWord'])), noValues);
  const view = compiled.files.find(({ path }) => path === 'components/TinyWord.tsx')?.text ?? '';
  // Failed while the space at each end was dropped, and while each piece was a text node of its own.
  assert.match(view, /" " \+ text\(word\) \+ " "/, view);
});

test('a template written in a loop and drawn there reads the item and the place of its turn', async () => {
  // Failed while its function stood outside the loop: the copy threw "$index is not defined".
  const grid = await copyOf(
    [
      declaration('class TinyGrid', 'Component', [
        ...drawn(
          'wd-grid',
          '@for (item of items; track $index) {<ng-template #cell><b>{{ item }} {{ $index }} {{ $last }}</b></ng-template><div><ng-template [ngTemplateOutlet]="cell"></ng-template></div>}',
        ),
        'inputs: { items: "items" }',
      ]),
    ],
    ['TinyGrid'],
    'TinyGrid',
    '<TinyGrid items={["a", "b"]} />',
  );
  assert.match(grid, /<div><b>a 0 false<\/b><\/div><div><b>b 1 true<\/b><\/div>/, grid);
});

test('a template given to a part as a value is drawn where the part draws that value', async () => {
  // Failed while its name was read as a member of the class, which holds none: the part drew nothing.
  const shell = await copyOf(
    [
      declaration('class TinyFrame', 'Component', [
        ...drawn(
          'wd-frame',
          '<section><ng-container *ngTemplateOutlet="content"></ng-container></section>',
        ),
        'inputs: { content: "content" }',
      ]),
      declaration(
        'class TinyShell',
        'Component',
        drawn(
          'wd-shell',
          '<ng-template #body><b>Inside</b></ng-template><wd-frame [content]="body"></wd-frame>',
        ),
      ),
    ],
    ['TinyFrame', 'TinyShell'],
    'TinyShell',
    '<TinyShell />',
  );
  assert.match(shell, /<section><b>Inside<\/b><\/section>/, shell);
});
