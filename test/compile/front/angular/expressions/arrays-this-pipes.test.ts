// Three expression forms the front end reads: an array a template writes (its spread items the
// elements of the list each names), a template's `this` (the component's instance), and a value
// passed through a pipe of the package (a call of that pipe's `transform`). Each is a form of the
// IR and leaves nothing open. The packages, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrExpr, IrNode } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';
import { opened } from '../../../helpers/tiny-ir.ts';

const prop = (name: string): IrExpr => ({ kind: 'read', from: 'prop', name });

/** The declaration's entry of a signal input `name`. */
const signalInput = (name: string): string =>
  `${name}: { classPropertyName: "${name}", publicName: "${name}", isSignal: true, isRequired: false, transformFunction: null }`;

/** A tag given a list and an owner; a shelf that gives it lists; a holder that gives it itself. */
const SHELF = packageOf(
  'wd-shelf',
  [
    declaration(
      'class TinyTag',
      'Component',
      [...drawn('wd-tag', '<b class="wd-tag"></b>'), 'inputs: { list: "list", owner: "owner" }'],
      ['list = null;', 'owner = null;'],
    ),
    declaration(
      'class TinyShelf',
      'Component',
      [
        ...drawn(
          'wd-shelf',
          `<wd-tag [list]="items() ?? []"></wd-tag><wd-tag [list]="[...first() || [], 'x', ...second()]"></wd-tag><span class="wd-shelf" [attr.data-count]="(plain ?? []).length" [attr.data-all]="[...plain || [], 'x', ...plain].length"></span>`,
        ),
        `inputs: { ${['items', 'first', 'second'].map(signalInput).join(', ')}, plain: "plain" }`,
      ],
      [
        'items = input(undefined);',
        'first = input(undefined);',
        'second = input(undefined);',
        'plain = null;',
      ],
    ),
    declaration(
      'class TinyHolder',
      'Component',
      [
        ...drawn('wd-holder', '<wd-tag [owner]="{ owner: this, id }"></wd-tag>'),
        'inputs: { id: "id" }',
      ],
      ['id = null;'],
    ),
  ],
  ['TinyTag', 'TinyShelf', 'TinyHolder'],
);

/** What the template of `name` binds on its node at `at` to the input or attribute `bound`. */
function boundOf(name: string, at: number, bound: string): IrExpr {
  const node: IrNode | undefined = componentIn(irOfPackage(SHELF), name).template[at];
  assert.ok(node?.kind === 'component' || node?.kind === 'element', `${name} draws node ${at}`);
  const found = node.bound.find((one) => one.name === bound);
  assert.ok(found, `${bound} is bound`);
  return found.value;
}

// Failed while an array literal was not read: each one was an unknown part, listed open.
test('an array a template writes is an array, a spread item the elements of the list it names, and nothing stays open', () => {
  assert.deepEqual(boundOf('TinyShelf', 0, 'list'), {
    kind: 'binary',
    op: '??',
    left: prop('items'),
    right: { kind: 'array', items: [] },
  });
  assert.deepEqual(boundOf('TinyShelf', 1, 'list'), {
    kind: 'array',
    items: [
      {
        value: {
          kind: 'binary',
          op: '||',
          left: prop('first'),
          right: { kind: 'array', items: [] },
        },
        spread: true,
      },
      { value: { kind: 'literal', value: 'x' }, spread: false },
      { value: prop('second'), spread: true },
    ],
  });
  assert.deepEqual(opened(componentIn(irOfPackage(SHELF), 'TinyShelf')), []);
});

test('the copy spreads each list an array names, nothing for a missing one, and the original at rest works it out the same', () => {
  const compiled = describeIr(irOfPackage(SHELF), noValues);
  const view = compiled.files.find((file) => file.path === 'components/TinyShelf.tsx')?.text ?? '';
  assert.match(view, /\[\.\.\.list\(/, view);
  const atRest = componentOf(compiled, 'TinyShelf').examples.find(
    (each) => each.title === 'At rest',
  );
  assert.ok(atRest !== undefined, 'an example at rest');
  assert.equal(atRest.notCompared, null);
  // `plain` is null at rest: `plain ?? []` is `[]`, and a spread of null adds nothing.
  assert.match(atRest.original ?? '', /data-count="0"/);
  assert.match(atRest.original ?? '', /data-all="1"/);
});

// Failed while a bare `this` was not read: the object holding it was an unknown part, listed open.
test("a template's `this` is the component's instance, and nothing stays open", () => {
  assert.deepEqual(boundOf('TinyHolder', 0, 'owner'), {
    kind: 'object',
    entries: { owner: { kind: 'read', from: 'this', name: 'this' }, id: prop('id') },
  });
  assert.deepEqual(opened(componentIn(irOfPackage(SHELF), 'TinyHolder')), []);
});

/** A pipe that marks a value, given a mark; a label that shows its text through it. */
const MARKS = packageOf(
  'wd-marks',
  [
    declaration(
      'class TinyMark',
      'Pipe',
      ['name: "wdMark"'],
      ['transform(value, mark = "*") {', '  return mark + value;', '}'],
    ),
    declaration(
      'class TinyLabel',
      'Component',
      [
        ...drawn(
          'wd-label',
          `<b class="wd-label">{{ text | wdMark }}</b><i class="wd-label-at" [attr.title]="text | wdMark:'#':at"></i>`,
        ),
        'inputs: { text: "text", at: "at" }',
      ],
      ['text = "a";', 'at = 1;'],
    ),
  ],
  ['TinyMark', 'TinyLabel'],
);

/** A call of the transform of the pipe `TinyMark` with `args`. */
const transformed = (args: IrExpr[]): IrExpr => ({
  kind: 'call',
  callee: {
    kind: 'member',
    object: { kind: 'read', from: 'pipe', name: 'TinyMark' },
    name: 'transform',
  },
  args,
});

// Failed while a pipe was not read: each value through it was an unknown part, listed open.
test("a value through a pipe of the package is a call of that pipe's transform, given the value and the pipe's arguments", () => {
  const ir = irOfPackage(MARKS);
  const label = componentIn(ir, 'TinyLabel');
  const [text, at] = label.template;
  assert.ok(text?.kind === 'element' && at?.kind === 'element', 'the label draws two elements');
  assert.deepEqual(text.children, [{ kind: 'value', expr: transformed([prop('text')]) }]);
  assert.deepEqual(
    at.bound.find((one) => one.name === 'title')?.value,
    transformed([prop('text'), { kind: 'literal', value: '#' }, prop('at')]),
  );
  assert.deepEqual(opened(label), []);
  assert.deepEqual(label.pipes, ['TinyMark']);
  // A pipe is no component of the kit, nor a part it skips.
  assert.deepEqual(
    ir.components.map((one) => one.name),
    ['TinyLabel'],
  );
  assert.deepEqual(ir.skipped, []);
});
