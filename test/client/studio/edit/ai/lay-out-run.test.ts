// Laying Claude's variants out on the board (plan 31, CC3): the things are one request, the
// variants' changes on the copies a second one (`join`, so one undo step); an element whose code
// uses its section's values is refused by the server and nothing is laid out.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type LayOutPorts,
  layOutVariants,
} from '../../../../../client/studio/edit/ai/lay-out-run.ts';
import type { ElementView } from '../../../../../client/studio/edit/ai/variants.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type { EditOutcome } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import type { RequestView } from '../../../../../src/studio/api/requests/request-schemas.ts';

const ID = 'sections/Hero:section/Stack/Button';
const COPIES = ['Variant1', 'Variant2', 'Variant3'].map((name) => `board/${name}:div/Button`);

function request(overrides: Partial<RequestView> = {}): RequestView {
  return {
    id: 'r1',
    kind: 'say',
    elements: [ID],
    context: { width: null, state: null, option: null },
    text: 'Make it stand out',
    version: 2,
    at: '2026-11-28T10:00:00.000Z',
    status: 'answered',
    note: null,
    stale: false,
    answer: {
      kind: 'variants',
      variants: ['Bolder', 'Quieter', 'Roomier'].map((label) => ({
        label,
        changes: [{ kind: 'text', id: ID, value: label }],
      })),
    },
    ai: null,
    follows: null,
    images: [],
    steps: [],
    changed: false,
    decision: null,
    by: null,
    team: false,
    parts: [],
    ...overrides,
  };
}

const applied = (created: string[]): EditOutcome =>
  ({
    outcome: 'applied',
    version: 2,
    started: false,
    etags: {},
    merged: false,
    inverse: [],
    renames: {},
    created,
    dropped: [],
  }) as unknown as EditOutcome;

type Call = { kind: 'lay' | 'join'; ops: EditOp[]; label: string };

function fixture(first: EditOutcome | null = applied(COPIES)): {
  ports: LayOutPorts;
  calls: Call[];
  said: string[];
} {
  const calls: Call[] = [];
  const said: string[] = [];
  const ports: LayOutPorts = {
    start: () => ({ at: { x: 1500, y: 0 }, card: 1280, taken: [] }),
    top: async () => 240,
    subtree: async () => ({ source: '<Button>Old</Button>', file: 'src/tsx/sections/Hero.tsx' }),
    lay: async (ops, label) => {
      calls.push({ kind: 'lay', ops, label });
      return first;
    },
    join: async (ops, label) => {
      calls.push({ kind: 'join', ops, label });
      return applied([]);
    },
    read: async (id) => ({ id, text: 'Old' }) as unknown as ElementView,
    env: () => ({ format: 'scss', tokens: [], locked: [] }),
    say: (words) => said.push(words),
  };
  return { ports, calls, said };
}

test('three variants are two requests: the things, then their changes on the copies', async () => {
  const { ports, calls } = fixture();
  assert.equal(await layOutVariants(request(), ports), true);
  assert.deepEqual(
    calls.map((call) => call.kind),
    ['lay', 'join'],
  );
  assert.equal(calls[0]?.label, calls[1]?.label);
  const things = calls[0]?.ops.flatMap((op) => (op.op === 'addThing' ? [op.variant] : [])) ?? [];
  assert.deepEqual(things, [
    { request: 'r1', index: 0 },
    { request: 'r1', index: 1 },
    { request: 'r1', index: 2 },
  ]);
  // The row starts at the element's top, not the lead card's.
  const tops = calls[0]?.ops.flatMap((op) => (op.op === 'addThing' ? [op.y] : [])) ?? [];
  assert.deepEqual(tops, [240, 240, 240]);
  assert.deepEqual(
    calls[1]?.ops.map((op) => (op.op === 'setText' ? [op.id, op.value] : [])),
    COPIES.map((copy, at) => [copy, ['Bolder', 'Quieter', 'Roomier'][at]]),
  );
});

test("the answer lists each new file's top elements beside the copies: each variant is written on the copy inside its thing", async () => {
  // As the server answers: the inserted copies, then every top element of each new file. The
  // second copy reads a statement with JSX, so that thing's root is `div.2`.
  const created = [
    'board/Variant1:div/Button',
    'board/Variant2:div.2/Button',
    'board/Variant3:div/Button',
    'board/Variant1:div',
    'board/Variant2:div',
    'board/Variant2:div.2',
    'board/Variant3:div',
  ];
  const { ports, calls } = fixture(applied(created));
  assert.equal(await layOutVariants(request(), ports), true);
  assert.deepEqual(
    calls[1]?.ops.map((op) => (op.op === 'setText' ? [op.id, op.value] : [])),
    [
      ['board/Variant1:div/Button', 'Bolder'],
      ['board/Variant2:div.2/Button', 'Quieter'],
      ['board/Variant3:div/Button', 'Roomier'],
    ],
  );
});

test('a thing whose copy the answer does not name gets no change; the others get theirs', async () => {
  const created = ['board/Variant1:div/Button', 'board/Variant3:div/Button', 'board/Variant2:div'];
  const { ports, calls } = fixture(applied(created));
  assert.equal(await layOutVariants(request(), ports), true);
  assert.deepEqual(
    calls[1]?.ops.map((op) => (op.op === 'setText' ? [op.id, op.value] : [])),
    [
      ['board/Variant1:div/Button', 'Bolder'],
      ['board/Variant3:div/Button', 'Roomier'],
    ],
  );
});

test('an element whose code names a variable is refused: nothing is laid out, the person is told', async () => {
  const refused = {
    outcome: 'refused',
    version: 2,
    refusals: [{ index: 0, reason: 'scope' }],
  } as unknown as EditOutcome;
  const { ports, calls, said } = fixture(refused);
  assert.equal(await layOutVariants(request(), ports), false);
  assert.deepEqual(
    calls.map((call) => call.kind),
    ['lay'],
  );
  assert.deepEqual(said, ['board.variant.cannot']);
});

test('a request out of date, about two elements or naming another element lays nothing out', async () => {
  for (const one of [
    request({ stale: true }),
    request({ elements: [ID, 'sections/Hero:section/Stack/Text'] }),
    request({
      answer: {
        kind: 'variants',
        variants: [{ label: 'x', changes: [{ kind: 'text', id: `${ID}2`, value: 'x' }] }],
      },
    }),
  ]) {
    const { ports, calls } = fixture();
    assert.equal(await layOutVariants(one, ports), false);
    assert.deepEqual(calls, []);
  }
});
