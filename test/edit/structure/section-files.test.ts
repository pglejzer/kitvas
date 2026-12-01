// The files the editor reads and writes in a version: the part files a section keeps in
// its folder are source files like its own, and an element of a part has a sheet for its styles.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { addVersion } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { sectionScss, sourceFiles } from '../../../src/edit/app/structure/section-files.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { NOW, shopDraft, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import {
  CRM_FILE,
  CRM_SCSS,
  CUSTOMERS_FILE,
  PART_FILES,
  PART_SOURCES,
  TOTALS_FILE,
  TOTALS_SCSS,
  writeBuildIds,
} from '../../helpers/draft/parts.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

/** A component in a folder that no section of the layout has. */
const ARCHIVE_FILE = 'src/tsx/sections/archive/Old.tsx';
const ARCHIVE_TSX = 'export function Old() {\n  return <p>Old</p>;\n}\n';
/** A part the build named, deleted since. */
const GONE_FILE = 'src/tsx/sections/crm/Notes.tsx';
const GONE_TSX = 'export function Notes() {\n  return <p>Notes</p>;\n}\n';

/** The `shop` draft with the parts draft's files in version 1 and the ids its build wrote. */
async function built() {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, PART_FILES);
  await writeBuildIds(store, 'shop', 1, compiler, PART_FILES);
  return store;
}

test('a part file is a source file: each part the build names is listed, with its own sheet', async () => {
  const store = await built();
  assert.deepEqual(sourceFiles(store, 'shop', 1), PART_SOURCES);
});

test('a part two sections import is listed once', async () => {
  const store = await built();
  const files = sourceFiles(store, 'shop', 1);
  assert.deepEqual(
    files.filter((file) => file === TOTALS_FILE || file === TOTALS_SCSS),
    [TOTALS_SCSS, TOTALS_FILE],
  );
});

test('a file the build names is no part outside the folder of a section, or once it is gone', async () => {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, { ...PART_FILES, [ARCHIVE_FILE]: ARCHIVE_TSX });
  await writeBuildIds(store, 'shop', 1, compiler, {
    ...PART_FILES,
    [ARCHIVE_FILE]: ARCHIVE_TSX,
    [GONE_FILE]: GONE_TSX,
  });
  // The build names the generated entry too, and it is never a source file.
  assert.deepEqual(sourceFiles(store, 'shop', 1), PART_SOURCES);
});

test('a version the editor just started, with no build yet, lists the parts the version before it built', async () => {
  const store = await built();
  addVersion(store, 'shop', NOW);
  assert.equal(store.exists('shop', 'v2/build/json/ids.json'), false, 'no build yet');
  assert.deepEqual(sourceFiles(store, 'shop', 2), PART_SOURCES);
});

test("an element in a part file has a sheet to write its style in: the part's own, else its section's", async () => {
  const store = await built();
  assert.equal(sectionScss(store, 'shop', 1, TOTALS_FILE), TOTALS_SCSS);
  assert.equal(sectionScss(store, 'shop', 1, CUSTOMERS_FILE), CRM_SCSS);
  assert.equal(sectionScss(store, 'shop', 1, CRM_FILE), CRM_SCSS);
  // A folder that no section of the layout has keeps no sheet, though one has its name.
  writeVersionFiles(store, 'shop', 1, { 'src/scss/sections/archive.scss': '.archive {\n}\n' });
  assert.equal(sectionScss(store, 'shop', 1, ARCHIVE_FILE), null);
  assert.equal(sectionScss(store, 'shop', 1, 'src/tsx/index.tsx'), null);
});

test("a part's own sheet may be a Sass partial, as a section's sheet may", async () => {
  const partial = 'src/scss/sections/crm/_totals.scss';
  const { [TOTALS_SCSS]: sheet = '', ...rest } = PART_FILES;
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, { ...rest, [partial]: sheet });
  await writeBuildIds(store, 'shop', 1, compiler, rest);
  assert.equal(sectionScss(store, 'shop', 1, TOTALS_FILE), partial);
  assert.deepEqual(
    sourceFiles(store, 'shop', 1).filter((file) => file.includes('totals')),
    [partial],
  );
});
