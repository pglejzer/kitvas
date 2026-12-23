// The files the editor reads and writes in a version: the part files a section keeps in
// its folder are source files like its own, and an element of a part has a sheet for its styles.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { addVersion } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import {
  drawnFiles,
  sectionScss,
  sourceFiles,
} from '../../../src/edit/app/structure/section-files.ts';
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

/** Parts drawn through a function, a list and a constant of the file, and an element with none. */
const SCREEN = '<Screen view="a" />';
const ITEM = '<li key={part.id}>{part.body}</li>';
const LIST = `<ul>{parts.map((part) => ${ITEM})}</ul>`;
const VIEW = '<main>{view()}</main>';
const ASIDE = '<p>{state}</p>';
const DRAWING = `import { Card } from '@kit';
import { Account } from './Account.tsx';
import Dashboard from './Dashboard';
import { Portfolio } from '../reports/Portfolio';
import { labels } from './labels.ts';

function Screen({ view }: { view: string }) {
  return view === 'a' ? <Dashboard /> : <Card />;
}

export function CustomersView({ state }: { state: string }) {
  const parts = [{ id: 'account', body: <Account /> }];
  const view = () => <Portfolio title={labels.title} />;
  return (
    <div>
      ${SCREEN}
      ${LIST}
      ${VIEW}
      ${ASIDE}
    </div>
  );
}
`;

test('an element draws the draft files it needs, itself or through what its file declares', () => {
  const account = 'src/tsx/sections/crm/Account.tsx';
  const dashboard = 'src/tsx/sections/crm/Dashboard.tsx';
  const portfolio = 'src/tsx/sections/reports/Portfolio.tsx';
  const files = new Set([account, dashboard, portfolio]);
  const drawn = (element: string) => {
    const start = DRAWING.indexOf(element);
    const span = { start, end: start + element.length };
    return drawnFiles(DRAWING, span, CUSTOMERS_FILE, files);
  };
  assert.deepEqual(drawn(SCREEN), [dashboard]);
  assert.deepEqual(drawn(LIST), [account]);
  assert.deepEqual(drawn(VIEW), [portfolio]);
  assert.deepEqual(drawn(ASIDE), []);
  // The item of a list is bound by its callback, so its needs cannot be told: all the imports.
  assert.deepEqual(drawn(ITEM), [account, dashboard, portfolio]);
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
