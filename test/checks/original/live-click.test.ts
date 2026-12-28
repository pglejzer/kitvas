// A copy is clicked where its package's run kept a click, and what an action opens outside its root
// is read with it, held to the markup the run kept. Needs Chrome, Edge or Chromium; a test skips
// when none starts.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { compareLayers } from '../../../src/checks/domain/kit/original-compare.ts';
import type { MeasureState } from '../../../src/checks/index.ts';
import {
  inSession,
  type Measured,
  measureOf,
  writePage,
} from '../../helpers/checks/live-measure.ts';
import { tempDir } from '../../helpers/tmp.ts';

const CSS = [
  'button { padding: 8px 16px; }',
  '.pane { position: fixed; right: 20px; bottom: 20px; padding: 12px; background: #fff; }',
].join('\n');
const BUTTONS = '<button type="button">Open</button><button type="button">Close</button>';

/** A page of two buttons, with a script of its own when it is a copy. */
function pageOf(name: string, script = ''): string {
  const body = `<div id="root"><p>${BUTTONS}</p></div>${script && `<script>${script}</script>`}`;
  return writePage(join(tempDir('kitvas-click-'), `${name}.html`), CSS, body);
}

/** A copy whose `event` on its first button opens a pane that says `text` at the end of the page. */
const opens = (event: string, text: string): string => `
  let pane;
  const [open, close] = document.querySelectorAll('button');
  open.addEventListener('${event}', () => {
    pane = document.createElement('div');
    pane.className = 'pane';
    pane.textContent = '${text}';
    document.body.append(pane);
  });
  open.addEventListener('mouseleave', () => {
    if (pane) document.body.removeChild(pane);
    pane = undefined;
  });
  close.addEventListener('click', () => { close.textContent = pane ? 'Kept' : 'Anew'; });`;

/** What a run keeps of the first button's `state`: a pane open outside the example. */
const kept = (state: MeasureState) => ({
  state,
  control: 0,
  html: `<p>${BUTTONS.replace('<button', () => '<button data-kv-point="4 4"')}</p><div class="pane" data-kv-outside="">Saved</div>`,
  width: 1280,
});

const frameIn = ({ frames }: Measured, state: MeasureState, control = 0) => {
  const frame = frames.find((one) => one.state === state && one.control === control);
  assert.ok(frame, `${state} ${control} was read`);
  return frame;
};

// Failed while no page was clicked: neither had a click to compare.
test('a copy whose click opens the pane the package opens passes; one that opens none, or another text, fails', async (t) => {
  await inSession(t, async (session) => {
    const original = frameIn(
      await measureOf(session, pageOf('original'), [kept('click')]),
      'click',
    );
    const differs = async (name: string, script: string): Promise<boolean> => {
      const copy = await measureOf(session, pageOf(name, script), undefined, [0]);
      return compareLayers(frameIn(copy, 'click').facts, original.facts).diffs.length > 0;
    };
    assert.equal(await differs('same', opens('click', 'Saved')), false);
    assert.equal(await differs('nothing', ''), true);
    assert.equal(await differs('other', opens('click', 'Lost')), true);
  });
});

// Failed while the click was read as soon as nothing changed: with the spark, or without it when
// the page was slow.
test('what a click draws for a moment has left when the click is read', async (t) => {
  await inSession(t, async (session) => {
    const script = `const [open] = document.querySelectorAll('button');
      open.addEventListener('click', () => {
        const spark = document.createElement('i');
        spark.textContent = 'Spark';
        open.after(spark);
        setTimeout(() => spark.remove(), 500);
      });`;
    const copy = await measureOf(session, pageOf('spark', script), undefined, [0]);
    const texts = frameIn(copy, 'click').facts.nodes.map(({ text }) => text?.characters);
    assert.ok(texts.includes('Open') && !texts.includes('Spark'), JSON.stringify(texts));
  });
});

