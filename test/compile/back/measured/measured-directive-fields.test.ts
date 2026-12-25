// A field the view hands to a directive on an element is read of the run with the fields the look
// itself reads: the measured value answers the directive too, so it must hold that field. A member
// only a directive is given stays unasked.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readsOf } from '../../../../src/compile/domain/back/reads.ts';
import type { IrExpr } from '../../../../src/compile/domain/ir.ts';
import { attribute, component, element, member, open } from '../../fixtures/ir.ts';

const field = (name: string, of: string): IrExpr => ({ kind: 'member', object: open(of), name });

test('the fields a directive is given are read with those of the look', () => {
  const mark = element('i', 'wd-sheet__mark');
  assert.ok(mark.kind === 'element');
  mark.directives = {
    TinyMark: { shape: field('shape', 'config'), size: field('size', '_ruler') },
  };
  const sheet = component('Sheet', {
    host: { classes: ['wd-sheet'], bound: [attribute('data-mode', field('mode', 'config'))] },
    template: [mark],
    open: [
      member('config', 'attribute', true, { sets: 'data-mode', where: 'host', source: 'config;' }),
    ],
  });
  // Failed while the field of the directive was left out: its mark had no shape in the copy.
  assert.deepEqual(readsOf(sheet), [
    { member: 'config', fields: [['mode'], ['shape']], args: null, as: 'config' },
  ]);
});
