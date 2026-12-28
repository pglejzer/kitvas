import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseStudioMessage } from '../../../../client/channel/protocol.ts';
import {
  createLocates,
  sendLocate,
  sendScrollTo,
  sendSections,
  sendZoom,
} from '../../../../client/studio/canvas/frame-link.ts';
import type { Frame } from '../../../../client/studio/frames.ts';

const CHANNEL = 'abcdefghijklmnop';

/** A frame that keeps what the page posts to it. */
function frameOf(): { frame: Frame; posted: unknown[] } {
  const posted: unknown[] = [];
  const element = { contentWindow: { postMessage: (message: unknown) => posted.push(message) } };
  const frame: Frame = {
    role: 'current',
    channel: CHANNEL,
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  return { frame, posted };
}

test('a card is sent to the section another card shows, or to the share of its page', () => {
  const one = frameOf();
  const anchor = { id: 'sections/Plans:section', share: 0.4 };
  sendScrollTo(one.frame, 0.5, anchor);
  sendScrollTo(one.frame, 0.25);
  assert.deepEqual(one.posted, [
    { kitvas: 1, channel: CHANNEL, type: 'scroll-to', ratio: 0.5, anchor },
    { kitvas: 1, channel: CHANNEL, type: 'scroll-to', ratio: 0.25 },
  ]);
});

test('a locate asks for the box as it is, and its answer is the one that resolves it', async () => {
  const one = frameOf();
  const locates = createLocates();
  const box = { x: 4, y: 8, width: 100, height: 20, room: 100 };
  const answer = locates.ask(one.frame, 'sections/Hero:section/Button');
  const [asked] = one.posted;
  assert.deepEqual(parseStudioMessage(asked, CHANNEL), asked);
  const { request, scroll } = asked as { request: number; scroll: boolean };
  assert.equal(scroll, false);
  // Far above the canvas's own counts, and below the selection anchor's.
  assert.ok(request > 1_000_000 && request < 500_000_000);
  assert.equal(locates.heard(one.frame, request + 1, box), false);
  assert.equal(locates.heard(one.frame, request, box), true);
  assert.deepEqual(await answer, box);
  // Heard once: the question is gone.
  assert.equal(locates.heard(one.frame, request, box), false);
});

test('a locate of one copy names the copy, as the frame takes it', () => {
  const one = frameOf();
  void createLocates().ask(one.frame, 'sections/Nav:nav/ul/li/Link', 2);
  const [asked] = one.posted;
  assert.deepEqual(parseStudioMessage(asked, CHANNEL), asked);
  assert.equal((asked as { item?: number }).item, 2);
});

test('every message the canvas sends a frame is one the frame takes', () => {
  const one = frameOf();
  sendLocate(one.frame, 3, 'sections/Hero:section/Button');
  sendZoom(one.frame, 0.5);
  sendScrollTo(one.frame, 1, { id: 'sections/Hero:section', share: -1 });
  sendSections(one.frame, 4);
  assert.equal(one.posted.length, 4);
  for (const message of one.posted) {
    assert.deepEqual(parseStudioMessage(message, CHANNEL), message);
  }
});
