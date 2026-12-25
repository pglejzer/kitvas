// What is no control by its markup though the page's code hears a press or the pointer on it (a day
// of a calendar, a title that opens a menu): the walk of a package's run visits it after the
// controls and says where it stands, and the judge visits the element of that place in the copy.
// Needs Chrome, Edge or Chromium; the tests skip when none starts.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { EXAMPLE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import type { BrowserSession, ScriptedState } from '../../../src/checks/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { inSession, measureOf, writePage } from '../../helpers/checks/live-measure.ts';
import { tempDir } from '../../helpers/tmp.ts';

/** Days a click picks, one of no use, a button in a row that hears too, and a title under the pointer. */
const DAYS = [
  '<ul class="days">',
  '<li class="day off">1</li>',
  '<li class="day">2</li>',
  '<li class="day">3</li>',
  '<li class="row"><button>All</button></li>',
  '</ul>',
  '<p class="title">Month</p>',
].join('');
const CODE = [
  "for (const day of document.querySelectorAll('.day:not(.off), .row'))",
  "  day.addEventListener('click', () => day.classList.add('picked'));",
  "const title = document.querySelector('.title');",
  "title.addEventListener('mouseenter', () => title.classList.add('open'));",
  "title.addEventListener('mouseleave', () => title.classList.remove('open'));",
  // It lays itself out once let go: what stands then is no state of a focus it cannot take.
  "title.addEventListener('mousedown', () => {",
  "  addEventListener('mouseup', () => title.classList.add('let-go'), { once: true });",
  '});',
].join('\n');
const CSS = '.days, p { font: 14px/20px Arial, sans-serif; } .picked, .open { color: #a00; }';

/** What the walk of a run keeps of the days, their code being `code`, each state as `said` writes it. */
const walked = (session: BrowserSession, code: string, said: string) =>
  session.run?.({
    dir: PLUGIN_ROOT,
    css: [CSS],
    script: [
      'const mount = () => {',
      `  document.body.innerHTML = \`<div ${EXAMPLE_MARK}="Days.1">${DAYS}</div>\`;`,
      `  ${code}`,
      '};',
      'mount();',
      `const read = () => document.querySelector('[${EXAMPLE_MARK}]').innerHTML;`,
      'const original = read();',
      'globalThis.probe = () => ({',
      `  walk: [{ key: 'Days.1', within: '[${EXAMPLE_MARK}] > *' }],`,
      '  open: () => null,',
      '  again: mount,',
      '  read,',
      '  original: () => original,',
      `  end: (states) => states['Days.1'].map(({ state, control, on, html }) => ${said}),`,
      '});',
    ].join('\n'),
    call: 'probe',
    input: null,
    timeoutMs: 20_000,
    walk: { controls: 4, ms: 20_000, windows: [{ width: 1280, height: 900 }] },
  });

test("the walk visits what the package's code hears a press or the pointer on, the first of each kind, after the controls", async (t) => {
  await inSession(t, async (session) => {
    const said =
      '[state, control, on ?? null, /class="([^"]*(?:picked|open|let-go))"/.exec(html)?.[1] ?? null]';
    assert.deepEqual(await walked(session, CODE, said), {
      state: 'returned',
      errors: [],
      // Failed while only the button was visited: no day was ever picked, no title ever opened.
      value: [
        ['hover', 5, 'p 0', 'title open'],
        ['active', 5, 'p 0', 'title open'],
        ['click', 0, null, 'row picked'],
        ['click', 4, 'li 1', 'day picked'],
        ['click', 5, 'p 0', 'title open let-go'],
      ],
    });
  });
});

// Failed while each number up to the last was visited: what the button's code left behind was kept as
// a focus of the three numbers between it and the first day, which stand for nothing.
test('a number no control stands under is not visited', async (t) => {
  await inSession(t, async (session) => {
    const left = [
      CODE,
      "const button = document.querySelector('button');",
      "button.addEventListener('blur', () => button.classList.add('left'));",
    ].join('\n');
    const report = await walked(session, left, '`${state} ${control}`');
    const kept = report?.state === 'returned' ? (report.value as string[]) : [];
    assert.deepEqual(
      kept.filter((one) => /^(focus|active) /.test(one)),
      ['focus 0', 'active 4', 'active 5'],
    );
  });
});

test('the judge visits the element of that place in the copy, and swaps the state in where the original stands', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-heard-');
    const root = `<div id="root">${DAYS}</div>`;
    const heard = [{ control: 4, on: 'li 1' }];
    const state = (kind: ScriptedState['state']): ScriptedState => ({
      state: kind,
      control: 4,
      on: 'li 1',
      html: DAYS.replace('"day">2', '"day picked">2'),
      width: 1280,
    });
    const code = `\n<script>${CODE}</script>`;
    const copy = writePage(join(dir, 'copy.html'), CSS, root + code);
    const original = writePage(join(dir, 'original.html'), CSS, root);
    const mine = await measureOf(session, copy, undefined, [4], heard);
    const theirs = await measureOf(session, original, [state('click')], undefined, heard);
    const clicked = (from: typeof mine) => from.frames.filter((one) => one.state === 'click');
    assert.equal(clicked(mine).length, 1);
    assert.deepEqual(clicked(mine)[0]?.facts, clicked(theirs)[0]?.facts);
    assert.notDeepEqual(clicked(mine)[0]?.facts, mine.frames[0]?.facts);
  });
});

test('the clock begins again before each click, in the run and in the judge, so what a click asks of it is the same', async (t) => {
  await inSession(t, async (session) => {
    // The day clicked says the second it was clicked at.
    const says = [
      "for (const day of document.querySelectorAll('.day:not(.off)')) day.addEventListener(",
      "  'click', () => { day.textContent = `second ${new Date().getSeconds()}`; });",
    ].join('\n');
    const said = "state + ' ' + /second \\d+/.exec(html)?.[0]";
    const report = await walked(session, says, said);
    const kept = report?.state === 'returned' ? (report.value as string[]) : [];
    // Failed while the clock ran on from the page's beginning: a run's page lives long before a click.
    assert.deepEqual(
      kept.filter((one) => one.startsWith('click')),
      ['click second 0'],
    );
    // The judge's page waits two seconds before its code is there to be clicked.
    const late = `<script>const until = performance.now() + 2000; while (performance.now() < until);${says}</script>`;
    const file = join(tempDir('kitvas-clock-'), 'copy.html');
    const copy = writePage(file, CSS, `<div id="root">${DAYS}</div>${late}`);
    const measured = await measureOf(session, copy, undefined, [4], [{ control: 4, on: 'li 1' }]);
    const clicked = measured.frames.find((one) => one.state === 'click');
    assert.match(JSON.stringify(clicked?.facts), /"second 0"/);
  });
});
