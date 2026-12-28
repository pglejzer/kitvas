import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iconNames } from '../../../src/render/domain/icon-names.ts';

/** The code is as esbuild prints a module: double quotes, no types, no unused imports. */
const names = (...lines: string[]): string[] | null => iconNames(`${lines.join('\n')}\n`, 'x');

test('reads the names of a named import, short and long, with `as` and re-exports', () => {
  assert.deepEqual(names('import { Add } from "x";'), ['Add']);
  assert.deepEqual(names('import {', '  Add,', '  Close as Shut', '} from "x";'), ['Add', 'Close']);
  assert.deepEqual(names('export { Edit, Add as Plus } from "x";'), ['Edit', 'Add']);
  assert.deepEqual(names('import { default as Mark } from "x";'), ['default']);
});

test('takes nothing from a module that does not import it', () => {
  assert.deepEqual(names('import { Add } from "y";'), []);
});

test('tells two modules apart whose names begin alike', () => {
  assert.deepEqual(names('import { Add } from "x";', 'import * as deep from "x/lib";'), ['Add']);
});

test('answers null when the module is taken in any other way', () => {
  for (const line of [
    'import Mark from "x";',
    'import Mark, { Add } from "x";',
    'import * as icons from "x";',
    'export * from "x";',
    'export * as icons from "x";',
    'const icons = import("x");',
    'const icons = import(`x`);',
    'const icons = require("x");',
    'import { "an icon" as Mark } from "x";',
    'import "x";',
  ]) {
    assert.equal(names('import { Close } from "x";', line), null, line);
  }
});
