// `kitScale`: the values of the examples a kit's catalog shows, counted in a browser and summed,
// with the counts of a rework's original when a draft is named; a kit styled with classes opens
// nothing. The disk is real; the bundler and the browser are fakes.

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { type Browser, type InspectReport, kitScale } from '../../../src/checks/index.ts';
import { createFsDraftStore } from '../../../src/drafts/adapters/fs-draft-store.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { copyKit, tinyKitJson } from '../../helpers/kit/kits.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { fakeBrowser, fakeBundler } from '../verify/support.ts';

/** A copy of the tiny kit where Icon has an example too: Button.1 and Icon.1. */
function twoExamples(tailwind = false): string {
  const root = copyKit('tiny');
  const json = tinyKitJson();
  const [, icon] = json.components as { examples?: unknown }[];
  if (icon) icon.examples = [{ title: 'Check', code: '<Icon name="check" />', imports: ['Icon'] }];
  if (tailwind) {
    const runtime = json.runtime as { styles: Record<string, unknown> };
    runtime.styles.tailwind = { entry: 'src/app.css' };
  }
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  return root;
}

const counts = (spacing: [string, number][]): Partial<InspectReport> => ({
  counts: {
    spacing: spacing.map(([value, count]) => ({ value, count })),
    radii: [],
    shadows: [],
    sizes: [],
  },
});

/** The original of a draft as the capture leaves it: its source, and its counts when given. */
function draftsWith(slug: string, original?: [string, number][]) {
  const dir = tempDir('kitvas-drafts-');
  const before = join(dir, slug, 'before');
  mkdirSync(before, { recursive: true });
  const source = {
    schemaVersion: 1,
    source: 'url',
    url: 'https://shop.test/',
    files: [],
    capturedAt: '2026-01-01T00:00:00.000Z',
    widths: [390, 1280],
    measured: true,
  };
  writeFileSync(join(before, 'source.json'), JSON.stringify(source));
  if (original !== undefined) {
    // As a released version wrote it, with no sizes of type.
    const { spacing, radii, shadows } = counts(original).counts ?? {};
    writeFileSync(join(before, 'counts.json'), JSON.stringify({ spacing, radii, shadows }));
  }
  return createFsDraftStore(dir);
}

const deps = (root: string, browser: Browser, drafts = draftsWith('shop')) => ({
  kits: createFolderKitStore(root),
  kitWriter: {
    readText: () => undefined,
    writeText: () => {},
    writeBytes: () => {},
    remove: () => {},
    writeAddition: () => {},
    exportFiles: () => {},
  },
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
  browser,
  pages: 1,
  drafts,
  t: (key: string) => key,
});

test('the counts of two examples are summed and the lacking space tokens proposed', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': counts([['8px', 2]]),
    '?example=Icon.1': counts([
      ['8px', 2],
      ['16px', 1],
    ]),
  });
  const scale = await kitScale(deps(twoExamples(), browser), tempDir('kitvas-scale-'), 'tiny');
  assert.equal(scale.examples, 2);
  assert.equal(scale.classes, false);
  assert.deepEqual(scale.groups[0]?.used, [
    { value: '8px', count: 4 },
    { value: '16px', count: 1 },
  ]);
  assert.deepEqual(scale.tokens.space, {
    $type: 'dimension',
    x1: { $value: { value: 8, unit: 'px' } },
  });
  assert.ok(browser.asked.length === 2 && browser.asked.every((one) => one.counts === true));
  assert.equal(browser.closed, 1);
});

test('the counts of a draft original are added to the examples', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': counts([['16px', 1]]),
    '?example=Icon.1': counts([['16px', 1]]),
  });
  const drafts = draftsWith('shop', [['16px', 1]]);
  const project = tempDir('kitvas-scale-');
  const scale = await kitScale(deps(twoExamples(), browser, drafts), project, 'tiny', 'shop');
  assert.deepEqual(scale.groups[0]?.used, [{ value: '16px', count: 3 }]);
  assert.deepEqual(scale.tokens.space, {
    $type: 'dimension',
    x1: { $value: { value: 16, unit: 'px' } },
  });
});

test('a draft with no counts is a usage error that names it, and no browser opens', async () => {
  const browser = fakeBrowser();
  await assert.rejects(
    kitScale(deps(twoExamples(), browser), tempDir('kitvas-scale-'), 'tiny', 'shop'),
    (error) => error instanceof KitvasError && error.code === 'USAGE',
  );
  assert.equal(browser.opened, 0);
});

test('a kit styled with classes answers classes and opens no browser', async () => {
  const browser = fakeBrowser();
  const scale = await kitScale(deps(twoExamples(true), browser), tempDir('kitvas-scale-'), 'tiny');
  assert.deepEqual(scale, { id: 'tiny', examples: 0, classes: true, groups: [], tokens: {} });
  assert.equal(browser.opened, 0);
});
