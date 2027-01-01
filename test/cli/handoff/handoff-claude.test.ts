import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { workspaceDir } from '../../../src/shared/index.ts';
import { renderTools, writeShopSections } from '../../helpers/draft/render.ts';
import { handoffCli } from '../../helpers/handoff/handoff-cli.ts';

const URL_UP = 'https://claude.ai/artifact/CVrJgPb7';

/** The command over the real render tools, on a draft that builds. */
function setup() {
  const h = handoffCli({ render: () => renderTools() });
  writeShopSections(join(workspaceDir(h.cwd), 'drafts', 'shop'));
  return h;
}

test('claude writes the package and answers as data and as lines; sent and list keep it', async () => {
  const h = setup();
  assert.equal(await h.run('handoff', 'claude', 'shop', '--about', 'A shop.', '--json'), 0);
  const data = h.data();
  assert.equal(data.view, 'claude');
  assert.equal(data.version, 1);
  assert.equal(data.earlier, null);
  assert.ok(existsSync(join(String(data.dir), 'index.html')));

  writeFileSync(
    join(h.cwd, 'result.json'),
    JSON.stringify({
      target: 'claude',
      version: 1,
      state: 'sent',
      page: { id: '5d1bbc69-dae9-4a28-94c0-8aa0634089f7', url: URL_UP, version: null },
    }),
  );
  assert.equal(await h.run('handoff', 'sent', 'shop', '--result', 'result.json'), 0);
  assert.match(h.out.at(-1) ?? '', /claude send of "shop" version 1 as sent/);
  assert.equal(await h.run('handoff', 'list', 'shop'), 0);
  assert.ok((h.out.at(-1) ?? '').includes(URL_UP));

  assert.equal(await h.run('handoff', 'claude', 'shop'), 0);
  const lines = h.out.at(-1) ?? '';
  assert.match(lines, /Page of "shop" version 1 for claude\.ai: 3 files/);
  assert.match(lines, /Checks: none/);
  assert.ok(lines.includes(URL_UP), 'the page that is up');
});

test('claude on a draft that is not there is DRAFT_NOT_FOUND', async () => {
  const h = setup();
  assert.notEqual(await h.run('handoff', 'claude', 'nope', '--json'), 0);
  assert.equal(h.failure().code, 'DRAFT_NOT_FOUND');
});
