// The Angular front end's reading of a template: an input of a directive on an element (rule 3),
// an outlet that draws the parent's content (rule 10), and an outlet that draws what a member of
// the class holds.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { childLists, type IrNode } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';
import { named, opened, tinyIr } from '../../helpers/tiny-ir.ts';

after(stopDrawing);

test('a directive input its host does not read is open as directive', () => {
  // A directive's input is listed by a name no member of the class can have.
  const toggle = opened(named('TinyToggle'));
  assert.deepEqual(toggle, [
    { name: '[tinyRippleTrigger]', readBy: 'directive', look: false },
    { name: '[tinyRippleCentered]', readBy: 'property', look: true },
  ]);
});

test("an input of a directive on an element is not written as the element's property", () => {
  const view = describeIr(tinyIr, noValues).files.find(
    (file) => file.path === 'components/TinyToggle.tsx',
  );
  assert.match(view?.text ?? '', /tiny-toggle-ripple/);
  assert.doesNotMatch(view?.text ?? '', /tinyRippleCentered/);
});

test('a bare outlet that injects ViewContainerRef is the default slot, ngTemplateOutlet-like ones with an input are not', () => {
  // TinyRow: a directive of the base package, on an ng-container with nothing else on it.
  const row = named('TinyRow');
  assert.deepEqual(row.template, [{ kind: 'slot', name: null, fallback: [] }]);
  assert.deepEqual(row.slots, [{ name: null, select: null }]);
  // TinyPanel: an outlet with its input bound, and one named like an outlet that injects nothing.
  const panel = named('TinyPanel');
  assert.deepEqual(panel.slots, []);
  const [root] = panel.template;
  assert.ok(root?.kind === 'element');
  assert.deepEqual(
    root.children.map((child) => child.kind),
    ['unknown', 'unknown'],
  );
});

/** An outlet directive, and two components that bind it to a member: in a template, a container. */
const OUTLETS = packageOf(
  'wd-outlets',
  [
    declaration(
      'class TinyHeaderOutlet',
      'Directive',
      ['selector: "[tinyHeaderOutlet]"', 'inputs: { portal: ["tinyHeaderOutlet", "portal"] }'],
      ['_viewContainer = inject(ViewContainerRef);', 'portal = null;'],
    ),
    declaration(
      'class TinyCalendar',
      'Component',
      drawn(
        'wd-calendar',
        '<div class="wd-calendar"><ng-template [tinyHeaderOutlet]="_headerPortal"></ng-template><span class="wd-calendar-body">Body</span></div>',
        '.wd-calendar { display: grid; }',
      ),
      ['_headerPortal;', '_build() {', '  this._headerPortal = makePortal();', '}'],
    ),
    declaration(
      'class TinyStep',
      'Component',
      drawn(
        'wd-step',
        '<section class="wd-step"><ng-container [tinyHeaderOutlet]="_portal"></ng-container></section>',
        '.wd-step { display: block; }',
      ),
      ['_portal;', '_build() {', '  this._portal = makePortal();', '}'],
    ),
  ],
  ['TinyHeaderOutlet', 'TinyCalendar', 'TinyStep'],
);

/** Every node of a list, at any depth. */
const everyNode = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => [node, ...childLists(node).flatMap(everyNode)]);

test('an outlet bound to a member is that member, open and look, where the outlet stands', () => {
  const ir = irOfPackage(OUTLETS);
  const bound = [
    ['TinyCalendar', '_headerPortal'],
    ['TinyStep', '_portal'],
  ] as const;
  for (const [name, member] of bound) {
    const component = componentIn(ir, name);
    const unread = everyNode(component.template).filter((node) => node.kind === 'unknown');
    assert.deepEqual(unread, [], `${name} reads its outlet`);
    assert.deepEqual(component.slots, [], `${name} takes no content`);
    assert.deepEqual(
      [...new Set(component.open.map((entry) => entry.name))],
      [member],
      `${name} leaves only ${member} open`,
    );
    assert.ok(
      component.open.every((entry) => entry.look),
      `${name}: what the outlet draws is look`,
    );
  }
});

