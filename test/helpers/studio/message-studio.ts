// A studio over a draft with one section, the real compiler and one flow, for what an AI tool
// changes for a person's message.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  createDraft,
  type DraftStore,
  latestVersion,
  loadDraft,
} from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { type FlowsFile, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import type { ChangeAnswer } from '../../../src/studio/api/requests/change-schemas.ts';
import type { RequestView } from '../../../src/studio/api/requests/request-schemas.ts';
import { NOW, tempDrafts } from '../draft/drafts.ts';
import { tempDir } from '../tmp.ts';
import { call, studioOver } from './studio.ts';

export const TSX_FILE = 'src/tsx/sections/Pricing.tsx';
export const SCSS_FILE = 'src/scss/sections/pricing.scss';
export const TEXT = 'sections/Pricing:section/Stack/Text';
export const PRICING = `import { Stack, Text } from '@kit';

export function Pricing(_props: { state: string }) {
  return (
    <section className="pricing">
      <Stack gap="12">
        <Text>Plans</Text>
      </Stack>
    </section>
  );
}
`;
export const SHEET = '.pricing {\n  margin: 0;\n}\n';

/** A change that puts `to` in place of the section's one text, `from`. */
export const textChange = (to: string, from = 'Plans') => ({
  files: [
    { file: TSX_FILE, hunks: [{ find: `<Text>${from}</Text>`, replace: `<Text>${to}</Text>` }] },
  ],
});

export const json = <T>(text: string): T => JSON.parse(text) as T;

function pricingDrafts(): DraftStore {
  const { store } = tempDrafts();
  const kit = { id: 'kitvas-ui', version: '1.10.0', hash: 'b'.repeat(64) };
  createDraft(store, { slug: 'shop', title: 'Shop', kit, now: NOW });
  store.writeText('shop', 'v1/md/layout.md', '# Layout: Shop\n\n## pricing\nPurpose: Plans.\n');
  store.writeText('shop', `v1/${TSX_FILE}`, PRICING);
  store.writeText('shop', `v1/${SCSS_FILE}`, SHEET);
  const at = { file: TSX_FILE, line: 7, column: 9, tag: 'Text' };
  const ids = JSON.stringify({ schemaVersion: 1, ids: { [TEXT]: at } });
  store.writeText('shop', 'v1/build/json/ids.json', ids);
  return store;
}

/** With the `drafts` of another one, it is the studio started again over the same files. */
export async function messageStudio(drafts: DraftStore = pricingDrafts()) {
  const project = tempDir('kitvas-project-');
  mkdirSync(join(project, '.kitvas'));
  const decisions = '---\nkit: kitvas-ui\n---\n\nPlain words.\n';
  writeFileSync(join(project, '.kitvas', 'decisions.md'), decisions);
  let flows: FlowsFile = {
    schemaVersion: 1,
    flows: [{ id: 'buy', name: 'Buy', start: { draft: 'shop' }, routes: [] }],
  };
  const save = (file: FlowsFile): void => {
    flows = file;
  };
  const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
  const { studio, errors } = await studioOver(
    drafts,
    {},
    {
      project,
      edit: { compiler, dispose: () => compiler.dispose() },
      flows: { read: () => flows, save, watch: () => ({ close: () => undefined }) },
    },
  );
  const auth = { authorization: `Bearer ${studio.token}` };
  const headers = { ...auth, origin: studio.url, 'content-type': 'application/json' };
  const get = (path: string) => call(studio.port, { path, headers: auth });
  const post = (path: string, body: unknown) =>
    call(studio.port, { method: 'POST', path, headers, body: JSON.stringify(body) });
  const version = () => latestVersion(loadDraft(drafts, 'shop'));
  return {
    project,
    drafts,
    studio,
    errors,
    auth,
    get,
    post,
    version,
    flows: () => flows,
    /** A file of the latest version. */
    text: (file = TSX_FILE) => drafts.readText('shop', `v${version()}/${file}`),
    /** A message about the section's text, or about `elements`, taken by a tool. */
    async taken(
      extra: { elements?: string[]; text?: string; tab?: string; follows?: string } = {},
    ): Promise<string> {
      const context = { width: null, state: null, option: null };
      const say = { kind: 'say', elements: [TEXT], context, text: 'Say it better', ...extra };
      const made = await post('/api/v1/drafts/shop/requests', say);
      await post('/api/v1/inbox/take', {});
      return json<RequestView>(made.text).id;
    },
    async change(id: string, body: unknown): Promise<ChangeAnswer> {
      return json<ChangeAnswer>((await post(`/api/v1/requests/${id}/change`, body)).text);
    },
    decide: (id: string, keep: boolean) => post(`/api/v1/requests/${id}/decide`, { keep }),
  };
}
