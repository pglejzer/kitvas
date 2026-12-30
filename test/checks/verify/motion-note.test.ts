// `kit verify` compares stills, so it says when the pages a kit was learned from move and no style
// sheet of the kit does.

import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { type VerifyDeps, type VerifyFile, verifyKit } from '../../../src/checks/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { createLayeredKitStore } from '../../../src/kit/adapters/layered-store.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { projectKitsDir } from '../../../src/shared/index.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import { fixtureProject, removeFixture } from '../../helpers/kit/projects.ts';
import { fakeBrowser, fakeBundler, fakeChecker, fakeStyles } from './support.ts';

const NOTE = 'kits.verify.noMotion';
const MOVES = [{ value: 'transform 0.3s ease', count: 10 }];

/** The written fixture kit, scanned from a page whose facts hold `motion` (absent: an older scan). */
async function verify(motion: unknown, css = ''): Promise<VerifyFile> {
  const { dir, kitId } = fixtureProject('acme-written');
  try {
    const kit = join(projectKitsDir(dir), kitId);
    const scan = join(kit, 'source', 'web', '1-1280');
    mkdirSync(join(scan, 'crops'), { recursive: true });
    writeFileSync(join(scan, 'facts.json'), JSON.stringify({ motion }, null, 2));
    for (const crop of ['button-0.png', 'card-0.png']) writeFileSync(join(scan, 'crops', crop), '');
    appendFileSync(join(kit, 'components', 'Button.module.css'), css);
    const deps: VerifyDeps = {
      kits: createLayeredKitStore(builtinKits(), {
        dir,
        store: createFolderKitStore(projectKitsDir(dir)),
      }),
      kitWriter: createFolderKitWriter(projectKitsDir(dir)),
      projectFiles: (project) => createProjectFiles(project),
      projectStyles: fakeStyles().styles,
      render: {
        bundler: fakeBundler(),
        styles: { compile: async () => ({ css: '', errors: [] }), dispose: async () => {} },
        fs: createNodeBuildFs(),
        runtimeFiles: [],
        utility: {
          build: async () => ({ css: '', unknown: [], errors: [], files: [] }),
          dispose: async () => {},
        },
      },
      types: fakeChecker(),
      browser: fakeBrowser(),
      pages: 1,
      now: () => new Date('2026-11-23T10:00:00.000Z'),
    };
    const file = await verifyKit(deps, kitId, dir);
    assert.equal(file.steps.schema, 'passed', JSON.stringify(file.issues));
    return file;
  } finally {
    removeFixture(dir);
  }
}

test('a kit of pages that move, with no motion in its sheets, is told so', async () => {
  assert.ok((await verify(MOVES)).notes.includes(NOTE));
});

test('a kit with a transition or an animation gets no note on motion', async () => {
  for (const css of [
    '\n.more { transition: opacity 0.3s ease; }\n',
    '\n.more { animation-name: fade; }\n',
  ]) {
    assert.ok(!(await verify(MOVES, css)).notes.includes(NOTE), css);
  }
});

test('pages that do not move, or were scanned before motion was read, give no note', async () => {
  for (const motion of [[], undefined]) {
    assert.ok(!(await verify(motion)).notes.includes(NOTE));
  }
});
