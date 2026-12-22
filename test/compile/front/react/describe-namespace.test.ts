import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, readOf } from '../../fixtures/react-facts.ts';

/** A documented component. */
const widget = (name: string, partial: Partial<ExportFacts> = {}) =>
  exported(name, { doc: `The ${name}.`, signatures: [[]], ...partial });

/** An exported object that is no component and cannot be called. */
const group = (name: string, members: ExportFacts[]) =>
  exported(name, { component: false, callable: false, members });

const describeAll = (exports: ExportFacts[]) => describeReact(readOf(exports), NPM_SOURCE);

test('an object gives its members as components, in export order, and is none itself', () => {
  const kit = describeAll([
    widget('Badge'),
    group('Sheet', [widget('Root'), widget('Trigger'), widget('Content')]),
    widget('Button'),
  ]);
  assert.deepEqual(
    kit.components.map((c) => [c.name, c.parts]),
    [
      ['Badge', []],
      ['SheetRoot', []],
      ['SheetTrigger', []],
      ['SheetContent', []],
      ['Button', []],
    ],
  );
  assert.deepEqual(kit.components[1]?.import, {
    from: 'fixture-ui',
    name: 'Sheet',
    member: 'Root',
  });
  assert.deepEqual(kit.skipped, []);
});

test('a member of an object that is also a flat export is written once, as that export', () => {
  const kit = describeAll([
    group('Field', [widget('Label', { key: 'key:Caption' }), widget('Input')]),
    widget('Caption'),
  ]);
  assert.deepEqual(
    kit.components.map((c) => c.name),
    ['FieldInput', 'Caption'],
  );
  assert.deepEqual(kit.skipped, []);
});

test('an object that holds no component is skipped as not a component', () => {
  const kit = describeAll([group('Sizes', [])]);
  assert.deepEqual(kit.components, []);
  assert.deepEqual(kit.skipped, [{ name: 'Sizes', why: 'not a component' }]);
});
