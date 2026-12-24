import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { createFileFixLog } from '../../../src/checks/adapters/fixes/file-fix-log.ts';
import type { Fix } from '../../../src/checks/domain/fixes/fix.ts';
import { FIX_LOG_FILE, FIX_LOG_MAX, FixSchema } from '../../../src/checks/domain/fixes/fix.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

function fix(n: number): Fix {
  return {
    at: '2026-12-01T10:00:00.000Z',
    kind: 'check',
    place: 'drafts/home/v1',
    kit: 'kitvas-ui',
    source: 'builtin',
    rule: 'ds/raw-color',
    component: null,
    detail: null,
    file: `src/scss/f${n}.scss`,
    lines: ['-a', '+b'],
  };
}

function logLines(workspace: string): string[] {
  return readFileSync(join(workspace, FIX_LOG_FILE), 'utf8')
    .split('\n')
    .filter((l) => l !== '');
}

test('a fix is one line of JSON', () => {
  const workspace = tempDir('fixlog-');
  createFileFixLog(workspace).append([fix(1)]);
  const lines = logLines(workspace);
  assert.equal(lines.length, 1);
  assert.deepEqual(FixSchema.parse(JSON.parse(lines[0] ?? '')), fix(1));
});

test('nothing to append writes no file', () => {
  const workspace = tempDir('fixlog-');
  createFileFixLog(workspace).append([]);
  assert.equal(existsSync(join(workspace, FIX_LOG_FILE)), false);
});

test('a log that is a link is refused, and nothing is appended', () => {
  const workspace = join(tempDir('fixlog-'), '.kitvas');
  mkdirSync(workspace);
  const elsewhere = tempDir('fixlog-');
  symlinkSync(elsewhere, join(workspace, FIX_LOG_FILE), 'junction');
  assert.throws(
    () => createFileFixLog(workspace).append([fix(1)]),
    (error: unknown) => error instanceof KitvasError && error.code === 'WORKSPACE_LINK',
  );
  assert.deepEqual(readdirSync(elsewhere), []);
});

test('the log keeps the newest 5000', () => {
  const workspace = tempDir('fixlog-');
  const log = createFileFixLog(workspace);
  log.append(Array.from({ length: FIX_LOG_MAX }, (_, i) => fix(i + 1)));
  log.append([fix(FIX_LOG_MAX + 1), fix(FIX_LOG_MAX + 2), fix(FIX_LOG_MAX + 3)]);
  const lines = logLines(workspace);
  assert.equal(lines.length, FIX_LOG_MAX);
  assert.equal(FixSchema.parse(JSON.parse(lines[0] ?? '')).file, 'src/scss/f4.scss');
});
