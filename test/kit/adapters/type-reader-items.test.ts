import assert from 'node:assert/strict';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ExportFacts, ReadTypes } from '../../../src/compile/index.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

const project = tempDir('kitvas-types-items-');
cpSync(join(FIXTURES, 'shapes-ui'), join(project, 'node_modules', 'shapes-ui'), {
  recursive: true,
});

let read: Promise<ReadTypes> | undefined;
const readShapes = (): Promise<ReadTypes> => {
  read ??= createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project)({
    kind: 'npm',
    modules: ['shapes-ui'],
  });
  return read;
};

function exported(from: ReadTypes, name: string): ExportFacts {
  const found = from.exports.find((entry) => entry.name === name);
  assert.ok(found, `no export ${name}`);
  return found;
}

function childrenElements(entry: ExportFacts): string[][] {
  const found = entry.signatures[0]?.find((item) => item.name === 'children');
  assert.ok(found, `no children of ${entry.name}`);
  return found.type.elements;
}

test('propsFamilies: the first parameter type, then every interface it extends, nearest first', async () => {
  const shapes = await readShapes();
  const row = exported(shapes, 'Row').propsFamilies;
  const wide = exported(shapes, 'WideRow').propsFamilies;
  assert.equal(row.length, 1);
  assert.notEqual(row[0], '');
  assert.equal(wide.length, 2);
  assert.notEqual(wide[0], row[0]);
  assert.equal(wide[1], row[0]);
});

test('elements: a list of an element type names the family of its props, one alternative', async () => {
  const shapes = await readShapes();
  const row = exported(shapes, 'Row').propsFamilies[0] ?? '';
  // An element and an array of it are one family.
  assert.deepEqual(childrenElements(exported(shapes, 'RowList')), [[row]]);
});

test('elements: a tuple is one alternative with the families of its members in order', async () => {
  const shapes = await readShapes();
  const row = exported(shapes, 'Row').propsFamilies[0] ?? '';
  const cell = exported(shapes, 'Cell').propsFamilies[0] ?? '';
  assert.notEqual(cell, '');
  assert.notEqual(cell, row);
  assert.deepEqual(childrenElements(exported(shapes, 'RowPair')), [[row, cell]]);
});

test('elements: an element type that names no props gives none', async () => {
  const shapes = await readShapes();
  for (const name of ['RowBare', 'RowUnknown', 'RowShaped']) {
    assert.deepEqual(childrenElements(exported(shapes, name)), [], name);
  }
});

test('a component with no props type of its own has no families and no elements', async () => {
  const shapes = await readShapes();
  const sheet = exported(shapes, 'Sheet');
  assert.deepEqual(sheet.propsFamilies, []);
  assert.deepEqual(childrenElements(sheet), []);
});
