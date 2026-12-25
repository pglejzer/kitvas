// `settle` and `timersOver` in a real page: a state an event sets over several turns (a frame, a timer, another timer)
// is read once it is done, not after the two frames. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { holdTimers, settle, timersOver } from '../../../../src/checks/adapters/browser/settle.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER, openSession } from '../site.ts';

let session: BrowserSession | undefined;
before(async () => {
  session = await openSession();
});
after(async () => {
  await session?.close();
});

/**
 * The body (or `result`, an expression read after the wait) once `start` ran in the page and
 * `settle` returned, asked to end early with `early`.
 */
async function read(
  start: string,
  early = false,
  result = 'document.body.innerHTML',
): Promise<string> {
  const script = [
    `const settle = ${settle.toString()};`,
    `const timersOver = ${timersOver.toString()};`,
    `const holdTimers = ${holdTimers.toString()};`,
    'globalThis.probe = async () => {',
    '  const from = performance.now();',
    start,
    `  await settle(${early});`,
    `  return String(${result});`,
    '};',
  ].join('\n');
  const report = await session?.run?.({
    dir: PLUGIN_ROOT,
    css: [],
    script,
    call: 'probe',
    input: null,
    timeoutMs: 20000,
  });
  if (report?.state !== 'returned' || typeof report.value !== 'string')
    throw new Error(`not read: ${JSON.stringify(report)}`);
  return report.value;
}

test('a panel shown on one frame whose field is focused after the next frame is read done', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const body = await read(
    [
      '  requestAnimationFrame(() => {',
      "    const panel = document.createElement('div');",
      "    panel.id = 'panel';",
      '    document.body.append(panel);',
      '    setTimeout(() => panel.setAttribute("data-placed", "yes"), 20);',
      '    setTimeout(() => panel.setAttribute("data-focused", "yes"), 70);',
      '  });',
    ].join('\n'),
  );
  assert.match(body, /data-placed="yes"/, body);
  assert.match(body, /data-focused="yes"/, body);
});

test('a class added by a timer started by a timer is read done', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const body = await read(
    [
      "  const box = document.body.appendChild(document.createElement('div'));",
      '  setTimeout(() => {',
      '    box.classList.add("half");',
      '    setTimeout(() => box.classList.add("whole"), 40);',
      '  }, 40);',
    ].join('\n'),
  );
  assert.match(body, /half/, body);
  assert.match(body, /whole/, body);
});

test('with early, a state a timer sets 20 ms after the call is still read', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const body = await read(
    [
      "  const box = document.body.appendChild(document.createElement('div'));",
      '  setTimeout(() => box.classList.add("late"), 20);',
    ].join('\n'),
    true,
  );
  assert.match(body, /late/, body);
});

test('with early, a state set by a chain of two timers is still read', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const body = await read(
    [
      "  const box = document.body.appendChild(document.createElement('div'));",
      '  setTimeout(() => {',
      '    box.classList.add("half");',
      '    setTimeout(() => box.classList.add("whole"), 40);',
      '  }, 40);',
    ].join('\n'),
    true,
  );
  assert.match(body, /half/, body);
  assert.match(body, /whole/, body);
});

test('with early, a running animation keeps the full wait', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  // The full wait is two frames and 50 ms of quiet; ending early would leave after the frames alone.
  const took = await read(
    [
      "  const box = document.body.appendChild(document.createElement('div'));",
      '  box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 2000 });',
    ].join('\n'),
    true,
    'performance.now() - from',
  );
  assert.ok(Number(took) >= 50, `left after ${took} ms`);
});

test('what a press started by a chain of timers is over once timersOver returns, however long one waits', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const body = await read(
    [
      "  const box = document.body.appendChild(document.createElement('div'));",
      '  setTimeout(() => {',
      '    box.classList.add("fading");',
      '    setTimeout(() => box.classList.add("gone"), 280);',
      '  }, 250);',
      '  await timersOver();',
    ].join('\n'),
    true,
  );
  assert.match(body, /fading gone/, body);
});

