// Plays the scenes of test/fixtures/checks/scenes.html in a real browser. Skips when this machine
// has no browser.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession, ScenePlayed } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;
const PAGE = join(PLUGIN_ROOT, 'test', 'fixtures', 'checks', 'scenes.html');

let session: BrowserSession | undefined;
let out = '';
let played: ScenePlayed | undefined;

before(async () => {
  session = await openSession();
  if (session?.play === undefined) return;
  out = tempDir();
  const files = (name: string) => ({
    start: join(out, `${name}.start.png`),
    end: join(out, `${name}.end.png`),
    calm: join(out, `${name}.calm.png`),
  });
  played = await session.play({
    page: PAGE,
    state: 'filled',
    width: 390,
    height: 900,
    options: {},
    section: 'stage',
    scenes: [
      { at: 0, wait: 1, ...files('near') },
      { at: 2, wait: 1, ...files('far') },
    ],
  });
});

after(async () => {
  await session?.close();
});

test('a scene whose stage moves differs from its start to its end, and one that does not is the same', {
  timeout: TEST_MS,
}, (t) => {
  if (played === undefined) return t.skip(NO_BROWSER);
  assert.equal(played.scenes[0]?.moved, true);
  assert.equal(played.scenes[1]?.moved, false);
  assert.deepEqual(played.pageErrors, []);
});

test('with reduced motion on, the scene is calm', { timeout: TEST_MS }, (t) => {
  if (played === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(
    played.scenes.map((scene) => scene.calmMoved),
    [false, false],
  );
});

test('the frames of a scene are counted a second, and three pictures of each are written', {
  timeout: TEST_MS,
}, (t) => {
  if (played === undefined) return t.skip(NO_BROWSER);
  for (const scene of played.scenes) assert.ok(scene.fps >= 5 && scene.fps <= 250, `${scene.fps}`);
  for (const name of ['near', 'far']) {
    for (const kind of ['start', 'end', 'calm']) {
      assert.ok(existsSync(join(out, `${name}.${kind}.png`)), `${name}.${kind}`);
    }
  }
});
