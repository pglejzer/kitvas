import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MODULES_MAX,
  PARTS_MAX,
  PageModuleSchema,
  PageModulesSchema,
} from '../../../../src/checks/domain/rework/modules.ts';
import { CARD_MODULE } from '../../../helpers/draft/module.ts';

const { measures } = CARD_MODULE;
const reads = (fields: Record<string, unknown>): boolean =>
  PageModuleSchema.safeParse({ ...CARD_MODULE, ...fields }).success;

test('a repeated module and a single one read back as they are', () => {
  assert.deepEqual(PageModuleSchema.parse(CARD_MODULE), CARD_MODULE);
  const { columns: _columns, between: _between, ...own } = measures;
  assert.ok(reads({ kind: 'single', count: 1, measures: own }));
});

test('a size is whole px, a colour is hex, and the id and the picture have their form', () => {
  assert.equal(reads({ measures: { ...measures, size: [300.5, 246] } }), false);
  assert.equal(reads({ measures: { ...measures, padding: [16, 16, 16] } }), false);
  assert.equal(reads({ measures: { ...measures, ground: 'white' } }), false);
  assert.equal(reads({ measures: { ...measures, ground: '#ffffff80' } }), true);
  assert.equal(reads({ id: 'card' }), false);
  assert.equal(reads({ picture: '../module-1.png' }), false);
});

test('the lists are capped', () => {
  const parts = Array.from({ length: PARTS_MAX + 1 }, () => ({ kind: 'text', size: [10, 10] }));
  assert.equal(reads({ measures: { ...measures, parts } }), false);
  assert.equal(reads({ measures: { ...measures, parts: parts.slice(1) } }), true);
  const modules = Array.from({ length: MODULES_MAX + 1 }, () => CARD_MODULE);
  assert.equal(PageModulesSchema.safeParse({ modules }).success, false);
  assert.equal(PageModulesSchema.safeParse({ modules: modules.slice(1) }).success, true);
});
