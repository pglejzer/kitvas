// The SVG files of a picked icon or logo: a craft draft really built with the repo's render tools,
// walked by a fake browser whose layers are numbered svgs, so the places and the `svgMax` asked show.

import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { craftSvgs } from '../../src/checks/app/craft-svg.ts';
import type { LayerFacts, LayerNode } from '../../src/checks/domain/page/layers.ts';
import type { Browser, LayerVisit } from '../../src/checks/ports/browser.ts';
import {
  DEFAULT_STATES,
  type Draft,
  serializeJson,
  sketchTemplate,
} from '../../src/drafts/index.ts';
import { createFolderKitStore } from '../../src/kit/adapters/folder-store.ts';
import { NOW, TINY, tempDrafts } from '../helpers/draft/drafts.ts';
import { closeRenderTools, renderTools } from '../helpers/draft/render.ts';
import { FIXTURE_KITS } from '../helpers/kit/kits.ts';

const BUILD_MS = 120_000;

const tools = renderTools();
after(() => closeRenderTools(tools));

/** An svg layer whose markup says which one it is. */
const svgLayer = (at: number): LayerNode => ({
  parent: -1,
  ks: null,
  ownKs: false,
  tag: 'svg',
  box: [0, 0, 24, 24],
  kind: 'svg',
  placed: 'flow',
  fill: [false, false],
  flow: null,
  paints: [],
  border: null,
  radius: [0, 0, 0, 0],
  shadows: [],
  opacity: 1,
  clips: false,
  text: null,
  svg: `<svg n="${at}"/>`,
});

const factsOf = (count: number): LayerFacts => ({
  viewport: [1280, 900],
  page: [1280, 900],
  background: '#ffffffff',
  nodes: Array.from({ length: count }, (_, at) => svgLayer(at)),
  truncated: false,
});

type Fake = { browser: Browser; walks: LayerVisit[]; opened(): number };

/** A browser whose layers walk answers `count` numbered svgs. */
function fakeBrowser(count: number): Fake {
  const walks: LayerVisit[] = [];
  let opened = 0;
  const browser: Browser = {
    async open() {
      opened += 1;
      return {
        name: 'fake',
        async visit() {
          throw new Error('the layers make no visit');
        },
        async layers(visit) {
          walks.push(visit);
          return { state: 'walked', facts: factsOf(count) };
        },
        async close() {},
      };
    },
  };
  return { browser, walks, opened: () => opened };
}

function craftDraft(subject: 'icon' | 'logo' | 'component') {
  const { store, root } = tempDrafts();
  const createdAt = NOW.toISOString();
  const draft: Draft = {
    schemaVersion: 1,
    slug: 'spark',
    title: 'Spark',
    kind: 'craft',
    kit: TINY,
    createdAt,
    versions: [{ number: 1, createdAt }],
    craft: { subject, name: 'Spark', description: 'A spark', picked: 'A' },
  };
  store.writeText('spark', 'draft.json', serializeJson(draft));
  store.writeText('spark', 'v1/src/json/states.json', serializeJson(DEFAULT_STATES));
  store.makeDir('spark', 'v1/src/scss');
  store.writeText('spark', 'v1/src/tsx/sketches/A.tsx', sketchTemplate('Spark', 'A', subject));
  const render = { drafts: store, kits: createFolderKitStore(FIXTURE_KITS), ...tools };
  return { render, dir: join(root, 'spark') };
}

const final = (subject: 'icon' | 'logo' | 'component') => ({
  slug: 'spark',
  subject,
  name: 'Spark',
});

test('an icon gives one file: its largest size on the light ground, the whole markup asked for', {
  timeout: BUILD_MS,
}, async () => {
  const { render } = craftDraft('icon');
  const fake = fakeBrowser(10);
  const files = await craftSvgs({ render, browser: fake.browser }, final('icon'));
  assert.deepEqual(files, [{ path: 'Spark.svg', text: '<svg n="2"/>\n' }]);
  assert.deepEqual(
    fake.walks.map((walk) => [walk.width, walk.svgMax]),
    [[1280, Number.MAX_SAFE_INTEGER]],
  );
});

test('a logo gives its largest size on the light ground, in colour and in mono', {
  timeout: BUILD_MS,
}, async () => {
  const { render } = craftDraft('logo');
  const files = await craftSvgs({ render, browser: fakeBrowser(12).browser }, final('logo'));
  assert.deepEqual(files, [
    { path: 'Spark.svg', text: '<svg n="2"/>\n' },
    { path: 'Spark-mono.svg', text: '<svg n="8"/>\n' },
  ]);
});

test('a component gives none and builds nothing', { timeout: BUILD_MS }, async () => {
  const { render } = craftDraft('component');
  const fake = fakeBrowser(3);
  assert.deepEqual(await craftSvgs({ render, browser: fake.browser }, final('component')), []);
  assert.equal(fake.opened(), 0);
});

test('a board with fewer svgs than the place is an error', { timeout: BUILD_MS }, async () => {
  const { render } = craftDraft('logo');
  await assert.rejects(craftSvgs({ render, browser: fakeBrowser(5).browser }, final('logo')), {
    code: 'HANDOFF_BUILD_FAILED',
  });
});

test('a draft that does not build is an error and opens no browser', {
  timeout: BUILD_MS,
}, async () => {
  const { render, dir } = craftDraft('icon');
  rmSync(join(dir, 'v1', 'src', 'tsx', 'sketches', 'A.tsx'));
  const fake = fakeBrowser(10);
  await assert.rejects(craftSvgs({ render, browser: fake.browser }, final('icon')), {
    code: 'HANDOFF_BUILD_FAILED',
  });
  assert.equal(fake.opened(), 0);
});
