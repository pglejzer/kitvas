// What the page reads of the plain objects a package exports, over invented modules.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, forwardRef, memo } from 'react';
import { objectsOf } from '../../../client/starters/package-objects.ts';

const read = (exports: Record<string, unknown>) => objectsOf([{ exports }]);

test('a plain object gives its strings, each with its path, the outer ones first', () => {
  const theme = {
    common: { ink: '#111111', size: 14, sizes: ['4px'] },
    name: 'light',
    Card: { self: () => ({}) },
  };
  assert.deepEqual(read({ theme }), [
    [
      { path: ['name'], value: 'light' },
      { path: ['common', 'ink'], value: '#111111' },
    ],
  ]);
});

test('a component, a function, a class instance and an object with no string give nothing', () => {
  class Store {
    ink = '#111111';
  }
  const draw = (): null => null;
  assert.deepEqual(
    read({
      Card: { name: 'Card', setup: draw },
      Panel: Object.assign(forwardRef(draw), { displayName: 'Panel' }),
      Badge: Object.assign(memo(draw), { displayName: 'Badge' }),
      node: createElement('b'),
      useThing: Object.assign(draw, { ink: '#111111' }),
      store: new Store(),
      held: { store: new Store() },
      list: ['#111111'],
      version: '1.0.0',
      none: null,
    }),
    [],
  );
});

test('an object that holds itself is read once, and one held twice at its shortest path', () => {
  const common = { ink: '#111111' };
  const theme: Record<string, unknown> = { Card: { peers: { common } }, common };
  theme.self = theme;
  assert.deepEqual(read({ theme }), [[{ path: ['common', 'ink'], value: '#111111' }]]);
});
