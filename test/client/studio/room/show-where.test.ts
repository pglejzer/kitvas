// "Show where Anna is": which frame is asked, and when the canvas moves.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Frame } from '../../../../client/studio/frames.ts';
import type { Located } from '../../../../client/studio/room/people.ts';
import { createShowWhere } from '../../../../client/studio/room/show-where.ts';

const BOX = { x: 10, y: 20, width: 100, height: 40 };

function fakeFrame(channel: string, rects = 1) {
  const asked: Record<string, unknown>[] = [];
  const element = {
    contentWindow: { postMessage: (message: Record<string, unknown>) => asked.push(message) },
    getClientRects: () => ({ length: rects }),
  };
  const frame: Frame = {
    role: 'current',
    channel,
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  return { frame, asked };
}

function setup(located: Record<string, Located>) {
  const lead = fakeFrame('lead');
  const hidden = fakeFrame('hidden', 0);
  const second = fakeFrame('second');
  const moved: unknown[] = [];
  const where = createShowWhere({
    of: (who) => located[who] ?? { element: null, at: null },
    lead: lead.frame,
    list: {
      frames: () => [second.frame, hidden.frame, lead.frame],
      thing: () => null,
      widthOf: (frame) => (frame === second.frame ? 390 : 1280),
    },
    canvas: {
      worldBox: (_frame, box) => box,
      view: () => ({ x: 0, y: 0, zoom: 0.5 }),
      go: (view) => moved.push(view),
    },
  });
  return { where, lead, hidden, second, moved };
}

const ELEMENT = { id: 'Card:div' };

test('the selection comes before the pointer, and the next drawn frame is asked in turn', async () => {
  const at = { on: 'card', width: 1280, x: 1, y: 2 } as const;
  const { where, lead, hidden, second, moved } = setup({ anna: { element: ELEMENT, at } });
  const shown = where.show('anna');
  assert.deepEqual(lead.asked[0]?.element, ELEMENT);
  assert.equal(second.asked.length, 0);
  where.revealed(lead.frame, null);
  assert.equal(hidden.asked.length, 0);
  where.revealed(second.frame, BOX);
  assert.equal(await shown, true);
  assert.deepEqual(moved, [{ x: 60, y: 40, zoom: 0.5 }]);
});

test('a pointer asks the card of its width; the board moves at once; nothing answers false', async () => {
  const card = { on: 'card', width: 390, x: 1, y: 2 } as const;
  const { where, second, moved } = setup({
    anna: { element: null, at: card },
    tom: { element: null, at: { on: 'board', x: -5, y: 6 } },
  });
  void where.show('anna');
  assert.deepEqual(second.asked[0]?.at, { x: 1, y: 2 });
  assert.equal(await where.show('tom'), true);
  assert.deepEqual(moved, [{ x: -5, y: 6, zoom: 0.5 }]);
  assert.equal(await where.show('nobody'), false);
});

test('a place of a width no frame has is shown by its element, without one not at all', async () => {
  const over = { ...ELEMENT, x: 0.5, y: 0.5 };
  const at = { on: 'card', width: 768, x: 1, y: 2 } as const;
  const { where, lead } = setup({
    anna: { element: null, at: { ...at, over } },
    tom: { element: null, at },
  });
  assert.equal(await where.show('tom'), false);
  assert.equal(lead.asked.length, 0);
  const shown = where.show('anna');
  assert.deepEqual(lead.asked[0]?.element, over);
  where.revealed(lead.frame, BOX);
  assert.equal(await shown, true);
});

test('an answer to the press before does not move the canvas', async () => {
  const { where, lead, moved } = setup({
    anna: { element: ELEMENT, at: null },
    tom: { element: { id: 'Text:p' }, at: null },
  });
  void where.show('anna');
  const second = where.show('tom');
  where.revealed(lead.frame, BOX);
  assert.deepEqual(moved, []);
  where.revealed(lead.frame, { ...BOX, x: 0 });
  assert.equal(await second, true);
  assert.equal(moved.length, 1);
});
