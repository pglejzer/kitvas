// What the two builds of a draft share, the studio's (`build-draft.ts`) and the published page's
// (`publish-draft.ts`): the bundler's input and the entry's fields read from the draft.

import { join } from 'node:path';
import {
  DEFAULT_STATES,
  type DraftStore,
  readOptions,
  readSharedValues,
  StatesSchema,
} from '../../drafts/index.ts';
import type { LoadedKit } from '../../kit/index.ts';
import { PLUGIN_ROOT } from '../../shared/index.ts';
import type { BuildFs } from '../ports/build-fs.ts';
import { mountProviders } from './project-kit.ts';

/** What the entry imports as `kitvas-frame`: the prototype's end of the studio channel. */
const FRAME_RUNTIME = join(PLUGIN_ROOT, 'client', 'frame', 'runtime.ts');

/** The module that puts `findDOMNode` back in react-dom before any module reads it. */
export const FIND_DOM_NODE_RUNTIME = join(
  PLUGIN_ROOT,
  'client',
  'frame',
  'page',
  'react',
  'find-dom-node.ts',
);

/** `base` is the version's folder in the draft: `v2`. */
export function draftInputs(
  drafts: DraftStore,
  fs: BuildFs,
  kit: LoadedKit,
  slug: string,
  base: string,
) {
  const versionDir = join(drafts.dir(slug), base);
  const parsed = StatesSchema.safeParse(drafts.readJson(slug, `${base}/src/json/states.json`));
  const states = parsed.success ? parsed.data : DEFAULT_STATES;
  return {
    common: {
      workingDir: versionDir,
      alias: {
        // The kit's entry, or the one kitvas writes for a built-in kit with additions.
        '@kit': kit.entry,
        '@draft': join(versionDir, 'src', 'tsx', 'index.tsx'),
        'kitvas-frame': FRAME_RUNTIME,
      },
      project: kit.project,
      resolve: kit.kit.resolve,
    },
    mount: {
      providers: mountProviders(fs, kit),
      states: states.states.map((state) => state.id),
      defaultState: states.default,
      options: readOptions(drafts, slug, base),
      shared: readSharedValues(drafts, slug, base),
      themes: kit.themes.list,
    },
  };
}
