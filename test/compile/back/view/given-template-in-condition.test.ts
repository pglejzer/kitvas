// A named template written inside a condition that is a child of a nested component goes to that
// component's slot for the name, wrapped in the same condition; what else the condition holds stays
// the nested component's content. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrNode } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  element,
  irOf,
  noValues,
  prop,
  slot,
  text,
  when,
} from '../../fixtures/ir.ts';

/** A part with a slot that takes the template named `content`, drawing a default label meanwhile. */
const PART = component('Part', {
  host: { tags: ['wd-part'], classes: ['wd-part'] },
  slots: [...CHILDREN, { name: 'content', select: null, template: 'content' }],
  template: [slot('content', [text('Default')]), slot()],
});

const fragment = (children: IrNode[]): IrNode => ({ kind: 'fragment', name: 'content', children });

const useOf = (children: IrNode[]): IrNode => ({
  kind: 'component',
  name: 'Part',
  tag: 'wd-part',
  attributes: {},
  bound: [],
  listeners: [],
  children,
});

/** The view of a group whose template is `template`. */
function viewOf(template: IrNode[]): string {
  const group = component('Group', { host: { tags: ['wd-group'] }, template });
  const compiled = describeIr(irOf([PART, group]), noValues);
  return compiled.files.find((file) => file.path === 'components/Group.tsx')?.text ?? '';
}

test('a named template inside a condition goes to the slot, wrapped in that condition', () => {
  const view = viewOf([useOf([when(prop('show'), [fragment([text('Given')])])])]);
  // Failed while it was dropped: the part got no `content` and drew its default label.
  assert.match(view, /content: \([\s\S]*?\? [\s\S]*?Given[\s\S]*?: null\)/, view);
});

test('a condition with a named template in each branch gives the slot the one that holds', () => {
  const view = viewOf([
    useOf([when(prop('show'), [fragment([text('First')])], [fragment([text('Second')])])]),
  ]);
  assert.match(view, /content: \([\s\S]*?\? [\s\S]*?First[\s\S]*?: [\s\S]*?Second/, view);
});

test('what else the condition holds stays the content of the part', () => {
  const view = viewOf([
    useOf([
      when(prop('show'), [fragment([text('Given')]), element('p', 'wd-note', [text('Note')])]),
    ]),
  ]);
  assert.match(view, /content: \([\s\S]*?Given/, view);
  const content = view.slice(view.indexOf('content:'));
  assert.doesNotMatch(content.slice(0, content.indexOf('Given')), /Note/, view);
  assert.match(view, /Note/, view);
});
