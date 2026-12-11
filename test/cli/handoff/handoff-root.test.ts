import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, parse, relative } from 'node:path';
import { test } from 'node:test';
import {
  type CodeBrief,
  listProject,
  PROBE_IDS,
  type WriteSet,
} from '../../../src/handoff/index.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { handoffCli } from '../../helpers/handoff/handoff-cli.ts';
import { tempDir } from '../../helpers/tmp.ts';

const APP_A = join(PLUGIN_ROOT, 'test', 'fixtures', 'handoff', 'app-a');

type Seen = {
  write: WriteSet;
  base: string;
  root?: { path: string; here: string };
  fresh?: string;
};

function fakeBrief(write: WriteSet): CodeBrief {
  return {
    schemaVersion: 1,
    slug: 'shop',
    version: 1,
    kind: 'screen',
    kit: 'tiny',
    draft: { layout: null, sections: [], data: [], images: [], shots: [] },
    components: [],
    tokens: [],
    write,
    target: 't',
    rules: 'r',
    report: 'f',
    decisions: [],
  };
}

/** The command with a brief writer that only remembers what it was asked. */
function briefCli() {
  const seen: Seen[] = [];
  const h = handoffCli({
    brief(_project, _drafts, input) {
      seen.push(input);
      return { brief: fakeBrief(input.write), dir: 'somewhere', listed: true };
    },
  });
  return { h, seen };
}

/** A project folder of its own, outside the folder kitvas runs in, with a space in its name. */
function otherProject(): string {
  const folder = join(tempDir(), 'my project');
  mkdirSync(folder);
  return folder;
}

test('env answers the asked programs through the port and refuses a bad or a 21st id', async () => {
  const h = handoffCli({
    probes: {
      find: (id) => (id === 'node' ? '/usr/bin/node' : undefined),
      run: async () => ({ code: 0, output: 'v24.11.0' }),
    },
  });
  assert.equal(await h.run('handoff', 'env', '--only', 'node,ruby', '--json'), 0);
  const runtimes = h.data().runtimes as { id: string; found: boolean }[];
  assert.deepEqual(
    runtimes.map((runtime) => [runtime.id, runtime.found]),
    [
      ['node', true],
      ['ruby', false],
    ],
  );
  assert.equal(await h.run('handoff', 'env', '--only', 'Node', '--json'), 69);
  assert.equal(h.failure().code, 'HANDOFF_INVALID');
  const many = Array.from({ length: 21 }, (_, index) => `tool${index}`).join(',');
  assert.equal(await h.run('handoff', 'env', '--only', many, '--json'), 69);
  assert.equal(await h.run('handoff', 'env', '--json'), 0);
  assert.equal((h.data().runtimes as unknown[]).length, PROBE_IDS.length);
  assert.equal(await h.run('handoff', 'env'), 0);
  assert.ok((h.out.at(-1) ?? '').includes('Not found:'));
});

test('target --root reads a project outside the folder kitvas runs in, by absolute path and by one from it', async () => {
  const h = handoffCli();
  const other = otherProject();
  writeFileSync(join(other, 'package.json'), '{"name":"other","scripts":{"build":"x"}}');
  assert.equal(await h.run('handoff', 'target', '--root', other, '--json'), 0);
  const packages = h.data().packages as { path: string }[];
  assert.ok(packages.some((pack) => pack.path === 'package.json'));
  assert.equal(await h.run('handoff', 'target', '--root', relative(h.cwd, other), '--json'), 0);
  assert.ok((h.data().packages as unknown[]).length >= 1);
  assert.equal(await h.run('handoff', 'target', '--json'), 0);
  assert.equal((h.data().packages as unknown[]).length, 0);
});

