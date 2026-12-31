import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  blockingFailures,
  refuseFailedKit,
  VERIFY_FILE,
  type VerifyFile,
} from '../../src/checks/index.ts';
import type { LoadedKit } from '../../src/kit/index.ts';
import { catalogDir, KitvasError } from '../../src/shared/index.ts';
import { t } from '../helpers/translate.ts';

const verifyFile = (hash: string, failed: (keyof VerifyFile['steps'])[]): string => {
  const steps: VerifyFile['steps'] = {
    schema: 'passed',
    imports: 'passed',
    types: 'passed',
    render: 'passed',
    tokens: 'passed',
  };
  for (const step of failed) steps[step] = 'failed';
  const file: VerifyFile = {
    schemaVersion: 1,
    kit: 'acme',
    hash,
    at: '2026-11-23T10:00:00.000Z',
    valid: failed.length === 0,
    steps,
    issues: [],
    notes: [],
  };
  return JSON.stringify(file);
};

/** A kit kept in `workspace` and made from a project elsewhere; built in without a workspace. */
const kitOf = (workspace: string | undefined, hash = 'h1'): LoadedKit => {
  const kit = { id: 'acme' } as LoadedKit['kit'];
  return {
    kit,
    dir: '/kits/acme',
    tokens: [],
    issues: [],
    hash,
    project: workspace && join(workspace, '..', 'design-system'),
    workspace,
    cssVarMap: {},
    additions: [],
    additionsDir: undefined,
    entry: '/kits/acme/generated/kit.ts',
    themes: { default: 'default', list: [] },
    themeTokens: {},
    projectThemes: [],
    addedTokens: [],
    swaps: {},
  };
};

test('only schema, imports and types block, and only for the same kit data', () => {
  assert.deepEqual(blockingFailures(undefined, 'h1'), []);
  assert.deepEqual(blockingFailures('not json', 'h1'), []);
  assert.deepEqual(blockingFailures(verifyFile('h1', []), 'h1'), []);
  assert.deepEqual(blockingFailures(verifyFile('h1', ['render', 'tokens']), 'h1'), []);
  assert.deepEqual(blockingFailures(verifyFile('h1', ['imports', 'types', 'render']), 'h1'), [
    'imports',
    'types',
  ]);
  // The kit changed since it was verified: the old answer says nothing about it.
  assert.deepEqual(blockingFailures(verifyFile('h0', ['schema']), 'h1'), []);
});

test('a project kit with a failed blocking step is refused, built-in kits are never read', () => {
  const workspace = join('/work', 'shop');
  const file = join(catalogDir(workspace, 'acme'), VERIFY_FILE);
  const read: string[] = [];
  const reader =
    (text: string | undefined) =>
    (path: string): string | undefined => {
      read.push(path);
      return text;
    };

  refuseFailedKit(reader(verifyFile('h1', ['types'])), kitOf(undefined));
  assert.deepEqual(read, []);

  refuseFailedKit(reader(undefined), kitOf(workspace));
  refuseFailedKit(reader(verifyFile('h1', ['tokens'])), kitOf(workspace));
  assert.deepEqual(read, [file, file]);

  assert.throws(
    () => refuseFailedKit(reader(verifyFile('h1', ['schema', 'types'])), kitOf(workspace)),
    (error: unknown) =>
      error instanceof KitvasError &&
      error.code === 'KIT_VERIFY_FAILED' &&
      error.params.id === 'acme' &&
      error.params.steps === 'schema, types',
  );
});

test('the refusal names the command that checks the kit again', () => {
  const words = t('error.KIT_VERIFY_FAILED', { id: 'acme', steps: 'types' });
  assert.match(words, /failed types in its last check/);
  assert.match(words, /"kitvas kit verify acme"/);
});
