// The comment counts over stand-ins: which comments count, and when a frame is told.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMarks } from '../../../../client/studio/comments/marks.ts';
import type { Frame } from '../../../../client/studio/frames.ts';
import type { CommentView } from '../../../../src/shared/values/share.ts';
import { standing } from '../../frame/fake-page.ts';

const comment = (element: string | null, over: Partial<CommentView> = {}): CommentView => ({
  id: 'c',
  by: 'Anna',
  tone: 1,
  mine: false,
  at: '2026-01-01T10:00:00.000Z',
  text: 'Bigger?',
  edited: false,
  element,
  gone: false,
  done: false,
  thumbs: { count: 0, mine: false },
  replies: [],
  ...over,
});

function card(channel: string, ready: boolean) {
  const heard: unknown[] = [];
  const contentWindow = {
    postMessage: (message: { marks: unknown }) => heard.push(message.marks),
  };
  const frame: Frame = {
    role: 'current',
    channel,
    element: { contentWindow } as unknown as HTMLIFrameElement,
    ready,
  };
  return { frame, heard, contentWindow };
}

type Card = ReturnType<typeof card>;

function setup(cards: Card[], run: (page: ReturnType<typeof start>) => void): void {
  let listener: (event: unknown) => void = () => undefined;
  const window = {
    addEventListener: (_type: string, heard: (event: unknown) => void) => {
      listener = heard;
    },
  };
  const ready = (from: Card): void => {
    const { channel } = from.frame;
    const data = { kitvas: 1, channel, type: 'ready', state: 'filled', choice: {} };
    listener({ origin: 'null', source: from.contentWindow, data });
  };
  standing({ window }, () => {
    run(start(cards, ready));
  });
}

function start(cards: Card[], ready: (from: Card) => void) {
  let changed = (): void => undefined;
  const marks = createMarks({
    frames: () => cards.map((one) => one.frame),
    onChange(listener) {
      changed = listener;
      return () => undefined;
    },
  });
  return { marks, ready, changed: () => changed() };
}

test('only open comments on an element are counted, one mark for each element', () => {
  const one = card('a1', true);
  setup([one], ({ marks }) => {
    marks.show([
      comment('index:li'),
      comment('index:h1'),
      comment('index:li'),
      comment('index:p', { done: true }),
      comment('index:p', { gone: true }),
      comment(null),
    ]);
    assert.deepEqual(one.heard, [
      [
        { id: 'index:h1', count: 1 },
        { id: 'index:li', count: 2 },
      ],
    ]);
  });
});

test('a frame hears only of marks that changed, and null takes them away', () => {
  const one = card('a1', true);
  setup([one], ({ marks, changed }) => {
    marks.show([]);
    assert.equal(one.heard.length, 0);
    marks.show([comment('index:li')]);
    marks.show([comment('index:li', { text: 'Smaller?' })]);
    changed();
    assert.equal(one.heard.length, 1);
    marks.show(null);
    assert.deepEqual(one.heard.at(-1), []);
  });
});

test('a frame that loads is told again, and a card that comes later is told', () => {
  const one = card('a1', false);
  const cards = [one];
  setup(cards, ({ marks, ready, changed }) => {
    marks.show([comment('index:li')]);
    assert.equal(one.heard.length, 0);
    ready(one);
    ready(one);
    assert.equal(one.heard.length, 2);
    const later = card('b2', true);
    cards.push(later);
    changed();
    assert.deepEqual(later.heard, [[{ id: 'index:li', count: 1 }]]);
  });
});
