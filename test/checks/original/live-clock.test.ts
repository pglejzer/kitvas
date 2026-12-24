// An original and its copy are read at the same moment: the clock of the measured page and of the
// page a package runs in begins at one time, and what a script moves without an end stands still.
// Needs Chrome, Edge or Chromium; the tests skip when none starts.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { inSession, measureOf, writePage } from '../../helpers/checks/live-measure.ts';
import { tempDir } from '../../helpers/tmp.ts';

/** What a page's own code reads of its clock; it never ends where the clock stands still. */
const TELL = [
  'const tell = () => {',
  '  const now = new Date();',
  '  const from = Date.now();',
  '  while (Date.now() - from < 50);',
  '  const day = new Date(2020, 1, 1);',
  '  return [',
  "    [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-'),",
  "    [now.getHours(), now.getMinutes()].join(':'),",
  "    Date().includes('Jan 15 2026 10:30'),",
  "    [day.getFullYear(), day.getMonth() + 1, day.getDate()].join('-'),",
  '    ...[now, day].flatMap((one) => [one instanceof Date, one.constructor === Date]),',
  "  ].join(' ');",
  '};',
].join('\n');
const TOLD = '2026-1-15 10:30 true 2020-2-1 true true true true';

test('a measured page begins at one fixed moment, and its clock runs on', async (t) => {
  await inSession(t, async (session) => {
    const script = `<script>${TELL}\ndocument.querySelector('p').textContent = tell();</script>`;
    const page = writePage(
      join(tempDir('kitvas-clock-'), 'clock.html'),
      'p { font: 14px/20px Arial, sans-serif; }',
      `<div id="root"><p></p></div>\n${script}`,
    );
    const { frames } = await measureOf(session, page);
    const texts = frames[0]?.facts.nodes.flatMap(({ text }) => (text ? [text.characters] : []));
    assert.deepEqual(texts, [TOLD]);
  });
});

test('the page a package runs in begins at the same moment', async (t) => {
  await inSession(t, async (session) => {
    const report = await session.run?.({
      dir: PLUGIN_ROOT,
      css: [],
      script: `${TELL}\nglobalThis.probe = tell;`,
      call: 'probe',
      input: null,
      timeoutMs: 20_000,
    });
    assert.deepEqual(report, { state: 'returned', value: TOLD });
  });
});

test('what a script moves without an end is read where it stands with no motion', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-endless-');
    const css = '.track { width: 200px; font: 14px/20px Arial, sans-serif; background: #dde; }';
    const root = '<div id="root"><div class="track">Slides</div></div>';
    const script = [
      '<script>',
      "document.querySelector('.track').animate(",
      "  [{ transform: 'translateX(0)' }, { transform: 'translateX(100px)' }],",
      '  { duration: 1000, iterations: Infinity },',
      ');',
      '</script>',
    ].join('\n');
    const moved = await measureOf(session, writePage(join(dir, 'm.html'), css, root + script));
    const still = await measureOf(session, writePage(join(dir, 's.html'), css, root));
    // Failed while only the animations of CSS were off: the track was read part of its way.
    assert.deepEqual(moved.frames[0]?.facts, still.frames[0]?.facts);
  });
});
