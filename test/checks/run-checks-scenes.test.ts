import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkShop, fakeBrowser } from '../helpers/draft/checks.ts';

const SCENES_FILE = JSON.stringify({
  schemaVersion: 1,
  section: 'hero',
  scenes: [{ id: 'oven', label: 'The oven', at: 0, wait: 3 }],
});

test('a version with scenes gets them in its answer, and a still one is a finding on the section', async () => {
  const fake = fakeBrowser(undefined, undefined, (play) => ({
    scenes: play.scenes.map(() => ({ moved: false, calmMoved: false, fps: 60 })),
    pageErrors: [],
  }));
  const shop = checkShop({ browser: fake.browser });
  try {
    shop.write('src/json/scenes.json', `${SCENES_FILE}\n`);
    const report = await shop.check();
    assert.deepEqual(
      report.scenes?.map((shot) => [shot.scene, shot.width]),
      [
        ['oven', 390],
        ['oven', 1280],
      ],
    );
    const still = report.findings.find((finding) => finding.rule === 'ui/scene-still');
    assert.equal(still?.file, 'src/tsx/sections/Hero.tsx');
    assert.deepEqual(still?.widths, [390, 1280]);
  } finally {
    await shop.close();
  }
});

test('a version without scenes has no scenes key and nothing is played', async () => {
  const fake = fakeBrowser(undefined, undefined, (play) => ({
    scenes: play.scenes.map(() => ({ moved: true, calmMoved: false, fps: 60 })),
    pageErrors: [],
  }));
  const shop = checkShop({ browser: fake.browser });
  try {
    const report = await shop.check();
    assert.equal('scenes' in report, false);
    assert.equal(fake.plays.length, 0);
  } finally {
    await shop.close();
  }
});
