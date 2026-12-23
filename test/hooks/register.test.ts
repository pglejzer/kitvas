import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CONTEXT,
  FILES,
  ID,
  MESSAGE,
  messageOf,
  OTHER_ID,
  ROUTES,
  state,
  stateOf,
  stopOf,
} from './fake-message.ts';
import { fakeSession, HOME, ORIGIN, OTHER_ORIGIN, PROJECT, TOKEN } from './fake-session.ts';

const OTHER_TOKEN = 'another-token-of-a-studio-9876543210';

test('a session starts with the answer of the rest of Claude Code, and a headless one does nothing more', async () => {
  const session = fakeSession({ files: FILES });
  const answer = await session.raise(
    'session.start',
    { cwd: PROJECT, isInteractive: false },
    async () => ({ cwd: PROJECT }),
  );
  assert.deepEqual(answer, { cwd: PROJECT });
  assert.deepEqual([session.reads, session.lists, session.calls, session.sleeps], [[], [], [], []]);
});

test('with no studio running a session lists one folder every five seconds', async () => {
  const session = fakeSession({ files: { [`${HOME}/.kitvas/data-dir`]: '/data\n' }, looks: 3 });
  await session.run();
  assert.deepEqual(session.reads, [`${HOME}/.kitvas/data-dir`]);
  assert.deepEqual(session.lists, Array(4).fill('/data/studio'));
  assert.deepEqual(session.sleeps, [5_000, 5_000, 5_000, 5_000]);
  assert.deepEqual(session.calls, []);
});

test('a studio with a wait still open gets no second one', async () => {
  const session = fakeSession({ files: FILES, next: [new Promise(() => {})], looks: 3 });
  await session.run();
  assert.equal(session.sent('/requests/next').length, 1);
});

test('a studio that started again with another token is answered again', async () => {
  let reads = 0;
  const files = {
    ...FILES,
    get [stateOf(PROJECT)](): string {
      reads += 1;
      return state(4100, reads === 1 ? TOKEN : OTHER_TOKEN);
    },
  };
  const session = fakeSession({ files, looks: 2 });
  await session.run();
  const sent = session.sent('/requests/next').map(({ headers }) => headers.authorization);
  assert.equal(sent[0], `Bearer ${TOKEN}`);
  assert.equal(sent.at(-1), `Bearer ${OTHER_TOKEN}`);
});

test("two studios are both answered, and each agent's calls go to the studio of its message", async () => {
  const session = fakeSession({
    files: { ...FILES, [stateOf('/work/blog')]: state(4200, OTHER_TOKEN) },
    next: [MESSAGE],
    otherNext: [messageOf(OTHER_ID)],
    routes: { ...ROUTES, [`GET /api/v1/requests/${OTHER_ID}`]: { ok: true, body: CONTEXT } },
  });
  await session.run();
  assert.equal(session.spawned.length, 2);
  await session.use('cannot', { reason: 'The kit has no map.' }, 'agent-2');
  await session.report('completed', 'The button is calmer.', 'agent-1');
  await session.report('completed', 'I could not.', 'agent-2');
  const [failed] = session.sent(`/requests/${OTHER_ID}/fail`);
  assert.deepEqual(
    [failed?.origin, failed?.headers.authorization, failed?.headers.origin],
    [OTHER_ORIGIN, `Bearer ${OTHER_TOKEN}`, OTHER_ORIGIN],
  );
  const [done] = session.sent(`/requests/${ID}/done`);
  assert.deepEqual([done?.origin, done?.headers.authorization], [ORIGIN, `Bearer ${TOKEN}`]);
  assert.deepEqual(session.sent(`/requests/${OTHER_ID}/done`), []);
});

test('a studio stops only the agents of its own messages', async () => {
  const session = fakeSession({
    files: { ...FILES, [stateOf('/work/blog')]: state(4200, OTHER_TOKEN) },
    next: [MESSAGE],
    otherNext: [stopOf(ID)],
    routes: ROUTES,
  });
  await session.run();
  assert.deepEqual(session.stopped, []);
});

test('the session waits for messages as one tool that picks the model, with the token of the studio', async () => {
  const session = fakeSession({
    files: FILES,
    next: [{ held: false, request: null, stopped: [] }],
  });
  await session.run();
  const [first, second] = session.sent('/requests/next');
  assert.ok(first);
  assert.deepEqual(first.headers, {
    authorization: `Bearer ${TOKEN}`,
    origin: ORIGIN,
    'content-type': 'application/json',
  });
  const { tool, timeout } = first.body as { tool: { id: string }; timeout: number };
  assert.deepEqual([tool, timeout], [{ id: tool.id, name: 'Claude', picksModel: true }, 50]);
  assert.match(tool.id, /^.{8,64}$/);
  assert.deepEqual(second?.body, first.body);
  assert.equal(first.timeoutMs, 60_000);
});

test('while another tool answers the messages the session asks again after fifteen seconds', async () => {
  const session = fakeSession({ files: FILES, next: [{ held: true, request: null, stopped: [] }] });
  await session.run();
  // The next look is waited for beside the studio's wait.
  assert.deepEqual(session.sleeps, [5_000, 15_000]);
  assert.equal(session.sent('/requests/next').length, 2);
});

