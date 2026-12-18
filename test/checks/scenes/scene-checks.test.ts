import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { sceneChecks } from '../../../src/checks/index.ts';
import type { DraftOption } from '../../../src/shared/index.ts';
import { fakeBrowser } from '../../helpers/draft/checks.ts';

const DIR = join('drafts', 'bakery', 'v1');
const SCENES = {
  section: 'stage',
  scenes: [
    { id: 'oven', label: 'The oven', at: 0, wait: 3 },
    { id: 'day', label: 'Loaves by hour', at: 2.5, wait: 4 },
  ],
};
const DENSITY: DraftOption = {
  id: 'density',
  label: 'Density',
  default: 'cosy',
  values: [
    { id: 'cosy', label: 'Cosy' },
    { id: 'tight', label: 'Tight' },
  ],
};
const GOOD = { moved: true, calmMoved: false, fps: 60 };

const input = (options: readonly DraftOption[] = []) => ({
  versionDir: DIR,
  scenes: SCENES,
  baseline: 'filled',
  options,
});

test('each scene is played at both widths in the baseline state, one play at a time', async () => {
  const fake = fakeBrowser(undefined, undefined, (play) => ({
    scenes: play.scenes.map(() => GOOD),
    pageErrors: [],
  }));
  const result = await sceneChecks(fake.browser, input());
  assert.deepEqual(
    fake.plays.map((play) => [play.state, play.width, play.height, play.section]),
    [
      ['filled', 390, 844, 'stage'],
      ['filled', 1280, 900, 'stage'],
    ],
  );
  assert.deepEqual(
    fake.plays[0]?.scenes.map((scene) => [scene.at, scene.wait]),
    [
      [0, 3],
      [2.5, 4],
    ],
  );
  assert.equal(
    fake.plays[0]?.scenes[0]?.start,
    join(DIR, 'build', 'shots', 'scenes', 'oven-390.start.png'),
  );
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.shots[0], {
    scene: 'oven',
    width: 390,
    start: 'build/shots/scenes/oven-390.start.png',
    end: 'build/shots/scenes/oven-390.end.png',
    calm: 'build/shots/scenes/oven-390.calm.png',
    fps: 60,
  });
  assert.equal(result.shots.length, 4);
  assert.equal(fake.closed(), 1);
});

test('each single other value of an option is played too, its findings and pictures tagged', async () => {
  const fake = fakeBrowser(undefined, undefined, (play) => ({
    scenes: play.scenes.map(() => ({ ...GOOD, moved: play.options.density !== 'tight' })),
    pageErrors: [],
  }));
  const result = await sceneChecks(fake.browser, input([DENSITY]));
  assert.deepEqual(
    fake.plays.map((play) => [play.width, play.options]),
    [
      [390, {}],
      [1280, {}],
      [390, { density: 'tight' }],
      [1280, { density: 'tight' }],
    ],
  );
  const tight = result.findings.filter((finding) => finding.rule === 'ui/scene-still');
  assert.equal(tight.length, 4);
  for (const finding of tight)
    assert.deepEqual(finding.options, [{ id: 'density', value: 'tight' }]);
  assert.equal(
    result.shots.find((shot) => shot.options !== undefined)?.start,
    'build/shots/scenes/oven-390.density-tight.start.png',
  );
});

test('page errors of a play are runtime findings, and the session closes when a play throws', async () => {
  const fake = fakeBrowser(undefined, undefined, (play) => ({
    scenes: play.scenes.map(() => GOOD),
    pageErrors: ['boom'],
  }));
  const result = await sceneChecks(fake.browser, input());
  const [found] = result.findings;
  assert.equal(found?.rule, 'runtime/page-error');
  assert.equal(found?.check, 'runtime');
  assert.deepEqual(found?.widths, [390]);

  const broken = fakeBrowser(undefined, undefined, () => {
    throw new Error('crash');
  });
  await assert.rejects(sceneChecks(broken.browser, input()), /crash/);
  assert.equal(broken.closed(), 1);
});

test('a browser that cannot play gives nothing and is closed', async () => {
  const fake = fakeBrowser();
  assert.deepEqual(await sceneChecks(fake.browser, input()), { findings: [], shots: [] });
  assert.equal(fake.closed(), 1);
});