test("a root that is the filesystem's root or the home folder is HANDOFF_OUTSIDE", async () => {
  const h = handoffCli();
  for (const root of [parse(h.cwd).root, h.home]) {
    assert.equal(await h.run('handoff', 'target', '--root', root, '--json'), 70, root);
    assert.equal(h.failure().code, 'HANDOFF_OUTSIDE');
  }
  assert.equal(await h.run('handoff', 'target', '--root', '  ', '--json'), 69);
});

test('--to that leaves the root is HANDOFF_OUTSIDE, and --in is held to the root', async () => {
  const { h, seen } = briefCli();
  const other = otherProject();
  mkdirSync(join(other, 'src'));
  for (const to of ['../x', '/etc']) {
    const code = await h.run('handoff', 'brief', 'shop', '--root', other, '--to', to, '--json');
    assert.equal(code, 70, to);
  }
  assert.equal(
    await h.run('handoff', 'target', '--root', other, '--in', '../elsewhere', '--json'),
    70,
  );
  assert.equal(await h.run('handoff', 'target', '--root', other, '--in', 'src', '--json'), 0);
  assert.equal(h.data().base, 'src');
  assert.equal(seen.length, 0);
});

test('brief --root hands the brief writer the root and the folder kitvas runs in', async () => {
  const { h, seen } = briefCli();
  const other = otherProject();
  assert.equal(
    await h.run('handoff', 'brief', 'shop', '--root', other, '--to', 'src/pages', '--json'),
    0,
  );
  assert.equal(seen[0]?.root?.path, other);
  assert.equal(seen[0]?.root?.here, h.cwd.replace(/\\/g, '/'));
  assert.equal(seen[0]?.fresh, undefined);
  assert.deepEqual(seen[0]?.write, { to: 'src/pages', scope: 'new', files: [] });
});

test('changes reads the root from target.json', async () => {
  const h = handoffCli();
  const other = otherProject();
  const code = (name: string, value: unknown) =>
    h.store.writeText('shop', `v1/handoff/code/${name}`, JSON.stringify(value));
  const write = { to: 'src', scope: 'new', files: [] } as const;
  code('brief.json', fakeBrief({ ...write, files: [] }));
  code('target.json', { base: '', root: ['package.json'], projectRoot: other });
  code('before.json', listProject({ files: createProjectFiles(other) }, { base: '' }));
  mkdirSync(join(other, 'src'));
  writeFileSync(join(other, 'src', 'Shop.tsx'), 'export const Shop = 1;');
  assert.equal(await h.run('handoff', 'changes', 'shop', '--json'), 0);
  assert.deepEqual(h.data().inside, ['src/Shop.tsx']);
});

test('without --root every brief is as it was', async () => {
  const { h, seen } = briefCli();
  assert.equal(await h.run('handoff', 'brief', 'shop', '--to', 'src/pages', '--json'), 0);
  assert.equal('root' in (seen[0] ?? {}), false);
  assert.equal('fresh' in (seen[0] ?? {}), false);
});

test('target --root --new on a missing folder answers new, and a space in the name works', async () => {
  const h = handoffCli();
  const folder = join(tempDir(), 'new site');
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--new', '--json'), 0);
  assert.deepEqual(h.data(), { view: 'new', root: folder, state: 'new', starter: [] });
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--new'), 0);
  assert.ok((h.out.at(-1) ?? '').includes('not there yet'));
});

test('on an empty folder answers empty, also with empty subfolders', async () => {
  const h = handoffCli();
  const folder = join(tempDir(), 'new site');
  mkdirSync(join(folder, 'a', 'b'), { recursive: true });
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--new', '--json'), 0);
  assert.equal(h.data().state, 'empty');
});

test('on a folder with one dot file is HANDOFF_NOT_EMPTY and names it; so is a file', async () => {
  const h = handoffCli();
  const folder = join(tempDir(), 'new site');
  mkdirSync(folder);
  writeFileSync(join(folder, '.editorconfig'), 'x');
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--new', '--json'), 72);
  assert.equal(h.failure().code, 'HANDOFF_NOT_EMPTY');
  assert.ok(h.failure().message.includes('.editorconfig'));
  const file = join(tempDir(), 'a file');
  writeFileSync(file, 'x');
  assert.equal(await h.run('handoff', 'target', '--root', file, '--new', '--json'), 72);
  assert.ok(h.failure().message.includes('a file'));
});