test('timersOver does not wait for a timer far away, and leaves a page whose timers never end after a second or its frames', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const waited = (start: string) =>
    read(
      [
        start,
        '  const asked = performance.now();',
        '  await timersOver();',
        '  const took = performance.now() - asked;',
      ].join('\n'),
      true,
      'took',
    );
  assert.ok(Number(await waited('  setTimeout(() => undefined, 5000);')) < 200);
  const endless = Number(await waited('  const tick = () => setTimeout(tick, 50); tick();'));
  assert.ok(endless >= 1000, `left after ${endless} ms`);
});

// Failed while the wait was a second whatever the page drew in it: a slow computer read the move halfway.
test('what a page moves over thirty slow frames has arrived once timersOver returns', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const moved = await read(
    [
      '  let moved = 0;',
      '  const move = () => {',
      '    const end = performance.now() + 50;',
      '    while (performance.now() < end);',
      '    moved += 1;',
      '    if (moved < 30) requestAnimationFrame(move);',
      '  };',
      '  requestAnimationFrame(move);',
      '  await timersOver(600);',
    ].join('\n'),
    true,
    'moved',
  );
  assert.equal(moved, '30');
});

test('with a longer look ahead, what a page asked for as it opened has come', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const body = await read(
    [
      "  const box = document.body.appendChild(document.createElement('div'));",
      '  setTimeout(() => box.classList.add("filled"), 700);',
      '  await timersOver(1000);',
    ].join('\n'),
    true,
  );
  assert.match(body, /filled/, body);
});

test('a state read after a panel came in: what its animation ends with is waited for', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  for (const early of [false, true]) {
    const body = await read(
      [
        "  const box = document.body.appendChild(document.createElement('div'));",
        '  const entrance = box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });',
        '  entrance.onfinish = () => box.classList.add("in");',
      ].join('\n'),
      early,
    );
    assert.match(body, /class="in"/, body);
  }
});

// Failed while the wait ended as soon as the animation did: its page hears of that at the next frame.
test('on a busy page too, what an animation ends with is waited for', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  for (const duration of [110, 130, 150]) {
    const body = await read(
      [
        "  const box = document.body.appendChild(document.createElement('div'));",
        `  const entrance = box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ${duration} });`,
        '  entrance.onfinish = () => box.classList.add("in");',
        '  const work = () => {',
        '    const end = performance.now() + 90;',
        '    while (performance.now() < end);',
        '    if (end - from < 1000) setTimeout(work, 1);',
        '  };',
        '  work();',
      ].join('\n'),
    );
    assert.match(body, /class="in"/, `${duration} ms: ${body}`);
  }
});

test('a long timer set while the pointer is held down, and a step it repeats, waits until it is let go, and none runs that was cleared', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const ran = await read(
    [
      '  const ran = [];',
      '  const frames = async (ms) => {',
      '    const end = performance.now() + ms;',
      '    while (performance.now() < end) await new Promise((done) => requestAnimationFrame(done));',
      '  };',
      "  setTimeout(() => ran.push('set before'), 300);",
      '  holdTimers(true);',
      "  setTimeout(() => ran.push('short'), 100);",
      "  setTimeout(() => ran.push('long'), 300);",
      "  const repeat = setTimeout(() => ran.push('repeat'), 300);",
      "  const step = () => { ran.push('step'); steps = setTimeout(step, 200); };",
      '  let steps = setTimeout(step, 200);',
      '  await frames(450);',
      "  ran.push('up');",
      '  clearTimeout(repeat);',
      '  clearTimeout(steps);',
      '  holdTimers(false);',
      '  await frames(60);',
    ].join('\n'),
    false,
    'ran',
  );
  assert.equal(ran, 'short,step,set before,up,long');
});
