import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  childChains,
  nameChain,
  nameParent,
  otherParents,
  pluralTwin,
} from '../../../../../src/compile/domain/front/react/trial/family.ts';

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

test('otherParents: the shorter prefixes and the plurals of all, longest first, without the name parent; those of P for a <P>Root, none for a provider', () => {
  const names = ['Fold', 'Folds', 'FoldPanel', 'FoldPanelHead', 'FoldPanelRoot', 'FoldProvider'];
  assert.deepEqual(otherParents('FoldPanelHead', names), ['Fold', 'Folds']);
  assert.deepEqual(otherParents('FoldPanel', names), ['Folds']);
  assert.deepEqual(otherParents('FoldPanelRoot', names), ['Folds']);
  assert.deepEqual(otherParents('FoldProvider', names), []);
  assert.deepEqual(otherParents('Folds', names), []);
});

test("nameChain: the parents outermost first, with the outermost one's provider first", () => {
  assert.deepEqual(nameChain('RailLink', ['Rail', 'RailLink', 'RailProvider']), [
    'RailProvider',
    'Rail',
  ]);
  assert.deepEqual(nameChain('SheetGroup', NAMES), ['Sheet']);
  assert.deepEqual(nameChain('Sheets', NAMES), []);
});

test("nameChain: a family's root is wrapped in its own provider when it exists", () => {
  assert.deepEqual(nameChain('Rail', ['Rail', 'RailProvider']), ['RailProvider']);
  assert.deepEqual(nameChain('Sheet', NAMES), []);
});

// Failed while it stood around the root: each part's example wrote its whole state by hand first.
test('nameChain: a <P>RootProvider stands in place of its <P>Root, never around it', () => {
  assert.deepEqual(nameChain('FoldRoot', NAMES), []);
  assert.deepEqual(nameChain('FoldItemTrigger', NAMES), ['FoldRoot', 'FoldItem']);
});

test('pluralTwin: the plural of a kit name that is a kit name, never for a plural, never in nameParent', () => {
  assert.equal(pluralTwin('Sheet', NAMES), 'Sheets');
  assert.equal(pluralTwin('Sheets', NAMES), undefined);
  assert.equal(pluralTwin('FoldItem', NAMES), undefined);
  assert.equal(nameParent('Sheets', NAMES), undefined);
});

test('nameChain: a <P>Root stands at the level of P, without P', () => {
  const names = ['Road', 'RoadItem', 'RoadItemRoot'];
  assert.deepEqual(nameChain('RoadItemRoot', names), nameChain('RoadItem', names));
  assert.deepEqual(nameChain('RoadItemRoot', names), ['Road']);
});

test('nameChain: a <P>Root with no P in the kit keeps its chain', () => {
  const names = ['FoldRoot', 'FoldItem'];
  assert.deepEqual(nameChain('FoldRoot', names), []);
  assert.deepEqual(nameChain('FoldItem', names), ['FoldRoot']);
});

test('childChains: the chain of each part named after it, without it, a <P>Root as its P', () => {
  const names = ['Chip', 'ChipRack', 'ChipRackRow', 'ChipRoot', 'Chipper'];
  assert.deepEqual(childChains('Chip', names), [
    ['ChipRack'],
    ['ChipRack', 'ChipRackRow'],
    ['ChipRoot'],
  ]);
  assert.deepEqual(childChains('ChipRoot', names), [['ChipRack'], ['ChipRack', 'ChipRackRow']]);
  assert.deepEqual(childChains('ChipRackRow', names), []);
});

test('childChains: inside the plural twin and its chain when there is one', () => {
  assert.deepEqual(childChains('Tab', ['Tabs', 'Tab', 'TabList']), [['Tabs', 'TabList']]);
});

test('nameChain: a provider goes first only when it exists', () => {
  const names = ['FoldRoot', 'FoldItem', 'FoldItemTrigger', 'SheetProvider', 'Sheet', 'SheetGroup'];
  assert.deepEqual(nameChain('FoldItemTrigger', names), ['FoldRoot', 'FoldItem']);
  assert.deepEqual(nameChain('SheetGroup', names), ['SheetProvider', 'Sheet']);
});
