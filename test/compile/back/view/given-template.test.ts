// A template a component's user marks by a reference name, which a content query of that name
// finds and the view draws at an outlet: the copy takes it as a prop of its own, a node or a
// function of the context the outlet gives, named apart from every input, and draws it where the
// outlet stands; a test of the member reads whether one is given. The package is invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** A content query that keeps the first template of the reference name `ref` in `field`. */
const named = (field: string, ref: string): string =>
  `{ propertyName: "${field}", first: true, predicate: ["${ref}"], isSignal: true }`;

/**
 * A grid that draws the template named `head` in its head, the one named `cell` for each row with
 * that row and an object written in place as its context, and a foot only when a template named
 * `foot` is given; one of its inputs is named as the prop of a template would be.
 */
const GRIDS = packageOf(
  '@tiny/grids',
  [
    declaration(
      'class TinyGrid',
      'Component',
      [
        ...drawn(
          'wd-grid',
          [
            '<table class="wd-grid__table">',
            '<thead><ng-container *ngTemplateOutlet="head()"></ng-container></thead>',
            '<tbody>@for (row of rows; track row) {<tr><ng-container *ngTemplateOutlet="cell(); context: { $implicit: row, shape: { kind } }"></ng-container></tr>}</tbody>',
            '@if (foot()) {<tfoot><ng-container [ngTemplateOutlet]="foot()"></ng-container></tfoot>}',
            '</table>',
          ].join(''),
        ),
        'inputs: { rows: "rows", kind: "kind", cellTemplate: "cellTemplate" }',
        `queries: [${named('head', 'head')}, ${named('cell', 'cell')}, ${named('foot', 'foot')}]`,
        'host: { classAttribute: "wd-grid" }',
      ],
      [
        'rows = [];',
        "kind = '';",
        'cellTemplate = null;',
        'head = contentChild("head");',
        'cell = contentChild("cell");',
        'foot = contentChild("foot");',
      ],
    ),
  ],
  ['TinyGrid'],
);

const IR = irOfPackage(GRIDS);
const COMPILED = describeIr(IR, noValues);

const HEAD = 'headTemplate={<tr><th>Fruit</th></tr>}';
const CELL =
  'cellTemplate2={(given) => <td>{String(given.$implicit) + "/" + String((given.shape as { kind: string }).kind)}</td>}';

/** The grid's copy drawn with `props`, two rows and a kind. */
async function gridWith(props: string): Promise<string> {
  const [first] = componentOf(COMPILED, 'TinyGrid').examples;
  assert.ok(first, 'TinyGrid has an example');
  const code = `<TinyGrid kind="flat" rows={["Apple", "Pear"]} ${props} />`;
  return drawCopy(COMPILED, 'TinyGrid', { ...first, code, imports: ['TinyGrid'] });
}

test('each content query of a reference name is a slot of the copy, named apart from every input', () => {
  // Failed while such a query was only a member left open: the copy could be given no template.
  assert.deepEqual(componentIn(IR, 'TinyGrid').slots, [
    { name: 'headTemplate', select: null, template: 'head' },
    // An input is named `cellTemplate` already.
    { name: 'cellTemplate2', select: null, template: 'cell' },
    { name: 'footTemplate', select: null, template: 'foot' },
  ]);
  const view = COMPILED.files.find((file) => file.path === 'components/TinyGrid.tsx')?.text ?? '';
  assert.match(
    view,
    /headTemplate\?: ReactNode \| \(\(context: Record<string, unknown>\) => ReactNode\);/,
  );
  // The input keeps its own prop.
  assert.match(view, /cellTemplate\?: unknown;/);
});

test('a template given as a node is drawn where the outlet of its member stands', async () => {
  const copy = await gridWith(HEAD);
  // Failed while an outlet of a member a content query fills was not read: the copy drew `null`.
  assert.match(copy, /<thead><tr><th>Fruit<\/th><\/tr><\/thead>/, copy);
});

test('a template given as a function is drawn with the context the outlet gives it', async () => {
  const copy = await gridWith(`${HEAD} ${CELL}`);
  // Failed while the outlet's context went nowhere: each row drew nothing.
  assert.match(
    copy,
    /<tbody><tr><td>Apple\/flat<\/td><\/tr><tr><td>Pear\/flat<\/td><\/tr><\/tbody>/,
    copy,
  );
});

test('a test of the member reads whether its template is given', async () => {
  // Failed while the member read as nothing whatever the copy was given: the foot was never drawn.
  const given = await gridWith('footTemplate={<tr><td>Sum</td></tr>}');
  assert.match(given, /<\/tbody><tfoot><tr><td>Sum<\/td><\/tr><\/tfoot><\/table>/, given);
  const bare = await gridWith(HEAD);
  assert.doesNotMatch(bare, /<tfoot>/, bare);
});

test('at rest, with no template given, the original draws nothing at the outlet', () => {
  const [first] = componentOf(COMPILED, 'TinyGrid').examples;
  assert.ok(first, 'TinyGrid has an example');
  // Failed while the outlet was a part not read: the example had no original.
  assert.equal(first.notCompared, null);
  // The list it iterates is given three items (`itemsOf`): each row holds nothing at the outlet.
  assert.match(
    first.original ?? '',
    /<thead><\/thead><tbody><tr><\/tr><tr><\/tr><tr><\/tr><\/tbody><\/table>/,
  );
});
