import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { type FlowsFile, readFlows, workspaceDir, writeFlows } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const EMPTY: FlowsFile = { schemaVersion: 1, flows: [] };

test('readFlows answers an empty list for a missing or broken file', () => {
  const cwd = tempDir();
  assert.deepEqual(readFlows(cwd), EMPTY);
  mkdirSync(workspaceDir(cwd), { recursive: true });
  writeFileSync(join(workspaceDir(cwd), 'flows.json'), '{ nope');
  assert.deepEqual(readFlows(cwd), EMPTY);
  writeFileSync(
    join(workspaceDir(cwd), 'flows.json'),
    '{"schemaVersion":1,"flows":[{"id":"Bad Id"}]}',
  );
  assert.deepEqual(readFlows(cwd), EMPTY);
});

test('writeFlows then readFlows round-trips', () => {
  const cwd = tempDir();
  const file: FlowsFile = {
    schemaVersion: 1,
    flows: [
      { id: 'onboarding', name: 'Onboarding', start: { draft: 'sign-up' } },
      { id: 'checkout', name: 'Checkout', start: { draft: 'cart', state: 'empty' } },
    ],
  };
  writeFlows(cwd, file);
  assert.deepEqual(readFlows(cwd), file);
});
