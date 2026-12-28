import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { KitScale } from '../../../src/checks/index.ts';
import { createKitCommand, runCli } from '../../../src/cli/index.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { PLUGIN_ROOT, projectKitsDir, workspaceDir } from '../../../src/shared/index.ts';
import { renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { layeredStore } from '../../kit/helpers/project-kit.ts';

const RESULT: KitScale = {
  id: 'acme',
  examples: 6,
  classes: false,
  groups: [
    { group: 'space', has: 1, used: [{ value: '8px', count: 40 }] },
    { group: 'radius', has: 0, used: [{ value: '6px', count: 9 }] },
    { group: 'shadow', has: 0, used: [] },
  ],
  tokens: {
    space: { $type: 'dimension', x1: { $value: { value: 8, unit: 'px' } } },
    radius: { $type: 'dimension', md: { $value: { value: 6, unit: 'px' } } },
  },
};

function harness() {
  const cwd = tempDir();
  mkdirSync(workspaceDir(cwd), { recursive: true });
  const out: string[] = [];
  const asked: (string | undefined)[][] = [];
  const io = {
    out: (text: string) => out.push(text),
    err: (text: string) => out.push(text),
    cwd,
    home: tempDir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  };
  const command = createKitCommand({
    kits: layeredStore(cwd),
    kitWriter: createFolderKitWriter(projectKitsDir(cwd)),
    projectFiles: createProjectFiles,
    render: renderTools,
    verify: () => Promise.reject(new Error('verify is not used here')),
    scan: () => Promise.reject(new Error('scan is not used here')),
    crop: () => Promise.reject(new Error('crop is not used here')),
    previews: () => Promise.reject(new Error('previews is not used here')),
    scale: (_project, id, draft) => {
      asked.push([id, draft]);
      return Promise.resolve(RESULT);
    },
    colors: () => Promise.reject(new Error('colors is not used here')),
    compiler: {
      compile: () => Promise.reject(new Error('compile is not used here')),
      describe: () => Promise.resolve(undefined),
      vue: () => undefined,
      vueFolder: () => Promise.resolve(undefined),
      sheetFile: (_project, specifier) => specifier,
    },
    packageFacts: { read: () => Promise.reject(new Error('the facts are not used here')) },
    root: () => Promise.resolve(undefined),
    draw: () => Promise.resolve(undefined),
  });
  const run = (...argv: string[]) => runCli(['kit', 'scale', ...argv], [command], io);
  return { out, asked, run };
}

test('`kit scale <id> --json` answers the scale view with the draft it was given', async () => {
  const { out, asked, run } = harness();
  assert.equal(await run('acme', '--draft', 'shop', '--json'), 0);
  assert.deepEqual(asked, [['acme', 'shop']]);
  assert.deepEqual(JSON.parse(out.at(-1) ?? ''), { ok: true, data: { view: 'scale', ...RESULT } });
});

test('`kit scale <id>` says per group what the kit has, what is used and what is proposed', async () => {
  const { out, asked, run } = harness();
  assert.equal(await run('acme'), 0);
  assert.deepEqual(asked, [['acme', undefined]]);
  const text = out.join('\n');
  assert.match(text, /space: the kit has 1 token\(s\)\. Used: 8px x40/);
  assert.match(text, /shadow: the kit has 0 token\(s\)\. Used: no value used often enough/);
  assert.match(text, /space\.x1 {2}8px/);
  assert.match(text, /radius\.md {2}6px/);
});

test('`kit scale` without a kit id is a usage error', async () => {
  const { run } = harness();
  assert.equal(await run('--json'), 2);
});
