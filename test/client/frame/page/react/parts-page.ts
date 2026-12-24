// What the tests of a catalog page's readers of React share: the tiny kit with invented parts added,
// its catalog built for real, and a look at one example through `BrowserSession.inspect`.

import assert from 'node:assert/strict';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before } from 'node:test';
import type {
  BrowserSession,
  Inspect,
  InspectReport,
} from '../../../../../src/checks/ports/browser.ts';
import { createFolderKitStore } from '../../../../../src/kit/adapters/folder-store.ts';
import type { KitStore } from '../../../../../src/kit/index.ts';
import { buildCatalog } from '../../../../../src/render/index.ts';
import { openSession } from '../../../../checks/adapters/site.ts';
import { closeRenderTools, renderTools } from '../../../../helpers/draft/render.ts';
import { copyKit, tinyKitJson } from '../../../../helpers/kit/kits.ts';
import { tempDir } from '../../../../helpers/tmp.ts';

/** A component of the invented kit, with its examples. */
export const part = (
  name: string,
  ...examples: { code: string; imports: string[]; server?: true }[]
) => ({
  name,
  category: 'display',
  description: `Shows a ${name}.`,
  import: { from: '@kit', name },
  props: [{ name: 'children', type: 'node' }],
  examples: examples.map((example, index) => ({ title: `${name} ${index + 1}`, ...example })),
});

/**
 * A look at an example of the tiny kit that also exports `code` and lists `parts`, on a page kept
 * loaded when `warm` names the build; undefined without a browser. The catalog is built once, by
 * the first look, and the session closes after the file's tests. `project`: the folder whose packages
 * `code` takes.
 */
export function partsPage(code: string, parts: ReturnType<typeof part>[], project?: string) {
  const tools = renderTools();
  let session: BrowserSession | undefined;
  let page: Promise<string> | undefined;

  before(async () => {
    session = await openSession();
  });

  after(async () => {
    await session?.close();
    await closeRenderTools(tools);
  });

  const build = async (): Promise<string> => {
    const root = copyKit('tiny');
    appendFileSync(join(root, 'tiny', 'tsx', 'index.ts'), code);
    const json = tinyKitJson() as { components: unknown[] };
    json.components.push(...parts);
    writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json, null, 2));
    const dir = join(tempDir('kitvas-parts-'), 'tiny');
    const store = createFolderKitStore(root);
    const kits: KitStore = {
      ...store,
      read(id) {
        const files = store.read(id);
        return files === undefined || project === undefined ? files : { ...files, project };
      },
    };
    const report = await buildCatalog({ kits, ...tools }, 'tiny', dir);
    assert.deepEqual(report.errors, []);
    return report.path;
  };

  return async (
    key: string,
    more: Pick<Inspect, 'warm' | 'act'> = {},
  ): Promise<InspectReport | undefined> => {
    const inspect = session?.inspect?.bind(session);
    if (inspect === undefined) return undefined;
    page ??= build();
    return inspect({
      page: await page,
      search: `?example=${key}`,
      width: 1280,
      height: 800,
      vars: [],
      fonts: [],
      ...more,
    });
  };
}
