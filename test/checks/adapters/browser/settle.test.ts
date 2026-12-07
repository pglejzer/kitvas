// `settle` in a real page: a state an event sets over several turns (a frame, a timer, another timer)
// is read once it is done, not after the two frames. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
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

/** The body after `start` ran in the page and `settle` returned. */
async function read(start: string): Promise<string> {
  const script = [
    `const settle = ${settle.toString()};`,
    'globalThis.probe = async () => {',
    start,
    '  await settle();',
    '  return document.body.innerHTML;',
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