test('a message starts an agent on its model and effort that alone holds the tools', async () => {
  const session = fakeSession({ files: FILES, next: [MESSAGE], routes: ROUTES });
  await session.run();
  const tools = ['kit', 'change', 'variants', 'cannot'].map((name) => `mcp__kitvas__${name}`);
  const [agent] = session.agents;
  assert.deepEqual(agent?.tools, tools);
  assert.equal(agent?.prompt, 'The rules of the editor agent.');
  assert.equal(agent?.effort, 'high');
  const [started] = session.spawned;
  assert.deepEqual(started?.tools, tools);
  assert.equal(started?.input.subagentType, 'kitvas:editor');
  assert.equal(started?.input.model, 'sonnet');
  assert.equal(started?.input.description, 'kitvas: Make the export button calmer and move');
  assert.match(started?.input.prompt ?? '', /Make the export button calmer/);
  assert.doesNotMatch(started?.input.prompt ?? '', new RegExp(TOKEN));
  assert.equal(session.tools.size, 0);
  // It went on waiting, so a message of another draft is answered too.
  assert.equal(session.sent('/requests/next').length, 2);
  assert.deepEqual(
    session.raise('agent.offer', { agent: 'kitvas:editor' }, undefined, { agent: 'kitvas:editor' }),
    { isOffered: false },
  );
});

test('a change goes to the studio and its refusal comes back in words', async () => {
  const change = `/requests/${ID}/change`;
  const session = fakeSession({
    files: FILES,
    next: [MESSAGE],
    routes: {
      ...ROUTES,
      [`POST /api/v1${change}`]: {
        ok: false,
        body: {
          detail: 'The body is not valid.',
          errors: [{ pointer: '/files', detail: 'Too many' }],
        },
      },
    },
  });
  await session.run();
  const files = [{ file: 'tsx/sections/Head.tsx', hunks: [{ find: 'Export', replace: 'Save' }] }];
  assert.deepEqual(await session.use('change', { files }), {
    result: 'Refused: The body is not valid.\n/files: Too many',
  });
  assert.deepEqual(session.sent(change)[0]?.body, { files });
});

test("an agent's last words are the answer of its message, and the main talk stays quiet", async () => {
  const session = fakeSession({ files: FILES, next: [MESSAGE], routes: ROUTES });
  await session.run();
  assert.deepEqual(
    await session.report('completed', `The button is calmer. ${'word '.repeat(200)}`),
    {
      consumed: 'answered in the studio',
    },
  );
  const [done] = session.sent(`/requests/${ID}/done`);
  assert.ok(done);
  const { message } = done.body as { message: string };
  assert.match(message, /^The button is calmer\. .*word$/);
  assert.ok(message.length <= 500);
});

test('a message answered by a tool gets no second answer from the last words', async () => {
  const session = fakeSession({ files: FILES, next: [MESSAGE], routes: ROUTES });
  await session.run();
  await session.use('cannot', { reason: 'The kit has no map.' });
  await session.report('completed', 'I could not.');
  assert.deepEqual(session.sent(`/requests/${ID}/fail`)[0]?.body, {
    reason: 'The kit has no map.',
  });
  assert.deepEqual(session.sent(`/requests/${ID}/done`), []);
});

test('an agent that ended with an error fails its message', async () => {
  const session = fakeSession({ files: FILES, next: [MESSAGE], routes: ROUTES });
  await session.run();
  await session.report('failed');
  assert.equal(session.sent(`/requests/${ID}/fail`).length, 1);
});

test('an agent stopped in Claude Code itself fails its message', async () => {
  const session = fakeSession({ files: FILES, next: [MESSAGE], routes: ROUTES });
  await session.run();
  await session.report('stopped', 'Half a word');
  assert.deepEqual(session.sent(`/requests/${ID}/fail`)[0]?.body, {
    reason: 'The work was stopped in Claude Code.',
  });
});

test('a message stopped in the studio stops its agent and is not answered', async () => {
  const session = fakeSession({
    files: FILES,
    next: [MESSAGE, stopOf(ID)],
    routes: ROUTES,
  });
  await session.run();
  assert.deepEqual(session.stopped, ['agent-1']);
  assert.deepEqual(await session.report('stopped', 'Half a word'), {
    consumed: 'answered in the studio',
  });
  assert.deepEqual(session.sent(`/requests/${ID}/done`), []);
  assert.deepEqual(session.sent(`/requests/${ID}/fail`), []);
});

test('an agent Claude Code did not start fails the message with the reason', async () => {
  const session = fakeSession({
    files: FILES,
    next: [MESSAGE],
    routes: ROUTES,
    spawn: () => ({ deny: 'too many agents' }),
  });
  await session.run();
  assert.deepEqual(session.sent(`/requests/${ID}/fail`)[0]?.body, {
    reason: 'Claude Code did not start the work: too many agents',
  });
  assert.equal(session.tools.size, 0);
});

test('an agent on another model than the person picked is stopped and the message fails', async () => {
  const session = fakeSession({
    files: FILES,
    next: [MESSAGE],
    routes: ROUTES,
    spawn: () => ({ model: 'claude-haiku-5', agentId: 'agent-1' }),
  });
  await session.run();
  assert.deepEqual(session.stopped, ['agent-1']);
  assert.deepEqual(session.sent(`/requests/${ID}/fail`)[0]?.body, {
    reason: 'Claude Code runs this on claude-haiku-5, not on sonnet. Pick another model.',
  });
});

test('the calls and reports of every other agent go on to Claude Code', async () => {
  const session = fakeSession({ files: FILES, next: [MESSAGE], routes: ROUTES });
  await session.run();
  assert.equal(await session.use('change', {}, 'agent-9'), 'next');
  assert.equal(await session.report('completed', 'Done.', 'agent-9'), 'next');
  assert.deepEqual(session.sent(`/requests/${ID}/done`), []);
});
