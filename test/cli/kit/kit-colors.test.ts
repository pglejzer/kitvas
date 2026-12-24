import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { KitColors } from '../../../src/checks/index.ts';
import { createKitCommand, runCli } from '../../../src/cli/index.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { PLUGIN_ROOT, projectKitsDir, workspaceDir } from '../../../src/shared/index.ts';
import { renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { layeredStore, writeText } from '../../kit/helpers/project-kit.ts';

const PLAIN: KitColors = {
  id: 'acme',
  colors: [
    {
      color: '#ffffff',
      role: 'ground',
      count: 12,
      selectors: ['.card'],
      components: ['Card', 'Menu'],
    },
    { color: '#111111', role: 'text', count: 3, selectors: [':root'], components: [] },
  ],
  unread: ['rgb(1 2 3 / var(--o))'],
};

const THEMED: KitColors = {
  ...PLAIN,
  colors: PLAIN.colors.map((one, index) => (index === 0 ? { ...one, value: '#161616' } : one)),
  theme: {
    id: 'dark',
    unswapped: 1,
    unused: [{ color: '#abcdef', role: 'line', at: '.knob', value: '#222222' }],
    stays: [{ component: 'Menu', color: '#ffffff', role: 'ground', element: 'div.menu' }],
    images: ['Card'],
    lowContrast: [{ component: 'Card', element: 'p.meta', ratio: 2.31, text: 'Updated' }],
  },
};

function harness(plain: KitColors = PLAIN) {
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
    scale: () => Promise.reject(new Error('scale is not used here')),
    colors: (_project, id, theme) => {
      asked.push([id, theme]);
      return Promise.resolve(theme === undefined ? plain : THEMED);
    },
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
  const kit = (...argv: string[]) => runCli(['kit', ...argv], [command], io);
  const run = (...argv: string[]) => kit('colors', ...argv);
  return { cwd, out, asked, kit, run };
}

test('`kit colors <id> --theme <theme> --json` answers the colours view of that theme', async () => {
  const { out, asked, run } = harness();
  assert.equal(await run('acme', '--theme', 'dark', '--json'), 0);
  assert.deepEqual(asked, [['acme', 'dark']]);
  assert.deepEqual(JSON.parse(out.at(-1) ?? ''), { ok: true, data: { view: 'colors', ...THEMED } });
});

test('`kit colors <id>` prints one line per colour, then the colours it could not read', async () => {
  const { out, run } = harness();
  assert.equal(await run('acme'), 0);
  const text = out.join('\n');
  assert.match(text, /^ {2}#ffffff {2}ground {2}x12 {2}Card, Menu$/m);
  assert.match(text, /^ {2}#111111 {2}text {4}x3 {3}no example$/m);
  assert.match(text, /rgb\(1 2 3 \/ var\(--o\)\)/);
});

test('`kit colors <id> --theme <theme>` prints the new values and what the theme leaves', async () => {
  const { out, run } = harness();
  assert.equal(await run('acme', '--theme', 'dark'), 0);
  const text = out.join('\n');
  assert.match(text, /^ {2}#ffffff {2}#161616 {2}ground {2}x12 {2}Card, Menu$/m);
  assert.match(text, /Theme "dark": 1 colour\(s\) above have no new value/);
  assert.match(text, /^ {2}#abcdef {2}line {2}\.knob$/m);
  assert.match(text, /^ {2}Menu {2}div\.menu {2}ground {2}#ffffff$/m);
  assert.match(text, /images[^\n]*: Card$/m);
  assert.match(text, /^ {2}Card {2}p\.meta {2}2\.31 {2}Updated$/m);
});

test('a kit with no colours in its styles says so in a sentence', async () => {
  const { out, run } = harness({ id: 'acme', colors: [], unread: [] });
  assert.equal(await run('acme'), 0);
  assert.match(out.join('\n'), /The styles of kit "acme" write no colour/);
});

test('`kit show` calls a theme with colour swaps a proposal for the design system', async () => {
  const { cwd, out, kit } = harness();
  const add = (name: string, text: string): void =>
    writeText(join(cwd, '.kitvas', 'additions', 'tiny', name), text);
  const swaps = [{ color: '#fff', role: 'ground', value: '#161616' }];
  add('tokens.dusk.json', '{}');
  add('colors.dusk.json', JSON.stringify({ schemaVersion: 1, swaps }));
  assert.equal(await kit('show', 'tiny', '--json'), 0);
  const { data } = JSON.parse(out.at(-1) ?? '') as { data: { kit: { proposed: string[] } } };
  assert.deepEqual(data.kit.proposed, ['dusk']);
  await kit('show', 'tiny');
  assert.match(
    out.at(-1) ?? '',
    /^ {2}dusk +Dusk +designed in this project, a proposal for the design system$/m,
  );
});

test('`kit colors` without a kit id is a usage error', async () => {
  const { run } = harness();
  assert.equal(await run('--json'), 2);
});
