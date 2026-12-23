import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Chunk } from '../../../hooks/tunnel/engine.ts';
import { tapped } from '../../../hooks/tunnel/feed.ts';
import type { Heard } from '../../../src/studio/api/requests/team-schemas.ts';
import { FILES, ID, MESSAGE, ROUTES } from '../fake-message.ts';
import { fakeSession, type Setup, STEP_RESULT } from '../fake-session.ts';

const text = (words: string) => ({ kind: 'text', index: 1, text: words });
const stop = (input: number, output: number) => ({
  kind: 'stop',
  stopReason: 'end_turn',
  usage: {
    input_tokens: input,
    cache_read_input_tokens: 100,
    cache_creation_input_tokens: 10,
    output_tokens: output,
  },
});

async function started(routes: Setup['routes'] = {}) {
  const session = fakeSession({
    files: FILES,
    next: [MESSAGE],
    routes: { ...ROUTES, ...routes },
  });
  await session.run();
  const items = (): Heard[] =>
    session
      .sent(`/requests/${ID}/activity`)
      .flatMap(({ body }) => (body as { items: Heard[] }).items);
  return { ...session, items };
}

test("an agent's stream goes on unchanged, and its words and tokens reach the studio", async () => {
  const session = await started();
  const chunks = [
    { kind: 'thinking', index: 0, text: '' },
    text('I make the button '),
    text('calmer.'),
    { kind: 'tool', index: 2, name: 'change' },
    stop(5, 20),
  ];
  assert.deepEqual(await session.turn(chunks, 'agent-1'), { passed: chunks, result: STEP_RESULT });
  await session.turn([text('It is calmer.'), stop(7, 30)], 'agent-1');
  await session.settle();
  const items = session.items();
  assert.equal(
    items.map(({ said = '' }) => said).join(''),
    'I make the button calmer.\n\nIt is calmer.',
  );
  assert.ok(items.every(({ part }) => part === 0));
  // The input of the latest response, and the output of both.
  assert.equal(items.findLast(({ tokens }) => tokens !== undefined)?.tokens, 7 + 110 + 50);
});

test('the streams of the main talk and of other agents go on and post nothing', async () => {
  const session = await started();
  const chunks = [text('Hello.'), stop(5, 20)];
  assert.deepEqual(await session.turn(chunks), { passed: chunks, result: STEP_RESULT });
  assert.deepEqual(await session.turn(chunks, 'agent-9'), { passed: chunks, result: STEP_RESULT });
  await session.settle();
  assert.deepEqual(session.items(), []);
});

test('one post is on its way at a time, the stream never waits for it, and the answer does', async () => {
  const post = Promise.withResolvers<{ ok: boolean; body: unknown }>();
  const session = await started({
    [`POST /api/v1/requests/${ID}/activity`]: () => post.promise,
  });
  await session.turn([text('One.')], 'agent-1');
  await session.settle();
  await session.turn([text('Two.')], 'agent-1');
  const reported = session.report('completed', 'It is calmer.');
  await session.settle();
  assert.deepEqual(session.items(), [{ part: 0, said: 'One.' }]);
  assert.deepEqual(session.sent(`/requests/${ID}/done`), []);
  // A post that failed is no one's error.
  post.resolve({ ok: false, body: { detail: 'No.' } });
  await reported;
  assert.deepEqual(session.items(), [
    { part: 0, said: 'One.' },
    { part: 0, said: '\n\nTwo.' },
  ]);
  assert.equal(session.sent(`/requests/${ID}/done`).length, 1);
  assert.deepEqual(
    session.sleeps.filter((ms) => ms !== 5_000),
    [300, 300],
  );
});

test('words over the most one post carries go with the next', async () => {
  const session = await started();
  await session.turn([text('a'.repeat(9_000))], 'agent-1');
  await session.settle();
  assert.deepEqual(
    session.items().map(({ said }) => said?.length),
    [8_000, 1_000],
  );
});

test('a stream that is left early ends the one beneath it', async () => {
  let isEnded = false;
  const beneath = async function* (): AsyncGenerator<Chunk, unknown, void> {
    try {
      yield { kind: 'text', index: 0, text: 'One' };
      yield { kind: 'text', index: 0, text: 'Two' };
      return undefined;
    } finally {
      isEnded = true;
    }
  };
  const stream = tapped(beneath(), () => undefined);
  await stream.next();
  await stream.return(undefined);
  assert.ok(isEnded);
});
