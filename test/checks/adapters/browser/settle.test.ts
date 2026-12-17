// `settle` in a real page: a state an event sets over several turns (a frame, a timer, another timer)
// is read once it is done, not after the two frames. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { watchWaits } from '../../../../src/checks/adapters/browser/prepare.ts';
import { settle } from '../../../../src/checks/adapters/browser/settle.ts';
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
 * `settle` returned. With `early` the page is watched first, as `prepare` does, and settle is asked
 * to end early.
 */
async function read(
  start: string,
  early = false,
  result = 'document.body.innerHTML',
): Promise<string> {
  const script = [
    `const settle = ${settle.toString()};`,
    `const watchWaits = ${watchWaits.toString()};`,
    'globalThis.probe = async () => {',
    early ? '  watchWaits();' : '',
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
