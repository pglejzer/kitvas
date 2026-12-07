import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { VERIFY_FILE, type VerifyFile } from '../../../src/checks/index.ts';
import { loadKit } from '../../../src/kit/index.ts';
import { catalogDir } from '../../../src/shared/index.ts';
import { pageRoutes } from '../../../src/studio/pages/routes.ts';
import { tempDrafts } from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { t } from '../../helpers/translate.ts';

function builtinPage(project: string): string {
  const routes = pageRoutes({
    drafts: tempDrafts().store,
    kits: builtinKits(),
    project,
    t,
    skin: '/* skin */',
    frame: { port: 5001, key: 'k3y' },
    version: '1.2.0',
    projectKit: () => 'kitvas-ui',
  });
  const route = routes.find((candidate) => candidate.id === 'kit');
  assert.ok(route);
  return route.handle({
    params: { id: 'kitvas-ui' },
    headers: {},
    query: new URLSearchParams(),
    host: '127.0.0.1:5000',
    nonce: 'N0nce',
  }) as unknown as string;
}

function writeVerify(project: string, overrides: Partial<VerifyFile>): void {
  const dir = catalogDir(project, 'kitvas-ui');
  mkdirSync(dir, { recursive: true });
  const file: VerifyFile = {
    schemaVersion: 1,
    kit: 'kitvas-ui',
    hash: loadKit(builtinKits(), 'kitvas-ui').hash,
    at: '2026-11-23T10:15:00.000Z',
    valid: true,
    steps: {
      schema: 'passed',
      imports: 'passed',
      types: 'passed',
      render: 'passed',
      tokens: 'passed',
    },
    issues: [],
    notes: [],
    ...overrides,
  };
  writeFileSync(join(dir, VERIFY_FILE), JSON.stringify(file));
}

test('the page names the source and says the kit was never verified', () => {
  const text = builtinPage(tempDir('kitvas-project-'));
  assert.ok(text.includes('<span class="kit-lead-line" data-kit-source>Built in</span>'));
  assert.ok(
    text.includes(
      '<span class="kit-lead-line k-quiet" data-verify="never">Not verified yet. Run this command to verify it.</span>',
    ),
  );
  assert.ok(
    text.includes(
      '<div class="kit-cmd"><div class="k-cmd"><code>node &lt;plugin folder&gt;/scripts/kitvas.ts kit verify kitvas-ui</code>',
    ),
  );
  assert.ok(!text.includes('&quot;kitvas kit verify'), 'the command is a box, not a quoted phrase');
});

test('a passed verification shows its date', () => {
  const project = tempDir('kitvas-project-');
  writeVerify(project, {});
  assert.ok(
    builtinPage(project).includes(
      '<span class="kit-lead-line k-quiet" data-verify="passed">Verified on 2026-11-23.</span>',
    ),
  );
  assert.ok(!builtinPage(project).includes('class="kit-cmd"'), 'a passed kit needs no command');
});

test('a failed verification shows the count and each problem in words', () => {
  const project = tempDir('kitvas-project-');
  writeVerify(project, {
    valid: false,
    steps: {
      schema: 'passed',
      imports: 'passed',
      types: 'passed',
      render: 'failed',
      tokens: 'skipped',
    },
    issues: [
      {
        step: 'render',
        path: 'components.0.examples.0',
        key: 'kitIssue.exampleNotShown',
        params: { key: 'Button.1' },
      },
    ],
  });
  const text = builtinPage(project);
  assert.ok(
    text.includes(
      '<span class="kit-lead-line k-fix" data-verify="failed">Verification found 1 problem(s).',
    ),
  );
  assert.ok(
    text.includes(
      '<li data-verify-step="render">Example Button.1 did not render. <code>components.0.examples.0</code></li>',
    ),
  );
});

test('a verification made for another hash is stale', () => {
  const project = tempDir('kitvas-project-');
  writeVerify(project, { hash: 'old' });
  assert.ok(
    builtinPage(project).includes('data-verify="stale">The kit changed since it was verified.'),
  );
});

test('a verify file that is not valid JSON counts as never verified', () => {
  const project = tempDir('kitvas-project-');
  const dir = catalogDir(project, 'kitvas-ui');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, VERIFY_FILE), '{not json');
  assert.ok(builtinPage(project).includes('data-verify="never"'));
});
