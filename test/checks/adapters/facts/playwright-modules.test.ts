// The modules of a page read through the survey, on the fixture site's `modules.html`
// (test/fixtures/site/, read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { measureFacts } from '../../../../src/checks/adapters/facts/playwright-facts.ts';
import { readModules } from '../../../../src/checks/adapters/facts/playwright-modules.ts';
import type { PageModule } from '../../../../src/checks/domain/rework/modules.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { pngSize } from '../png.ts';
import { NO_BROWSER, openSession, refusing, type Site, serveSite } from '../site.ts';
import { closeBrowser, openBrowser, withFixture } from './fixture-page.ts';

const TEST_MS = 120_000;

let session: BrowserSession | undefined;
let site: Site;

before(async () => {
  site = await serveSite();
  session = await openSession();
  await openBrowser();
});

after(async () => {
  await closeBrowser();
  await session?.close();
  await site.close();
});

// Failed with no module at all: on a form, a field named `children` answers `element.children`, so
// the walk saw nothing in it, or the options of the select.
test('the cards in a form with a field named children are found', {
  timeout: TEST_MS,
}, async (t) => {
  const card =
    '<div style="width:200px;height:100px;border:1px solid"><h3>Room</h3><p>Two</p></div>';
  const fields = ['<input name="children">', '<select name="children"><option>0</option></select>'];
  const read = await withFixture(
    'reveal.html',
    async (page) => {
      const found: [string, number][][] = [];
      for (const field of fields) {
        await page.setContent(`<form>${field}${card.repeat(3)}</form>`);
        await measureFacts(page, { root: 'page' });
        const modules = await page.evaluate(readModules, { max: 9, parts: 9 });
        found.push(modules.map(({ module }) => [module.kind, module.count]));
      }
      return found;
    },
    1280,
  );
  if (read === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(read, [[['repeated', 3]], [['repeated', 3]]]);
});

/** The modules of the page at 1280 px, asked for with a folder for their pictures or not. */
async function survey(asked: boolean): Promise<{ modules: PageModule[]; folder: string } | null> {
  const open = session;
  if (open?.survey === undefined) return null;
  const root = tempDir('kitvas-modules-');
  const folder = join(root, 'modules');
  const report = await open.survey({
    url: `${site.origin}/modules.html`,
    width: 1280,
    height: 800,
    shot: join(root, 'shots', '1280.png'),
    ...(asked ? { modules: folder } : {}),
    policy: refusing(),
  });
  assert.equal(report.state, 'surveyed', JSON.stringify(report));
  return { modules: report.state === 'surveyed' ? report.modules : [], folder };
}

const INK = '#111111';

test('the cards, figures, panels and tiles of a page are found down the page, and nothing else', {
  timeout: TEST_MS,
}, async (t) => {
  const result = await survey(true);
  if (result === null) return t.skip(NO_BROWSER);
  const { modules, folder } = result;
  assert.deepEqual(
    modules.map(({ id, kind, count, near, measures }) => [id, kind, count, near, measures.size]),
    [
      ['module-1', 'repeated', 4, 'Popular', [300, 246]],
      ['module-2', 'repeated', 3, 'Classes', [260, 194]],
      ['module-3', 'repeated', 3, 'In numbers', [300, 72]],
      ['module-4', 'single', 1, 'Order', [360, 224]],
      ['module-5', 'repeated', 3, 'Mugs', [200, 80]],
      ['module-6', 'repeated', 3, 'Plates', [200, 80]],
      ['module-7', 'repeated', 3, 'Bowls', [200, 80]],
    ],
  );
  // Each picture is cut out of the page at the size of its module.
  assert.equal(readdirSync(folder).length, 7);
  for (const { id, picture, measures } of modules) {
    assert.equal(picture, `modules/${id}.png`);
    assert.deepEqual(pngSize(readFileSync(join(folder, `${id}.png`))), measures.size);
  }
});

test('a card in a wrapper has the border of the card and the padding of the body that fills it', {
  timeout: TEST_MS,
}, async (t) => {
  const result = await survey(true);
  if (result === null) return t.skip(NO_BROWSER);
  const [card, plan, figure, panel] = result.modules;
  assert.deepEqual(card?.measures, {
    size: [300, 246],
    padding: [16, 16, 16, 16],
    gap: [8, 8],
    layout: 'column',
    ground: '#ffffff',
    border: '1px solid #cccccc',
    radius: 8,
    shadow: null,
    parts: [
      { kind: 'picture', size: [266, 100] },
      { kind: 'heading', size: [266, 24], fontSize: 20, weight: 600, colour: INK },
      { kind: 'text', size: [266, 24], fontSize: 16, weight: 400, colour: INK },
      { kind: 'action', size: [266, 40], fontSize: 16, weight: 600, colour: '#ffffff' },
    ],
    columns: 3,
    between: [20, 30],
  });
  // The box inside a repeated card is part of it, never a module of its own.
  assert.deepEqual(
    plan?.measures.parts.map(({ kind, size }) => [kind, size]),
    [
      ['heading', [216, 24]],
      ['text', [216, 24]],
      ['heading', [174, 24]],
      ['text', [174, 24]],
    ],
  );
  assert.deepEqual(
    [plan?.measures.layout, plan?.measures.padding, plan?.measures.border, plan?.measures.between],
    ['block', [20, 20, 20, 20], '2px solid #222222', [0, 24]],
  );
  // Large text is a heading whatever its tag; the lines stand between the figures.
  assert.deepEqual(figure?.measures, {
    size: [300, 72],
    padding: [0, 24, 0, 24],
    gap: [0, 0],
    layout: 'block',
    ground: null,
    border: null,
    radius: 0,
    shadow: null,
    parts: [
      { kind: 'heading', size: [252, 48], fontSize: 40, weight: 700, colour: INK },
      { kind: 'text', size: [252, 24], fontSize: 16, weight: 400, colour: INK },
    ],
    columns: 3,
    between: [0, 0],
  });
  assert.deepEqual(panel?.measures, {
    size: [360, 224],
    padding: [24, 24, 24, 24],
    gap: [12, 12],
    layout: 'grid',
    ground: '#fafafa',
    border: null,
    radius: 12,
    shadow: 'rgba(0, 0, 0, 0.2) 0px 2px 8px 0px',
    parts: [
      { kind: 'heading', size: [312, 32], fontSize: 24, weight: 600, colour: INK },
      { kind: 'text', size: [312, 24], fontSize: 16, weight: 400, colour: INK },
      { kind: 'field', size: [312, 40], fontSize: 16, weight: 400, colour: INK },
      { kind: 'action', size: [312, 44], fontSize: 16, weight: 400, colour: '#0044cc' },
    ],
  });
});

test('a survey that is not asked for modules reads none', { timeout: TEST_MS }, async (t) => {
  const result = await survey(false);
  if (result === null) return t.skip(NO_BROWSER);
  assert.deepEqual(result.modules, []);
  assert.equal(existsSync(result.folder), false);
});
