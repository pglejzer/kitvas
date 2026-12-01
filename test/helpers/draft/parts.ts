// A draft whose sections keep parts in files of their own: `crm` renders two parts from
// its folder `src/tsx/sections/crm/`, and `deals` renders one of them too. `Totals` has a sheet
// of its own; `CustomersView` is styled from the section's sheet.

import assert from 'node:assert/strict';
import { type DraftStore, entryTsx } from '../../../src/drafts/index.ts';
import type { EditCompiler } from '../../../src/edit/index.ts';
import { type ElementId, elementIds, idsFile, readSites } from '../../../src/render/index.ts';

export const CRM_FILE = 'src/tsx/sections/Crm.tsx';
const DEALS_FILE = 'src/tsx/sections/Deals.tsx';
export const CUSTOMERS_FILE = 'src/tsx/sections/crm/CustomersView.tsx';
export const TOTALS_FILE = 'src/tsx/sections/crm/Totals.tsx';
export const CRM_SCSS = 'src/scss/sections/crm.scss';
const DEALS_SCSS = 'src/scss/sections/deals.scss';
export const TOTALS_SCSS = 'src/scss/sections/crm/totals.scss';

/** The roots of the two parts, as the build names them. */
export const CUSTOMERS = 'sections/crm/CustomersView:div';
export const TOTALS = 'sections/crm/Totals:div';

const LAYOUT = [
  '# Layout: Shop',
  '',
  '## crm',
  'Purpose: Keep the customers and what is open with them.',
  'Components: Button, Stack, Text',
  '',
  '## deals',
  'Purpose: Show the open deals.',
  'Components: Stack, Text',
  '',
].join('\n');

export const CRM_TSX = [
  "import { Stack } from '@kit';",
  "import { CustomersView } from './crm/CustomersView.tsx';",
  "import { Totals } from './crm/Totals.tsx';",
  '',
  'export function Crm(_props: { state: string }) {',
  '  return (',
  '    <section className="crm">',
  '      <Stack gap="12">',
  '        <CustomersView />',
  '        <Totals />',
  '      </Stack>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

const DEALS_TSX = [
  "import { Stack, Text } from '@kit';",
  "import { Totals } from './crm/Totals.tsx';",
  '',
  'export function Deals(_props: { state: string }) {',
  '  return (',
  '    <section className="deals">',
  '      <Stack gap="12">',
  '        <Text>Deals</Text>',
  '        <Totals />',
  '      </Stack>',
  '    </section>',
  '  );',
  '}',
  '',
].join('\n');

export const CUSTOMERS_TSX = [
  "import { Button, Text } from '@kit';",
  '',
  'export function CustomersView() {',
  '  return (',
  '    <div className="customers">',
  '      <Text>Customers</Text>',
  '      <Button>New customer</Button>',
  '    </div>',
  '  );',
  '}',
  '',
].join('\n');

export const TOTALS_TSX = [
  "import { Text } from '@kit';",
  '',
  'export function Totals() {',
  '  return (',
  '    <div className="totals">',
  '      <Text>12 open</Text>',
  '    </div>',
  '  );',
  '}',
  '',
].join('\n');

export const TOTALS_SHEET = '.totals {\n  gap: var(--kit-space-8);\n}\n';

/** Every file of the version, by path inside it, the generated entry included. */
export const PART_FILES: Record<string, string> = {
  'md/layout.md': LAYOUT,
  'src/tsx/index.tsx': entryTsx([{ id: 'crm' }, { id: 'deals' }]),
  [CRM_FILE]: CRM_TSX,
  [DEALS_FILE]: DEALS_TSX,
  [CUSTOMERS_FILE]: CUSTOMERS_TSX,
  [TOTALS_FILE]: TOTALS_TSX,
  [CRM_SCSS]: '.crm {\n  padding: var(--kit-space-16);\n}\n',
  [DEALS_SCSS]: '.deals {\n  padding: var(--kit-space-16);\n}\n',
  [TOTALS_SCSS]: TOTALS_SHEET,
};

/** The files the editor tracks in this version, sorted: the sections, the parts and the sheets. */
export const PART_SOURCES = [
  CRM_SCSS,
  TOTALS_SCSS,
  DEALS_SCSS,
  CRM_FILE,
  DEALS_FILE,
  CUSTOMERS_FILE,
  TOTALS_FILE,
];

/**
 * Writes `build/json/ids.json` of `version` as a build does: the ids of every element of each TSX
 * file of `files`, read from its `jsxDev` code.
 */
export async function writeBuildIds(
  store: DraftStore,
  slug: string,
  version: number,
  compiler: EditCompiler,
  files: Record<string, string>,
): Promise<void> {
  const ids: ElementId[] = [];
  for (const [file, text] of Object.entries(files)) {
    if (!file.endsWith('.tsx')) continue;
    const code = await compiler.jsxDev(text, file);
    const sites = code === null ? undefined : readSites(code);
    assert.ok(sites, `${file} compiles`);
    ids.push(...elementIds(file, sites));
  }
  store.writeText(slug, `v${version}/build/json/ids.json`, JSON.stringify(idsFile(ids)));
}
