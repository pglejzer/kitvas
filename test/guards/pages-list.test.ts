// The pages a board starts from (`reference/pages.tsv`): one address a line, once, with its labels.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';

const LABEL = '[a-z]+(?:-[a-z]+)*';
const ROW = new RegExp(`^https://[^\\s?#]+\\t${LABEL}(?:,${LABEL})*\\t(?:${LABEL}|-)$`);

test('every page has an address, its kinds and a layout shape, and stands once', () => {
  const rows = readFileSync(join(PLUGIN_ROOT, 'reference/pages.tsv'), 'utf8')
    .trimEnd()
    .split('\n')
    .filter((line) => !line.startsWith('#'));
  assert.ok(rows.length > 0);
  assert.deepEqual(
    rows.filter((row) => !ROW.test(row)),
    [],
  );
  const addresses = rows.map((row) =>
    row.split('\t')[0]?.replace(/^https:\/\/(?:www\.)?|\/$/g, ''),
  );
  assert.deepEqual(
    addresses.filter((address, index) => addresses.indexOf(address) !== index),
    [],
  );
});
