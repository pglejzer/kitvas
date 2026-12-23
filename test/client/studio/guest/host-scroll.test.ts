// Following the host's scroll: what a guest's cards are sent, and when following ends.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Frame } from '../../../../client/studio/frames.ts';
import { createHostScroll } from '../../../../client/studio/guest/host-scroll.ts';

const ANCHOR = { id: 'sections/Pricing:section', share: -0.25 };

/** A button and two cards; what is sent is written into `log`. */
function setup() {
  const frame = (name: string, ready = true): Frame => ({
    role: 'current',
    channel: name,
    element: {} as HTMLIFrameElement,
    ready,
  });
  const lead = frame('lead');
  const narrow = frame('narrow', false);
  const attributes = new Map<string, string>([['aria-pressed', 'false']]);
  let pressed = (): void => {};
  const button = {
    disabled: false,
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    addEventListener: (_type: string, listener: () => void) => {
      pressed = listener;
    },
  };
  const log: string[] = [];
  const scroll = createHostScroll({
    button: button as unknown as HTMLButtonElement,
    cards: () => [lead, narrow],
    send: ({ channel }, ratio, anchor) =>
      log.push(`${channel} ${ratio}${anchor ? ` ${anchor.id} ${anchor.share}` : ''}`),
  });
  return {
    lead,
    narrow,
    scroll,
    button,
    press: () => pressed(),
    isPressed: () => attributes.get('aria-pressed'),
    /** What was sent since the last call. */
    since: (): string[] => log.splice(0),
  };
}

test('nothing is sent before Follow is pressed', () => {
  const { lead, scroll, isPressed, since } = setup();
  scroll.hear({ ratio: 0.5 });
  scroll.ready(lead);
  assert.deepEqual(since(), []);
  assert.equal(isPressed(), 'false');
});

test("a press sends the host's last place to the cards that are ready", () => {
  const { scroll, press, isPressed, since } = setup();
  scroll.hear({ ratio: 0.2 });
  scroll.hear({ ratio: 0.5, anchor: ANCHOR });
  press();
  assert.deepEqual(since(), [`lead 0.5 ${ANCHOR.id} ${ANCHOR.share}`]);
  assert.equal(isPressed(), 'true');
});

test('a press sends the top while the host has not scrolled', () => {
  const { press, since } = setup();
  press();
  assert.deepEqual(since(), ['lead 0']);
});

test('while following, each place the host comes to goes to every ready card', () => {
  const { narrow, scroll, press, since } = setup();
  press();
  since();
  narrow.ready = true;
  scroll.hear({ ratio: 0.3 });
  scroll.hear({ ratio: 0.6 });
  assert.deepEqual(since(), ['lead 0.3', 'narrow 0.3', 'lead 0.6', 'narrow 0.6']);
});

test("a scroll by the guest's hand ends the following until the next press", () => {
  const { lead, scroll, press, isPressed, since } = setup();
  press();
  since();
  scroll.byHand();
  assert.equal(isPressed(), 'false');
  scroll.hear({ ratio: 0.7 });
  scroll.ready(lead);
  assert.deepEqual(since(), []);
  press();
  assert.deepEqual(since(), ['lead 0.7']);
  assert.equal(isPressed(), 'true');
});

test('a second press ends the following', () => {
  const { scroll, press, isPressed, since } = setup();
  press();
  press();
  since();
  scroll.hear({ ratio: 0.4 });
  assert.deepEqual(since(), []);
  assert.equal(isPressed(), 'false');
});

test('the end of the sharing ends the following and disables the button', () => {
  const { scroll, button, press, isPressed, since } = setup();
  press();
  since();
  scroll.end();
  scroll.hear({ ratio: 0.4 });
  assert.deepEqual(since(), []);
  assert.equal(isPressed(), 'false');
  assert.equal(button.disabled, true);
});

test('a card that shows a new render while following is sent the place', () => {
  const { narrow, scroll, press, since } = setup();
  scroll.hear({ ratio: 0.8 });
  press();
  since();
  narrow.ready = true;
  scroll.ready(narrow);
  assert.deepEqual(since(), ['narrow 0.8']);
});
