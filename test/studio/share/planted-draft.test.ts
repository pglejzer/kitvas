// A second draft planted beside the shared one, with a marker word in all it has. Nothing the door
// says, to a stranger or to a guest, holds the word, or the folder of the project.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { createDraft, type DraftStore, setLink } from '../../../src/drafts/index.ts';
import { apiRoutes } from '../../../src/studio/api/routes.ts';
import { assetRoutes } from '../../../src/studio/pages/asset-routes.ts';
import { pageRoutes } from '../../../src/studio/pages/routes.ts';
import { NOW, TINY, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import { apiDeps } from '../../helpers/studio/api.ts';
import { doorFile, guestLive, sharingStudio, sit } from '../../helpers/studio/sharing.ts';
import { fakeAssets } from '../../helpers/studio/studio.ts';
import { t } from '../../helpers/translate.ts';

const MARKER = 'quasarmarker';
const BUTTON = 'sections/Hero:section/Button';

const idsOf = (...ids: string[]): string =>
  JSON.stringify({
    schemaVersion: 1,
    ids: Object.fromEntries(
      ids.map((id) => [id, { file: 'src/tsx/sections/Hero.tsx', line: 1, column: 1, tag: 'a' }]),
    ),
  });

/** The second draft, and a link to it from the shared one. */
function plant(store: DraftStore): void {
  createDraft(store, { slug: MARKER, title: `The ${MARKER}`, kit: TINY, now: NOW });
  writeVersionFiles(store, MARKER, 1, {
    'src/tsx/sections/Hero.tsx': `export const Hero = () => <p>${MARKER}</p>;`,
    'src/scss/sections/hero.scss': `.${MARKER} { margin: 0; }`,
    [`src/img/${MARKER}.png`]: MARKER,
    'build/json/ids.json': idsOf(),
    'build/html/index.html': `<!doctype html><title>${MARKER}</title>`,
    'build/js/index.js': `document.title = '${MARKER}';`,
    'build/css/index.css': `.${MARKER} { margin: 0; }`,
    [`build/img/${MARKER}.png`]: MARKER,
  });
  store.writeText(MARKER, 'notes.json', JSON.stringify({ text: MARKER }));
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsOf(BUTTON) });
  setLink(store, 'shop', BUTTON, { draft: MARKER }, NOW);
}

/** Every file below `dir` with its bytes. */
const filesOf = (dir: string): [string, string][] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => statSync(join(dir, name)).isFile())
    .sort()
    .map((name) => [name, readFileSync(join(dir, name)).toString('base64')]);

test('the planted draft', async () => {
  const { project, store, studio, ask, start, invite, tunnel } = await sharingStudio();
  try {
    plant(store);
    const before = filesOf(project);
    assert.ok(before.some(([name]) => name.includes(MARKER)));
    await start();
    const { port } = tunnel.seen;
    const pass = await invite();
    const { cookie, key } = await sit(port, pass);
    const anna = await guestLive(port, cookie);

    const templates = [
      ...apiRoutes(apiDeps({ drafts: store })),
      ...pageRoutes({
        drafts: store,
        kits: builtinKits(),
        t,
        skin: '',
        frame: { port: studio.framePort, key },
        version: '1.10.0',
        projectKit: () => 'kitvas-ui',
      }),
      ...assetRoutes(fakeAssets),
    ].map((route) => route.path);
    const files = ['html/index.html', 'js/index.js', 'css/index.css', `img/${MARKER}.png`];
    const own = files.slice(0, 3).map((file) => `/f/${key}/draft/v1/${file}`);
    const addresses = [
      ...templates.map((path) => path.replaceAll(/\{\w+\}/g, MARKER)),
      ...own,
      ...files.flatMap((file) => [
        `/f/${key}/${MARKER}/v1/${file}`,
        `/f/${key}/draft/v2/${file}`,
        `/f/${key}/draft/v1/../../${MARKER}/v1/build/${file}`,
        `/f/${key}/draft/v1/img/../../../../${MARKER}/v1/build/${file}`,
        `/f/${key}/draft/v1/%2e%2e/%2e%2e/${MARKER}/v1/build/${file}`,
        `/f/${key}/draft/v1/${file}/../../../../../${MARKER}/v1/build/${file}`,
      ]),
      '/',
      '/join',
      '/live',
      pass.link.replace(/^https:\/\/[^/]+/, ''),
      '/assets/guest.js',
      `/drafts/shop?to=${MARKER}`,
      `/?draft=${MARKER}`,
      `${own[0]}?draft=${MARKER}`,
    ];
    const said: string[] = [];
    let served = 0;
    const strangerAndGuest: Record<string, string>[] = [{}, { cookie }];
    for (const address of addresses) {
      for (const headers of strangerAndGuest) {
        const answer = await doorFile(port, address, headers);
        if (answer.status === 200) served += 1;
        said.push(answer.headers, answer.body.toString('utf8'));
      }
    }
    assert.ok(served >= 2 * own.length + 2, 'the shared draft itself is served');

    const name = MARKER;
    const messages: unknown[] = [
      { type: 'pointer', at: { on: 'card', width: 1280, x: 1, y: 1 } },
      { type: 'pointer', at: { on: 'thing', name, x: 1, y: 1 } },
      { type: 'pointer', at: null },
      { type: 'select', element: { id: BUTTON } },
      { type: 'comment', act: { act: 'add', text: 'Hello', element: { id: BUTTON } } },
    ];
    for (const message of messages) anna.say(message);
    // Each of these is refused, and the third refusal closes the connection.
    const refusals: unknown[] = [
      { type: 'show', show: { slug: name, version: 1 } },
      { type: 'select', element: { id: BUTTON }, draft: name },
      { type: 'open', draft: name },
    ];
    const lines = [anna];
    for (const message of refusals) {
      const line = await guestLive(port, cookie);
      for (let time = 0; time < 3; time += 1) line.say(message);
      await line.closed;
      lines.push(line);
    }
    const ended = anna.next((message) => message.type === 'ended');
    await ask('DELETE');
    await ended;
    for (const line of lines) said.push(JSON.stringify(line.heard));
    assert.match(said.at(-1) ?? '', /"links":\["sections\/Hero:section\/Button"\]/);

    const all = said.join('\n').toLowerCase();
    assert.ok(!all.includes(MARKER), 'nothing says a word of the other draft');
    assert.ok(!all.includes(basename(project).toLowerCase()), 'nor where the project is');
    assert.deepEqual(filesOf(project), before, 'the project is as it was');
  } finally {
    await studio.close();
  }
});