// Failed while only timers were waited for: the list was read halfway through its move.
test('a list a click scrolls frame by frame has arrived when the click is read', async (t) => {
  await inSession(t, async (session) => {
    const script = `const [open] = document.querySelectorAll('button');
      const list = document.createElement('div');
      list.style.cssText = 'height: 40px; overflow: hidden';
      list.innerHTML = '<div style="height: 400px; background: #eee"></div>';
      document.querySelector('p').after(list);
      const move = (left) => requestAnimationFrame(() => {
        list.scrollTop += 5;
        if (left > 1) move(left - 1);
      });
      open.addEventListener('click', () => move(30));`;
    const copy = await measureOf(session, pageOf('moves', script), undefined, [0]);
    const top = (state: MeasureState) =>
      frameIn(copy, state).facts.nodes.find(({ box }) => box[3] === 400)?.box[1] ?? Number.NaN;
    assert.equal(top('hover') - top('click'), 150);
  });
});

test('each click is made on the page loaded anew', async (t) => {
  await inSession(t, async (session) => {
    const page = pageOf('anew', opens('click', 'Saved'));
    const copy = await measureOf(session, page, undefined, [0, 1]);
    const texts = frameIn(copy, 'click', 1).facts.nodes.map(({ text }) => text?.characters);
    assert.ok(texts.includes('Anew'), JSON.stringify(texts));
    assert.ok(!texts.includes('Saved'));
  });
});

// Failed while only the root was read: the pane at the end of the body was in no state.
test('a pane a hover opens is read with the copy and goes back, so its code still closes it', async (t) => {
  await inSession(t, async (session) => {
    const original = await measureOf(session, pageOf('original'), [kept('hover')]);
    const page = pageOf('hover', opens('mouseenter', 'Saved'));
    const copy = await measureOf(session, page, undefined, []);
    const compared = compareLayers(frameIn(copy, 'hover').facts, frameIn(original, 'hover').facts);
    assert.deepEqual(compared.diffs, []);
    const saved = (control: number) =>
      frameIn(copy, 'hover', control).facts.nodes.some(({ text }) => text?.characters === 'Saved');
    // Its code takes the pane off the body itself: left under the root, the call would throw.
    assert.deepEqual([saved(0), saved(1)], [true, false]);
  });
});

// Failed while only timeouts were waited for: a stream's wait is an interval it ends at its first turn.
test('a pane a hover opens after a wait kept by an interval is read with the copy', async (t) => {
  await inSession(t, async (session) => {
    const script = `const [open] = document.querySelectorAll('button');
      open.addEventListener('mouseenter', () => {
        const wait = setInterval(() => {
          clearInterval(wait);
          open.textContent = 'Opened';
        }, 150);
      });`;
    const copy = await measureOf(session, pageOf('interval', script), undefined, []);
    const texts = frameIn(copy, 'hover').facts.nodes.map(({ text }) => text?.characters);
    assert.ok(texts.includes('Opened'), JSON.stringify(texts));
  });
});

test('a copy whose original no run walked is read as before: its root alone, and no click', async (t) => {
  await inSession(t, async (session) => {
    const copy = await measureOf(session, pageOf('plain', opens('mouseenter', 'Saved')));
    const { nodes } = frameIn(copy, 'hover').facts;
    assert.ok(!nodes.some(({ text }) => text?.characters === 'Saved'));
    assert.ok(!copy.frames.some(({ state }) => state === 'click'));
  });
});

// Failed while the browser followed the link: the page that was read was another one.
test('a link that is clicked leaves the copy where it is, in this window and in another', async (t) => {
  await inSession(t, async (session) => {
    const links = '<a href="away.html">Here</a><a href="away.html" target="_blank">There</a>';
    const script = `for (const one of document.querySelectorAll('a'))
      one.addEventListener('click', () => { one.textContent = 'Heard'; });`;
    const body = `<div id="root"><p>${links}</p></div><script>${script}</script>`;
    const page = writePage(join(tempDir('kitvas-click-'), 'links.html'), CSS, body);
    const copy = await measureOf(session, page, undefined, [0, 1]);
    for (const at of [0, 1]) {
      const { nodes } = frameIn(copy, 'click', at).facts;
      assert.ok(nodes.some(({ text }) => text?.characters.includes('Heard')));
    }
  });
});