test('on a folder holding only a .git folder, as a fresh clone of an empty repository, answers empty', async () => {
  const h = handoffCli();
  const folder = join(tempDir(), 'new site');
  mkdirSync(join(folder, '.git', 'refs'), { recursive: true });
  writeFileSync(join(folder, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--new', '--json'), 0);
  assert.equal(h.data().state, 'empty');
});

test('a .git folder beside another file is HANDOFF_NOT_EMPTY and names the other file only', async () => {
  const h = handoffCli();
  const folder = join(tempDir(), 'new site');
  mkdirSync(join(folder, '.git', 'refs'), { recursive: true });
  writeFileSync(join(folder, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(folder, 'index.html'), 'x');
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--new', '--json'), 72);
  assert.equal(h.failure().code, 'HANDOFF_NOT_EMPTY');
  assert.ok(h.failure().message.includes('index.html'));
  assert.equal(h.failure().message.includes('.git'), false);
});

/** A fresh clone of a repository: a `.git` folder and these files. */
function clone(files: Record<string, string | Uint8Array>): string {
  const folder = join(tempDir(), 'new site');
  mkdirSync(join(folder, '.git'), { recursive: true });
  writeFileSync(join(folder, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

test('a folder holding only starter files of a new repository answers starter and lists them', async () => {
  const h = handoffCli();
  const folder = clone({ 'Readme.md': 'x', 'License.txt': 'x', '.gitignore': 'x' });
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--new', '--json'), 0);
  assert.deepEqual(h.data(), {
    view: 'new',
    root: folder,
    state: 'starter',
    starter: ['.gitignore', 'License.txt', 'Readme.md'],
  });
});

test('a starter name in a subfolder, or another file beside starter files, is still HANDOFF_NOT_EMPTY and names only that file', async () => {
  const h = handoffCli();
  const nested = clone({ 'docs/README.md': 'x' });
  assert.equal(await h.run('handoff', 'target', '--root', nested, '--new', '--json'), 72);
  assert.ok(h.failure().message.includes('docs/README.md'));
  const beside = clone({ 'README.md': 'x', 'index.html': 'x' });
  assert.equal(await h.run('handoff', 'target', '--root', beside, '--new', '--json'), 72);
  assert.ok(h.failure().message.includes('index.html'));
  assert.equal(h.failure().message.includes('README.md'), false);
});

test('--aside on a folder with another file is HANDOFF_NOT_EMPTY and moves nothing', async () => {
  const h = handoffCli();
  const folder = clone({ 'README.md': 'x', 'index.html': 'x' });
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--aside', '--json'), 72);
  assert.ok(existsSync(join(folder, 'README.md')));
});

test('--aside puts the starter files aside, and the folder is empty for the generator', async () => {
  const h = handoffCli();
  const folder = clone({ 'README.md': 'x', LICENSE: 'x' });
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--aside', '--json'), 0);
  assert.deepEqual(h.data().aside, ['LICENSE', 'README.md']);
  assert.equal(existsSync(join(folder, 'README.md')), false);
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--new', '--json'), 0);
  assert.equal(h.data().state, 'empty');
});

test("--back brings them back: the person's README and licence replace the generator's, and .gitignore gains the lines it lacked", async () => {
  const h = handoffCli();
  const mine = Buffer.from('# Mine\r\nzażółć\r\n');
  const folder = clone({
    'README.md': mine,
    LICENSE: 'MIT',
    '.gitignore': 'node_modules\r\n.env.local\r\n',
  });
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--aside', '--json'), 0);
  writeFileSync(join(folder, 'README.md'), 'generated');
  writeFileSync(join(folder, '.gitignore'), 'node_modules\n.next');
  assert.equal(await h.run('handoff', 'target', '--root', folder, '--back', '--json'), 0);
  assert.deepEqual(readFileSync(join(folder, 'README.md')), mine);
  assert.equal(readFileSync(join(folder, 'LICENSE'), 'utf8'), 'MIT');
  assert.equal(
    readFileSync(join(folder, '.gitignore'), 'utf8'),
    'node_modules\n.next\n.env.local\n',
  );
  assert.deepEqual(h.data().replaced, ['README.md']);
  assert.deepEqual(h.data().merged, ['.gitignore']);
  assert.deepEqual(h.data().back, ['.gitignore', 'LICENSE', 'README.md']);

  const failed = clone({ 'README.md': mine, LICENSE: 'MIT', '.gitignore': 'a\n' });
  assert.equal(await h.run('handoff', 'target', '--root', failed, '--aside', '--json'), 0);
  assert.equal(await h.run('handoff', 'target', '--root', failed, '--back', '--json'), 0);
  assert.deepEqual(h.data().replaced, []);
  assert.deepEqual(h.data().merged, []);
  assert.deepEqual(h.data().back, ['.gitignore', 'LICENSE', 'README.md']);
  assert.deepEqual(readFileSync(join(failed, 'README.md')), mine);
  assert.equal(readFileSync(join(failed, '.gitignore'), 'utf8'), 'a\n');
});

test('--aside again before --back is HANDOFF_ASIDE_BUSY naming the first folder, and so is --back with another root', async () => {
  const h = handoffCli();
  const first = clone({ 'README.md': 'x' });
  const second = clone({ 'README.md': 'y' });
  assert.equal(await h.run('handoff', 'target', '--root', first, '--aside', '--json'), 0);
  assert.equal(await h.run('handoff', 'target', '--root', second, '--aside', '--json'), 79);
  assert.equal(h.failure().code, 'HANDOFF_ASIDE_BUSY');
  assert.ok(h.failure().message.includes(first));
  assert.equal(readFileSync(join(second, 'README.md'), 'utf8'), 'y');
  assert.equal(await h.run('handoff', 'target', '--root', second, '--back', '--json'), 79);
  assert.equal(await h.run('handoff', 'target', '--root', first, '--back', '--json'), 0);
  assert.equal(readFileSync(join(first, 'README.md'), 'utf8'), 'x');
});

test('--back with nothing aside answers that nothing was aside', async () => {
  const h = handoffCli();
  assert.equal(await h.run('handoff', 'target', '--root', clone({}), '--back', '--json'), 0);
  assert.deepEqual(h.data().back, []);
});

test('--aside and --back without --root are USAGE', async () => {
  const h = handoffCli();
  for (const flag of ['--aside', '--back']) {
    assert.notEqual(await h.run('handoff', 'target', flag, '--json'), 0);
    assert.equal(h.failure().code, 'USAGE');
  }
});

test('on the folder kitvas runs in is HANDOFF_NOT_EMPTY, and --new without --root is USAGE', async () => {
  const h = handoffCli();
  assert.equal(await h.run('handoff', 'target', '--root', h.cwd, '--new', '--json'), 72);
  assert.equal(h.failure().code, 'HANDOFF_NOT_EMPTY');
  assert.notEqual(await h.run('handoff', 'target', '--new', '--json'), 0);
  assert.equal(h.failure().code, 'USAGE');
});

test('brief --fresh passes the stack as said, and makes the scope open unless --scope says another', async () => {
  const { h, seen } = briefCli();
  const other = otherProject();
  const base = ['handoff', 'brief', 'shop', '--root', other, '--to', 'site'];
  assert.equal(await h.run(...base, '--fresh', '  Astro landing page ', '--json'), 0);
  assert.equal(seen[0]?.fresh, 'Astro landing page');
  assert.equal(seen[0]?.write.scope, 'open');
  assert.equal(await h.run(...base, '--fresh', 'Astro', '--scope', 'new', '--json'), 0);
  assert.equal(seen[1]?.write.scope, 'new');
  assert.equal(await h.run(...base, '--json'), 0);
  assert.equal('fresh' in (seen[2] ?? {}), false);
  assert.equal(seen[2]?.write.scope, 'new');
});

test('--fresh without --root is USAGE; empty, 81-character or two-line words are HANDOFF_INVALID', async () => {
  const { h } = briefCli();
  const other = otherProject();
  assert.notEqual(
    await h.run('handoff', 'brief', 'shop', '--to', 'x', '--fresh', 'Astro', '--json'),
    0,
  );
  assert.equal(h.failure().code, 'USAGE');
  for (const words of ['   ', 'a'.repeat(81), 'Astro\nSvelte']) {
    const code = await h.run(
      ...['handoff', 'brief', 'shop', '--root', other, '--to', 'x', '--fresh', words, '--json'],
    );
    assert.equal(code, 69, JSON.stringify(words));
    assert.equal(h.failure().code, 'HANDOFF_INVALID');
  }
  assert.equal(
    await h.run(
      ...['handoff', 'brief', 'shop', '--root', other, '--to', 'x', '--fresh', 'a'.repeat(80)],
      '--json',
    ),
    0,
  );
});

test('sent puts root and created in from the brief, list names them, and a result that carries either is refused', async () => {
  const h = handoffCli();
  const other = otherProject();
  h.store.writeText(
    'shop',
    'v1/handoff/code/brief.json',
    JSON.stringify({ root: other, project: { fresh: true, stack: 'Astro landing' } }),
  );
  const result = {
    target: 'code',
    version: 1,
    state: 'done',
    to: 'site',
    scope: 'open',
    files: ['site/src/pages/index.astro'],
    outside: [],
    scripts: [],
    look: null,
  };
  const file = join(h.cwd, 'result.json');
  writeFileSync(file, JSON.stringify(result));
  assert.equal(await h.run('handoff', 'sent', 'shop', '--result', 'result.json', '--json'), 0);
  const send = h.data().send as { root?: string; created?: { stack: string } };
  assert.equal(send.root, other);
  assert.deepEqual(send.created, { stack: 'Astro landing' });
  assert.equal(await h.run('handoff', 'list', 'shop'), 0);
  assert.ok((h.out.at(-1) ?? '').includes(`new project (Astro landing) in ${other}`));

  for (const extra of [{ root: other }, { created: { stack: 'x' } }]) {
    writeFileSync(file, JSON.stringify({ ...result, ...extra }));
    assert.equal(await h.run('handoff', 'sent', 'shop', '--result', 'result.json', '--json'), 69);
  }
});

test('a send of a brief with no root has neither key', async () => {
  const h = handoffCli();
  h.store.writeText(
    'shop',
    'v1/handoff/code/brief.json',
    JSON.stringify(fakeBrief({ to: '', scope: 'new', files: [] })),
  );
  const result = {
    target: 'code',
    version: 1,
    state: 'done',
    to: 'src',
    scope: 'new',
    files: [],
    outside: [],
    scripts: [],
    look: null,
  };
  writeFileSync(join(h.cwd, 'result.json'), JSON.stringify(result));
  assert.equal(await h.run('handoff', 'sent', 'shop', '--result', 'result.json', '--json'), 0);
  const send = h.data().send as Record<string, unknown>;
  assert.equal('root' in send, false);
  assert.equal('created' in send, false);
});

test('target facts of a copied fixture project are read at --root as at the folder itself', async () => {
  const h = handoffCli();
  h.copyProject(APP_A);
  assert.equal(await h.run('handoff', 'target', '--json'), 0);
  const here = h.data().root;
  assert.equal(await h.run('handoff', 'target', '--root', h.cwd, '--json'), 0);
  assert.deepEqual(h.data().root, here);
});
