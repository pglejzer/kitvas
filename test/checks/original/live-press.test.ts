// A control is read while the pointer is down on it.
// Needs Chrome, Edge or Chromium; the test skips when none starts.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { inSession, measureOf, writePage } from '../../helpers/checks/live-measure.ts';
import { tempDir } from '../../helpers/tmp.ts';

test('a control is pressed in a kept state whose focus stands elsewhere, or nowhere', async (t) => {
  await inSession(t, async (session) => {
    const css = '.knob { padding: 8px 16px; } .knob-down:active { opacity: 0.5; }';
    const held = (more: string, mark: string) =>
      `<button type="button" class="knob${more}">Up</button><input value="0"${mark}>`;
    const page = writePage(
      join(tempDir('kitvas-press-'), 'pressed.html'),
      css,
      `<div id="root"><p>${held('', '')}</p></div>`,
    );
    for (const mark of [' data-kv-focus=""', '']) {
      const html = `<p>${held(' knob-down', mark)}</p>`;
      const { frames } = await measureOf(session, page, [
        { state: 'active', control: 0, html, width: 1280 },
      ]);
      const pressed = frames.find(({ state }) => state === 'active');
      const knob = pressed?.facts.nodes.find(({ tag }) => tag === 'button');
      // Failed while focus was moved once the pointer was down: the browser then ends the press.
      assert.deepEqual(
        [knob?.opacity, pressed?.focus?.element ?? null],
        [0.5, mark === '' ? null : 'p > input'],
      );
    }
  });
});

test('a press ends for code that hears it let go on the body', async (t) => {
  await inSession(t, async (session) => {
    const script = [
      '<script>',
      "const step = document.querySelector('button');",
      'let again;',
      "step.addEventListener('mousedown', () => {",
      '  again = setTimeout(() => {',
      '    again = setInterval(() => { step.textContent += "+"; }, 10);',
      '  }, 500);',
      '});',
      "document.body.addEventListener('mouseup', () => clearTimeout(again));",
      '</script>',
    ].join('\n');
    const page = writePage(
      join(tempDir('kitvas-press-'), 'held.html'),
      'button { padding: 8px 16px; }',
      `<div id="root"><p><button type="button">Step</button><button type="button">Next</button></p></div>\n${script}`,
    );
    const { frames } = await measureOf(session, page);
    const last = frames.at(-1);
    const texts = last?.facts.nodes.flatMap(({ text }) => (text ? [text.characters] : []));
    // Failed while the press was let go outside the window, which only the root element hears.
    assert.deepEqual([last?.state, last?.control, texts], ['focus', 1, ['Step', 'Next']]);
  });
});
