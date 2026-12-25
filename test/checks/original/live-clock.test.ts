// An original and its copy are read at the same moment: the clock of the measured page and of the
// page a package runs in begins at one time, what a script moves without an end stands still, and
// what the pointer or focus starts by a timer is over.
// Needs Chrome, Edge or Chromium; the tests skip when none starts.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { EXAMPLE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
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
    assert.deepEqual(report, { state: 'returned', errors: [], value: TOLD });
  });
});

test('what a script moves without an end is read where it stands with no motion', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-endless-');
    const css = '.track { width: 200px; font: 14px/20px Arial, sans-serif; background: #dde; }';
    const root = '<div id="root"><button class="track">Slides</button></div>';
    const script = [
      '<script>',
      "const track = document.querySelector('.track');",
      'const motion = track.animate(',
      "  [{ transform: 'translateX(0)' }, { transform: 'translateX(100px)' }],",
      '  { duration: 1000, iterations: Infinity },',
      ');',
      // The pointer holds the track, which goes on once the pointer left.
      "track.addEventListener('mouseenter', () => motion.pause());",
      "track.addEventListener('mouseleave', () => motion.play());",
      '</script>',
    ].join('\n');
    const moved = await measureOf(session, writePage(join(dir, 'm.html'), css, root + script));
    const still = await measureOf(session, writePage(join(dir, 's.html'), css, root));
    // Failed while only the animations of CSS were off: the track was read part of its way.
    assert.deepEqual(
      moved.frames.map(({ state, facts }) => [state, facts]),
      still.frames.map(({ state, facts }) => [state, facts]),
    );
  });
});

test('what the scroll moves is read where it stands with no motion', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-scrolled-');
    const css = '.pane { width: 200px; height: 40px; background: #dde; }';
    const root = '<div id="root"><div class="box"><div class="pane"></div></div></div>';
    const script = [
      '<script>',
      "const [box, pane] = ['.box', '.pane'].map((one) => document.querySelector(one));",
      'pane.animate(',
      "  [{ transform: 'translateX(90px)' }, { transform: 'translate(90px, 80px)' }],",
      "  { timeline: new ViewTimeline({ subject: box, axis: 'block' }), fill: 'both' },",
      ');',
      '</script>',
    ].join('\n');
    const moved = await measureOf(session, writePage(join(dir, 'm.html'), css, root + script));
    const still = await measureOf(session, writePage(join(dir, 's.html'), css, root));
    // Failed while only what repeats for ever was cancelled: its end is a share of the scroll.
    assert.ok(Buffer.from(moved.pixels.data).equals(Buffer.from(still.pixels.data)));
    assert.deepEqual(moved.frames[0]?.facts, still.frames[0]?.facts);
  });
});

/** A menu's button that says it is open 200 ms after the pointer, or focus, comes to it. */
const LATE = [
  "const button = document.querySelector('.late');",
  'const say = (open) => () =>',
  "  setTimeout(() => button.setAttribute('aria-expanded', String(open)), 200);",
  "for (const name of ['mouseenter', 'focus']) button.addEventListener(name, say(true));",
  "for (const name of ['mouseleave', 'blur']) button.addEventListener(name, say(false));",
].join('\n');
const LATE_BUTTON = '<button class="late" aria-expanded="false">Menu</button>';

test('a state the pointer or focus starts by a timer is read once the timer is over', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-late-'), 'late.html'),
      '.late { font: 14px/20px Arial, sans-serif; }',
      `<div id="root">${LATE_BUTTON}</div>\n<script>${LATE}</script>`,
    );
    const { frames } = await measureOf(session, page);
    // Failed while a timer due within 50 ms was the last one waited for.
    assert.deepEqual(
      frames.map(({ state, scripted }) => [state, scripted]),
      [
        ['rest', false],
        ['hover', true],
        ['active', true],
        ['focus', true],
      ],
    );
  });
});

test("the walk of a package's example reads such a state at the same moment", async (t) => {
  await inSession(t, async (session) => {
    const report = await session.run?.({
      dir: PLUGIN_ROOT,
      css: [],
      script: [
        `document.body.innerHTML = '<div ${EXAMPLE_MARK}="Late.1">${LATE_BUTTON}</div>';`,
        LATE,
        `const read = () => document.querySelector('[${EXAMPLE_MARK}]').innerHTML;`,
        'globalThis.probe = () => ({',
        `  walk: [{ key: 'Late.1', within: '[${EXAMPLE_MARK}]' }],`,
        '  open: () => null,',
        '  again: () => undefined,',
        '  read,',
        '  original: read,',
        '  end: (states) =>',
        "    states['Late.1'].map(({ state, html }) => [state, html.includes('expanded=\"true\"')]),",
        '});',
      ].join('\n'),
      call: 'probe',
      input: null,
      timeoutMs: 20_000,
      walk: { controls: 4, ms: 10_000, windows: [{ width: 1280, height: 900 }] },
    });
    assert.deepEqual(report, {
      state: 'returned',
      errors: [],
      value: [
        ['hover', true],
        ['active', true],
        ['focus', true],
        ['click', true],
      ],
    });
  });
});

test('a drawing that turns without an end by its own markup is read at its start', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-turning-');
    const css = '.mark { width: 40px; height: 40px; }';
    const turn =
      '<animateTransform attributeName="transform" type="rotate" from="0 20 20" to="360 20 20" ' +
      'dur="1s" repeatCount="indefinite"></animateTransform>';
    const root = (inside: string) =>
      `<div id="root"><svg class="mark" viewBox="0 0 40 40"><g><rect x="4" y="8" width="30" height="6" fill="#a00"></rect>${inside}</g></svg></div>`;
    // Two that end, each begun by the other's end, move without an end too.
    const chain =
      '<animate id="grow" attributeName="opacity" from="0.2" to="0.9" dur="0.3s" begin="0s;back.end"></animate>' +
      '<animate id="back" attributeName="opacity" from="0.9" to="0.2" dur="0.3s" begin="grow.end"></animate>';
    const faint = '<animate attributeName="opacity" values="0.2" dur="9s"></animate>';
    const shot = async (name: string, inside: string) =>
      Buffer.from(
        (await measureOf(session, writePage(join(dir, name), css, root(inside)))).pixels.data,
      );
    assert.ok((await shot('m.html', turn)).equals(await shot('s.html', '')));
    assert.ok((await shot('c.html', chain)).equals(await shot('f.html', faint)));
  });
});
