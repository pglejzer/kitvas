import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSectionAsk, SECTIONS_WAIT_MS } from '../../../../client/studio/canvas/sections.ts';
import type { Frame } from '../../../../client/studio/frames.ts';

/** A card's frame that keeps what the page posts to it. */
function card(channel: string): { frame: Frame; posted: unknown[] } {
  const posted: unknown[] = [];
  const element = { contentWindow: { postMessage: (message: unknown) => posted.push(message) } };
  const frame: Frame = {
    role: 'current',
    channel,
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  return { frame, posted };
}

const box = (y: number) => ({ x: 0, y, width: 390, height: 200 });

test('a card is asked where its sections are, and its answer is the boxes it shows', async () => {
  const sections = createSectionAsk();
  const one = card('abcdefghijklmnop');
  const asked = sections.ask(one.frame);
  assert.deepEqual(one.posted, [
    { kitvas: 1, channel: 'abcdefghijklmnop', type: 'sections', request: 1 },
  ]);
  sections.heard(one.frame, 1, [{ box: box(0) }, { box: box(200) }]);
  assert.deepEqual(await asked, [box(0), box(200)]);
});

test('an answer to another question, or from another card, is no answer', async () => {
  const sections = createSectionAsk();
  const one = card('abcdefghijklmnop');
  const other = card('ponmlkjihgfedcba');
  const first = sections.ask(one.frame);
  const second = sections.ask(other.frame);
  // The second card answers the first card's question: dropped.
  sections.heard(other.frame, 1, [{ box: box(0) }]);
  sections.heard(other.frame, 2, [{ box: box(400) }]);
  assert.deepEqual(await second, [box(400)]);
  sections.heard(one.frame, 1, []);
  assert.deepEqual(await first, []);
});

test('a card that does not answer in 300 ms has no sections', async () => {
  assert.equal(SECTIONS_WAIT_MS, 300);
  const sections = createSectionAsk();
  const silent = card('abcdefghijklmnop');
  const started = Date.now();
  assert.deepEqual(await sections.ask(silent.frame), []);
  assert.ok(Date.now() - started >= SECTIONS_WAIT_MS - 20);
  // A late answer changes nothing.
  sections.heard(silent.frame, 1, [{ box: box(0) }]);
});
