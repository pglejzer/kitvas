// The picture the measure takes, on pages a test writes: the room it makes for a shadow at the
// page's end, what it passes over, a page whose script reads its width, a panel the code moved out
// over the example, and what a canvas held. Needs Chrome, Edge or Chromium; the tests skip when none
// starts.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { CANVAS_MARK, originalPage } from '../../../src/checks/domain/kit/original-page.ts';
import { inSession, measureOf, writePage } from '../../helpers/checks/live-measure.ts';
import { tempDir } from '../../helpers/tmp.ts';

// Failed while the page ended at the panel's border box: the shadow below it and beside it was
// cut, the picture 85 x 47.
test("a shadow at the page's own end is in the picture: the page reaches as far as the widened box", async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.panel { position: absolute; width: 85px; height: 47px; background: #e8e6ee; }',
      '.low { top: 1500px; left: 20px; box-shadow: 0 8px 0 0 #3a3a8a; }',
      '.edge { top: 40px; right: 0; box-shadow: 8px 0 0 0 #3a3a8a; }',
    ].join('\n');
    const low = await measureOf(
      session,
      writePage(join(dir, 'low.html'), css, '<div id="root"><div class="panel low"></div></div>'),
    );
    assert.deepEqual([low.pixels.width, low.pixels.height], [85, 55]);
    const edge = await measureOf(
      session,
      writePage(join(dir, 'edge.html'), css, '<div id="root"><div class="panel edge"></div></div>'),
    );
    assert.deepEqual([edge.pixels.width, edge.pixels.height], [93, 47]);
    // At the start edges the page has no room before the panel: the shadow is there all the same.
    const start = await measureOf(
      session,
      writePage(
        join(dir, 'start.html'),
        '.panel { position: absolute; top: 0; left: 0; width: 85px; height: 47px; background: #e8e6ee; box-shadow: -8px -8px 0 0 #3a3a8a; }',
        '<div id="root"><div class="panel"></div></div>',
      ),
    );
    assert.deepEqual([start.pixels.width, start.pixels.height], [93, 55]);
  });
});

test('an element clipped to nothing first in the root is passed over: the picture is of the example after it', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.panel { display: block; width: 120px; height: 40px; background: #e8e6ee; }',
      // A focus trap's anchors, which its code puts beside the panel in the panel's parent.
      '.anchor { position: absolute; left: 0; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); }',
    ].join('\n');
    const anchor = '<div class="anchor"></div>';
    const body = `<div id="root">${anchor}<div class="panel"></div>${anchor}</div>`;
    const { pixels } = await measureOf(session, writePage(join(dir, 'beside.html'), css, body));
    assert.deepEqual([pixels.width, pixels.height], [120, 40]);
  });
});

// Failed while the room for the shot widened the example too: the bar's own script saw it wider
// than it was at the start and painted it another colour.
test('a page whose script changes the example when it gets wider keeps its look in the picture', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.bar { height: 40px; overflow: hidden; background: #0000ff; }',
      '.bar.wider { background: #ff0000; }',
      // Wider than the window: the shot makes room for it.
      '.reel { width: 1600px; height: 20px; }',
      // Matches only an empty style attribute, as one left behind on the root would be.
      '#root[style=""] .bar { outline: 2px solid #ff0000; }',
    ].join('\n');
    const body = [
      '<div id="root"><div class="bar"><div class="reel"></div></div></div>',
      '<script>',
      "const bar = document.querySelector('.bar');",
      'const start = bar.offsetWidth;',
      'new ResizeObserver(() => {',
      "  if (bar.offsetWidth > start) bar.classList.add('wider');",
      '}).observe(bar);',
      '</script>',
    ].join('\n');
    const report = await measureOf(session, writePage(join(dir, 'bar.html'), css, body));
    const { width, height, data } = report.pixels;
    assert.deepEqual([width, height], [1600, 40]);
    assert.deepEqual([...data.subarray(0, 3)], [0, 0, 255]);
    assert.deepEqual(report.frames[0]?.outlines, []);
  });
});

// Failed while the panel lay over the bar: an original holds what stands in the root alone.
test('a panel the code moved out of the root covers neither the picture nor the control under it', async (t) => {
  await inSession(t, async (session) => {
    const css = [
      '.bar { width: 200px; height: 40px; border: 0; padding: 0; background: #0000ff; }',
      '.bar:hover { background: #00ff00; }',
      '.panel { position: fixed; inset: 0; background: #ff0000; }',
    ].join('\n');
    // The panel stands in a box, or in an element that makes none.
    for (const display of ['block', 'contents']) {
      const body = `<div id="root"><button class="bar"></button></div><div style="display: ${display}"><div class="panel"></div></div>`;
      const page = writePage(join(tempDir('kitvas-measure-'), 'over.html'), css, body);
      const { pixels, frames } = await measureOf(session, page);
      assert.deepEqual([...pixels.data.subarray(0, 3)], [0, 0, 255], display);
      assert.ok(
        frames.some(({ state }) => state === 'hover'),
        `the pointer reaches the bar: ${display}`,
      );
    }
  });
});

test('what a canvas held when its original was read is drawn on the original page', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    // One blue pixel, and a canvas of one pixel shown larger.
    const blue =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNgYPj/HwADAgH/p7o7VwAAAABJRU5ErkJggg==';
    const markup = `<canvas width="1" height="1" ${CANVAS_MARK}="${blue}" style="display: block; width: 60px; height: 20px;"></canvas>`;
    const page = join(dir, 'canvas.html');
    const base = `${pathToFileURL(dir).href}/`;
    writeFileSync(page, originalPage({ markup, styles: [], base, frame: '', shell: undefined }));
    // The markup of the page itself, and the one its run kept at this width.
    const kept = { state: 'rest', control: -1, width: 1280, html: markup } as const;
    for (const states of [[], [kept]]) {
      const { pixels } = await measureOf(session, page, states);
      assert.deepEqual([pixels.width, pixels.height], [60, 20]);
      assert.deepEqual([...pixels.data.subarray(0, 3)], [0, 0, 255], `${states.length} kept`);
    }
    // A script of the page that grows the canvas where it is drawn once the page has loaded.
    const grows =
      "<script>addEventListener('load', () => { const [canvas] = document.getElementsByTagName('canvas'); if (canvas.getContext('2d').getImageData(0, 0, 1, 1).data[2] === 255) canvas.style.height = '40px'; });</script>";
    const loaded = join(dir, 'loaded.html');
    const grown = `${markup}${grows}`;
    writeFileSync(
      loaded,
      originalPage({ markup: grown, styles: [], base, frame: '', shell: undefined }),
    );
    const { pixels } = await measureOf(session, loaded, []);
    // Failed while the picture was asked for only once the page had loaded: a shot taken at once
    // showed an empty canvas.
    assert.deepEqual([pixels.width, pixels.height], [60, 40]);
  });
});
