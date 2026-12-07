// The copy writes the three expression forms as plain JavaScript and draws what the original
// draws: an index reads its object by its key, a math call works its arguments as numbers, and a
// handler of two statements runs both in order. A write to a member of the class sets nothing in a
// copy that makes no class (one that does: `carried/live-written.test.ts`). The package and the
// components are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { IrExpr } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  attribute,
  call,
  component,
  componentOf,
  element,
  input,
  irOf,
  local,
  member,
  noValues,
  open,
  prop,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

const PAGES: IrExpr = {
  kind: 'math',
  member: 'ceil',
  args: [{ kind: 'binary', op: '/', left: prop('total'), right: prop('size') }],
};

const FORM = component('Form', {
  host: { tags: ['div'], classes: ['wd-form'] },
  props: [
    input('items', 'string', "'abc'"),
    input('key', 'number', '1'),
    input('total', 'number', '7'),
    input('size', 'number', '2'),
  ],
  template: [
    element('span', 'wd-form-mark', [], {
      bound: [
        attribute('title', { kind: 'index', object: prop('items'), key: prop('key') }),
        attribute('data-pages', PAGES),
      ],
      listeners: [
        {
          event: 'click',
          handler: {
            kind: 'sequence',
            steps: [
              call(open('_toggle'), local('$event')),
              call({ kind: 'member', object: local('$event'), name: 'preventDefault' }),
            ],
          },
        },
      ],
    }),
  ],
  open: [member('_toggle', 'listener', false, { where: 'template' })],
});

test('an index and a math call draw alike in the copy and the original', async () => {
  const compiled = describeIr(irOf([FORM]), noValues);
  const [atRest] = componentOf(compiled, 'Form').examples;
  assert.ok(atRest, 'Form has an example');
  assert.equal(atRest.notCompared, null);
  const original = atRest.original ?? '';
  const copy = await drawCopy(compiled, 'Form', atRest);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
  // 'abc' at 1; ceil(7 / 2).
  assert.match(copy, /<span [^>]*title="b"/);
  assert.match(copy, /<span [^>]*data-pages="4"/);
});

test('the copy writes the read by its key, the call of Math, and a handler that runs both statements in order', () => {
  const compiled = describeIr(irOf([FORM]), noValues);
  const view = compiled.files.find((file) => file.path === 'components/Form.tsx')?.text ?? '';
  assert.match(view, /get\(items, key\)/, view);
  assert.match(view, /Math\.ceil\(Number\(math\("\/", total, size\)\)\)/, view);
  assert.match(view, /\(self\._toggle\(\$event\), send\(\$event, "preventDefault"\)\)/, view);
});

test('a copy that makes no class writes a write to a member of the class as any other operator: nothing is set', () => {
  const held = component('Held', {
    host: { tags: ['div'], classes: ['wd-held'] },
    props: [input('at', 'number', '1')],
    template: [
      element('span', 'wd-held-mark', [], {
        listeners: [
          {
            event: 'click',
            handler: {
              kind: 'binary',
              op: '=',
              left: prop('at'),
              right: local('$event'),
              member: 'at',
            },
          },
        ],
      }),
    ],
  });
  const compiled = describeIr(irOf([held]), noValues);
  const view = compiled.files.find((file) => file.path === 'components/Held.tsx')?.text ?? '';
  assert.match(view, /math\("=", at, \$event\)/, view);
  assert.doesNotMatch(view, /write\(/, view);
});
