// The Angular front end's reading of a template: an input of a directive on an element (rule 3),
// and an outlet that draws the parent's content (rule 10).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { named, opened } from '../../helpers/tiny-ir.ts';

test('a directive input its host does not read is open as directive', () => {
  const toggle = opened(named('TinyToggle'));
  assert.deepEqual(toggle, [
    { name: 'tinyRippleTrigger', readBy: 'directive', look: false },
    { name: 'tinyRippleCentered', readBy: 'property', look: true },
  ]);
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
