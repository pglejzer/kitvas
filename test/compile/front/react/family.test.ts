import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameChain, nameParent } from '../../../../src/compile/domain/front/react/family.ts';

const NAMES = [
  'Sheet',
  'SheetGroup',
  'FoldRoot',
  'FoldItem',
  'FoldItemTrigger',
  'Sheets',
  'FoldRootProvider',
];

test('nameParent: a prefix parent, else a <P>Root, never across a lower-case letter, never for a provider', () => {
  assert.equal(nameParent('SheetGroup', NAMES), 'Sheet');
  assert.equal(nameParent('Sheets', NAMES), undefined);
  assert.equal(nameParent('FoldItem', NAMES), 'FoldRoot');
  assert.equal(nameParent('FoldItemTrigger', NAMES), 'FoldItem');
  assert.equal(nameParent('FoldRootProvider', NAMES), undefined);
  assert.equal(nameParent('FoldRoot', NAMES), undefined);
  assert.equal(nameParent('Sheet', NAMES), undefined);
});

test('nameParent: the longest prefix parent wins over a shorter one and over a <P>Root', () => {
  const names = ['Fold', 'FoldRoot', 'FoldPanel', 'FoldPanelHead'];
  assert.equal(nameParent('FoldPanel', names), 'Fold');
  assert.equal(nameParent('FoldPanelHead', names), 'FoldPanel');
});

test("nameChain: the parents outermost first, with the outermost one's provider first", () => {
  assert.deepEqual(nameChain('FoldItemTrigger', NAMES), [
    'FoldRootProvider',
    'FoldRoot',
    'FoldItem',
  ]);
  assert.deepEqual(nameChain('SheetGroup', NAMES), ['Sheet']);
  assert.deepEqual(nameChain('Sheets', NAMES), []);
});

test("nameChain: a family's root is wrapped in its own provider when it exists", () => {
  assert.deepEqual(nameChain('FoldRoot', NAMES), ['FoldRootProvider']);
  assert.deepEqual(nameChain('Sheet', NAMES), []);
});

test('nameChain: a provider goes first only when it exists', () => {
  const names = ['FoldRoot', 'FoldItem', 'FoldItemTrigger', 'SheetProvider', 'Sheet', 'SheetGroup'];
  assert.deepEqual(nameChain('FoldItemTrigger', names), ['FoldRoot', 'FoldItem']);
  assert.deepEqual(nameChain('SheetGroup', names), ['SheetProvider', 'Sheet']);
});
