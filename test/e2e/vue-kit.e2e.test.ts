// A Vue package as a kit, end to end through the real CLI: `kit new` compiles the invented package,
// a second compile changes nothing, and `kit verify` draws every example against what the package
// drew itself. Skips without a browser.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { initWorkspace } from '../../src/shared/index.ts';
import { NO_BROWSER } from '../checks/adapters/site.ts';
import { launchBrowser } from './helpers/browser.ts';
import { kitvas, sandbox } from './helpers/cli.ts';
import { removeVueProject, VUE_PACKAGE, vueProject } from './helpers/vue-project.ts';

const NEW_MS = 240_000;
const COMPILE_MS = 180_000;
const VERIFY_MS = 180_000;
const TEST_MS = 660_000;

const KIT = 'tiny';
const COMPONENTS = [
  'TinyBadge',
  'TinyButton',
  'TinyCard',
  'TinyCheck',
  'TinyCounter',
  'TinyDialog',
  'TinyDivider',
  'TinyField',
  'TinyFlyout',
  'TinyGroup',
  'TinyList',
  'TinyMenu',
  'TinyMeter',
  'TinyNote',
  'TinySpectrum',
  'TinyTab',
  'TinyTabs',
  'TinyYears',
];

type VerifyView = {
  view: 'verify';
  valid: boolean;
  steps: Record<string, string>;
  issues: { step: string; path: string; key: string; params: Record<string, string | number> }[];
  notes: string[];
};

/** Every file of the kit's folder with its text. */
function filesOf(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files[relative(dir, path)] = readFileSync(path, 'utf8');
  }
  return files;
}

test('a Vue package becomes a kit whose examples look as the package draws them', {
  timeout: TEST_MS,
}, async (t) => {
  const probe = await launchBrowser();
  if (probe === undefined) return t.skip(NO_BROWSER);
  await probe.close();
  const project = vueProject();
  initWorkspace(project);
  const box = { ...sandbox(), project };
  const kitDir = join(project, '.kitvas', 'kits', KIT);
  let passed = false;
  try {
    await kitvas(box, ['kit', 'new', KIT, '--from', `code:npm:${VUE_PACKAGE}`], NEW_MS);

    const kit = JSON.parse(readFileSync(join(kitDir, 'kit.json'), 'utf8')) as {
      components: { name: string; examples?: unknown[] }[];
      helpers: { name: string; kind: string; import: { from: string } }[];
      source: { styles: string[] };
    };
    assert.ok(
      kit.source.styles.includes('node_modules/@tiny/glyphs/css/glyphs.css'),
      "the originals' page has the sheet of the project's that draws the check's icon",
    );
    assert.deepEqual(
      kit.helpers.map((helper) => [helper.name, helper.kind, helper.import.from]),
      [
        ['useTinyNotices', 'hook', 'components/useTinyNotices'],
        ['tinyNotify', 'function', 'components/tinyNotify'],
      ],
      'the kit offers what a person calls',
    );
    assert.deepEqual(
      kit.components.map((component) => component.name).sort(),
      COMPONENTS,
      'every component of the package has an entry',
    );
    assert.deepEqual(
      kit.components.filter((one) => (one.examples ?? []).length === 0).map((one) => one.name),
      [],
      'every component has an example',
    );
    assert.match(
      readFileSync(join(kitDir, 'components', 'vue-app.ts'), 'utf8'),
      /app\.use\(createWidgets\(\)\)/,
      "the kit's app gives the package its plugin",
    );

    // Failed while the examples shared a page: each wore the sheet the note's code puts in.
    const { examples } = JSON.parse(readFileSync(join(kitDir, 'reference.json'), 'utf8')) as {
      examples: Record<string, { sheets?: number[] }>;
    };
    assert.deepEqual(examples['TinyNote.1']?.sheets, [0]);
    assert.deepEqual(examples['TinyTabs.1']?.sheets, []);
    const sheet = readFileSync(join(kitDir, 'originals', 'package.css'), 'utf8');
    assert.equal(sheet.split('.tw-note{').length, 2, "the note's sheet stands once");

    const flyout = readFileSync(join(kitDir, 'originals', 'TinyFlyout.1.html'), 'utf8');
    assert.match(flyout, /tw-flyout__more/, 'its own method opened the flyout for the original');

    // Failed while the original's canvas stood empty.
    const spectrum = readFileSync(join(kitDir, 'originals', 'TinySpectrum.1.html'), 'utf8');
    assert.match(spectrum, /<canvas [^>]*data-kv-canvas="data:image/);

    // Failed while an original stood at its top, whatever its own code had scrolled it to.
    const years = readFileSync(join(kitDir, 'originals', 'TinyYears.1.html'), 'utf8');
    assert.match(years, /<ul [^>]*data-kv-prop-scroll-top="\d+/);

    const first = filesOf(kitDir);
    await kitvas(box, ['kit', 'compile', KIT], COMPILE_MS);
    assert.deepEqual(filesOf(kitDir), first, 'a second compile changes no file');

    const view = await kitvas<VerifyView>(box, ['kit', 'verify', KIT], VERIFY_MS);
    const detail = `steps: ${JSON.stringify(view.steps)}\nissues: ${JSON.stringify(view.issues, null, 2)}\nnotes: ${view.notes.join(' ')}`;
    for (const step of ['schema', 'imports', 'types', 'render', 'original']) {
      assert.equal(view.steps[step], 'passed', `step ${step}\n${detail}`);
    }
    assert.deepEqual(view.issues, [], detail);
    assert.equal(view.valid, true, detail);
    passed = true;
  } finally {
    if (passed) removeVueProject(project);
    else t.diagnostic(`kept for a look: ${project} ${box.dataDir}`);
  }
});