test("the copy draws the node an outlet's member holds where the outlet stands, and the original is not compared", async () => {
  const compiled = describeIr(irOfPackage(OUTLETS), noValues);
  const text = (path: string): string =>
    compiled.files.find((file) => file.path === path)?.text ?? '';
  const view = text('components/TinyCalendar.tsx');
  assert.match(view, /self\._headerPortal/);
  assert.doesNotMatch(view, /not read/);
  assert.match(text('components/TinyCalendar.behaviour.ts'), /_headerPortal:/);
  const { examples } = componentOf(compiled, 'TinyCalendar');
  assert.ok(examples.length > 0, 'TinyCalendar has examples');
  for (const example of examples) {
    assert.equal(example.original, null, example.title);
    assert.equal(example.notCompared, 'content the class builds', example.title);
  }
  // Once an agent writes the member, the copy draws its node in the outlet's place.
  const behaviour = [
    "import { createElement } from 'react';",
    'export function useTinyCalendar() {',
    "  return { _headerPortal: createElement('b', { className: 'wd-calendar-header' }, 'May') };",
    '}',
    '',
  ].join('\n');
  const written = {
    ...compiled,
    files: compiled.files.map((file) =>
      file.path === 'components/TinyCalendar.behaviour.ts' ? { ...file, text: behaviour } : file,
    ),
  };
  const [atRest] = examples;
  assert.ok(atRest !== undefined);
  const copy = await drawCopy(written, 'TinyCalendar', atRest);
  assert.match(
    copy,
    /<div class="wd-calendar"><b class="wd-calendar-header">May<\/b><span class="wd-calendar-body">Body<\/span><\/div>/,
  );
});

const GRIDS = packageOf(
  'wd-grids',
  [
    declaration(
      'class TinyGrid',
      'Component',
      drawn(
        'wd-grid',
        '@for (row of _rows; track row; let rowIndex = $index) {@for (cell of row; track cell; let colIndex = $index, last = $last) {<span class="wd-grid-cell" [attr.data-row]="rowIndex" [attr.data-col]="colIndex" [class.wd-grid-last]="last">{{ cell }}</span>}}',
      ),
      ['_rows = this.cells();'],
    ),
  ],
  ['TinyGrid'],
);

test('a loop keeps the names its template gives its own values', () => {
  const grid = componentIn(irOfPackage(GRIDS), 'TinyGrid');
  const named = everyNode(grid.template).flatMap((node) =>
    node.kind === 'for' ? [node.named] : [],
  );
  assert.deepEqual(named, [{ rowIndex: '$index' }, { colIndex: '$index', last: '$last' }]);
});

const LETS = packageOf(
  'wd-lets',
  [
    declaration(
      'class TinyField',
      'Component',
      [
        ...drawn(
          'wd-field',
          '@let dim = disabled;@let label = dim ? "Off" : "On";<span class="wd-field-box" [class.wd-field-dim]="dim">@if (dim) {<i class="wd-field-off"></i>}<b class="wd-field-label">{{ label }}</b></span>',
          '.wd-field-dim { opacity: 0.5; }',
        ),
        'inputs: { disabled: "disabled" }',
      ],
      ['disabled = false;'],
    ),
  ],
  ['TinyField'],
);

test('a name a template declares for a value is read as that value wherever it is read later', async () => {
  const ir = irOfPackage(LETS);
  const field = componentIn(ir, 'TinyField');
  const unread = everyNode(field.template).filter((node) => node.kind === 'unknown');
  assert.deepEqual(unread, []);
  assert.deepEqual(opened(field), []);
  const compiled = describeIr(ir, noValues);
  const examples = componentOf(compiled, 'TinyField').examples;
  const [atRest, disabled] = [
    examples.find((each) => each.title === 'At rest'),
    examples.find((each) => each.title === 'disabled'),
  ];
  assert.ok(atRest !== undefined && disabled !== undefined, 'an example at rest and one disabled');
  assert.match(atRest.original ?? '', />On<\/b>/);
  assert.doesNotMatch(atRest.original ?? '', /wd-field-dim|wd-field-off/);
  assert.match(disabled.original ?? '', /wd-field-dim/);
  assert.match(disabled.original ?? '', /<i [^>]*class="wd-field-off"/);
  assert.match(disabled.original ?? '', />Off<\/b>/);
  for (const example of [atRest, disabled]) {
    const copy = await drawCopy(compiled, 'TinyField', example);
    const original = example.original ?? '';
    assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
  }
});
