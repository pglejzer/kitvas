import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { domLibPath, globalNames } from '../../../scripts/browser-globals.ts';
import { BROWSER_GLOBALS } from '../../../src/edit/domain/carry/browser-globals.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';

test('the names of a library are its top-level declared values, sorted, with no repeats', () => {
  const lib =
    'declare var innerWidth: number;\ndeclare function matchMedia(query: string): MediaQueryList;\ninterface Foo {}\n';
  assert.deepEqual(globalNames(lib), ['innerWidth', 'matchMedia']);
  assert.deepEqual(globalNames('declare var X: number;\ndeclare function X(): void;\n'), ['X']);
});

test('the generated list is what the installed DOM library declares', () => {
  const names = globalNames(readFileSync(domLibPath(PLUGIN_ROOT), 'utf8'));
  assert.deepEqual([...BROWSER_GLOBALS].sort(), names);
});
