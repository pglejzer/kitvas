// What a Vue package says of its components in words: the `web-types` file its manifest names.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vueWords } from '../../../../src/compile/index.ts';
import { packageOf } from './package-of.ts';

const wordsIn = (html: object) =>
  vueWords(
    packageOf(
      { 'web-types': './words/web-types.json' },
      { 'words/web-types.json': JSON.stringify({ contributions: { html } }) },
    ),
  );

test('a component and its props, events and slots are described under their React names', () => {
  const words = wordsIn({
    'vue-components': [
      {
        name: 'a-table',
        source: { symbol: 'ATable' },
        description: 'Rows of data. Sorts them too.',
        props: [
          { name: 'row-key', description: 'The key of  a row.' },
          { name: 'border' },
          { name: 'title', description: 'The words above.' },
        ],
        js: { events: [{ name: 'update:modelValue', description: 'The value changed.' }] },
        slots: [
          { name: 'default', description: 'The columns.' },
          { name: 'title', description: 'What stands above.' },
          { name: 'empty-text', description: 'Shown without rows.' },
        ],
      },
    ],
    attributes: [{ name: 'v-loading', description: 'A directive.' }],
  });
  assert.deepEqual(words, {
    ATable: {
      description: 'Rows of data.',
      props: {
        rowKey: 'The key of a row.',
        title: 'The words above.',
        onUpdateModelValue: 'The value changed.',
        children: 'The columns.',
        emptyText: 'Shown without rows.',
      },
    },
  });
});

test('the older names of the lists are read too, and a component without a symbol by its name', () => {
  const words = wordsIn({
    tags: [
      {
        name: 'a-chip',
        attributes: [{ name: 'closeIcon', description: 'The icon that closes it.' }],
        events: [{ name: 'click:close', description: 'Closed.' }],
      },
    ],
  });
  assert.deepEqual(words, {
    AChip: {
      description: '',
      props: { closeIcon: 'The icon that closes it.', onClickClose: 'Closed.' },
    },
  });
});

test('a package that names no such file, or one it does not ship, says nothing', () => {
  assert.deepEqual(vueWords(packageOf({})), {});
  assert.deepEqual(vueWords(packageOf({ 'web-types': 'web-types.json' })), {});
});
