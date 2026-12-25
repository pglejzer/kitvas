// `kit verify` of a `code` kit that runs its package's own code: its tokens follow the package's
// custom properties, so the step `tokens` holds each to what the page reads. The disk is real; the
// bundler, the type checker and the browser are fakes.

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { type InspectReport, verifyKit } from '../../../../src/checks/index.ts';
import { createFolderKitWriter } from '../../../../src/kit/adapters/folder-writer.ts';
import { createProjectFiles } from '../../../../src/kit/adapters/project-files.ts';
import { createNodeBuildFs } from '../../../../src/render/adapters/node-build-fs.ts';
import { projectKitsDir } from '../../../../src/shared/index.ts';
import { fixtureProject, removeFixture } from '../../../helpers/kit/projects.ts';
import { layeredStore, writeText } from '../../../kit/helpers/project-kit.ts';
import { componentsOf, fakeBrowser, fakeBundler, fakeChecker, fakeStyles } from '../support.ts';

/** Verifies the fixture's kit as one made from its package, a file for each component; the page answers `read`. */
async function verified(read: Partial<InspectReport>) {
  const { dir, kitId } = fixtureProject('acme-npm');
  try {
    const kitDir = join(projectKitsDir(dir), kitId);
    const file = join(kitDir, 'kit.json');
    const json = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    json.source = { type: 'code', package: '@acme/ui', version: '1.2.0', styles: [], urls: [] };
    for (const { name, import: from } of componentsOf(json)) {
      from.from = `components/${name}`;
      writeText(join(kitDir, 'components', `${name}.tsx`), `export { ${name} } from '@acme/ui';\n`);
    }
    writeFileSync(file, JSON.stringify(json, null, 2));
    return await verifyKit(
      {
        kits: layeredStore(dir),
        kitWriter: createFolderKitWriter(projectKitsDir(dir)),
        projectStyles: fakeStyles().styles,
        projectFiles: createProjectFiles,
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
        browser: fakeBrowser({ '?example=Button.1': read }),
        pages: 1,
        now: () => new Date('2026-12-24T10:00:00.000Z'),
      },
      kitId,
      dir,
    );
  } finally {
    removeFixture(dir);
  }
}

/** What the page reads of the package's properties, its ink as given. */
const page = (ink: string): Partial<InspectReport> => ({
  vars: { '--acme-color-ink': ink, '--acme-color-accent': '#0055ff', '--acme-space-2': '8px' },
  colors: { '--acme-color-ink': ink, '--acme-color-accent': '#0055ff', '--acme-space-2': null },
  lengths: { '--acme-color-ink': null, '--acme-color-accent': null, '--acme-space-2': 8 },
});

// Failed while every `code` kit was held only to the names its component files use: a value the
// package had changed was never told.
test('a kit that runs its package is held to the values the page reads', async () => {
  const same = await verified(page('#1a1a1a'));
  assert.equal(same.steps.tokens, 'passed', JSON.stringify(same.issues));
  const moved = await verified(page('#222222'));
  assert.equal(moved.steps.tokens, 'failed');
  assert.deepEqual(
    moved.issues.map((issue) => [issue.step, issue.path, issue.key]),
    [['tokens', 'tokens.color.ink', 'kitIssue.tokenMismatch']],
  );
});
