// A message that several agents share out: the split, what each part reads and does, and the view
// of their work.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  RequestContext,
  Requests,
  RequestView,
} from '../../../../src/studio/api/requests/request-schemas.ts';
import type { Activity } from '../../../../src/studio/api/requests/team-schemas.ts';
import {
  json,
  messageStudio,
  SCSS_FILE,
  TEXT,
  TSX_FILE,
  textChange,
} from '../../../helpers/studio/message-studio.ts';

const FAQ_ID = 'sections/Faq:section';
const FAQ_FILE = 'src/tsx/sections/Faq.tsx';
const FAQ = `export function Faq(_props: { state: string }) {
  return (
    <section className="faq">
      <p>Questions</p>
    </section>
  );
}
`;

type Studio = Awaited<ReturnType<typeof messageStudio>>;

/** A fresh studio whose draft has a second section, held to no unexpected error. */
async function over(body: (studio: Studio) => Promise<void>): Promise<void> {
  const one = await messageStudio();
  const layout = '# Layout: Shop\n\n## pricing\nPurpose: Plans.\n\n## faq\nPurpose: Questions.\n';
  one.drafts.writeText('shop', 'v1/md/layout.md', layout);
  one.drafts.writeText('shop', `v1/${FAQ_FILE}`, FAQ);
  const ids = {
    [TEXT]: { file: TSX_FILE, line: 7, column: 9, tag: 'Text' },
    [FAQ_ID]: { file: FAQ_FILE, line: 3, column: 5, tag: 'section' },
  };
  one.drafts.writeText('shop', 'v1/build/json/ids.json', JSON.stringify({ schemaVersion: 1, ids }));
  try {
    await body(one);
  } finally {
    await one.studio.close();
  }
  assert.deepEqual(one.errors, []);
}

/** A taken message for a team, with no element selected. */
async function teamMessage(one: Studio): Promise<string> {
  const context = { width: null, state: null, option: null };
  const say = { kind: 'say', elements: [], context, text: 'Make it better', team: true };
  const made = await one.post('/api/v1/drafts/shop/requests', say);
  assert.equal(made.status, 201, made.text);
  await one.post('/api/v1/inbox/take', {});
  return json<RequestView>(made.text).id;
}

const part = (title: string, elements: string[], task = 'Say it plainly') => ({
  title,
  elements,
  task,
});

const PARTS = {
  parts: [part('Prices', [TEXT], 'Say the prices plainly'), part('Questions', [FAQ_ID], 'Answer')],
};

const split = async (one: Studio, id: string, body: unknown = PARTS) =>
  json<{ accepted: boolean; reason: string | null }>(
    (await one.post(`/api/v1/requests/${id}/split`, body)).text,
  );

const viewOfOnly = async (one: Studio): Promise<RequestView | undefined> =>
  json<Requests>((await one.get('/api/v1/drafts/shop/requests')).text).requests[0];

const contextOf = async (one: Studio, id: string, at: number): Promise<RequestContext> =>
  json<RequestContext>((await one.get(`/api/v1/requests/${id}?part=${at}`)).text);

const activity = async (one: Studio, id: string): Promise<Activity> =>
  json<Activity>((await one.get(`/api/v1/requests/${id}/activity`)).text);

test('the lead shares a message out once, and the message covers the parts', () =>
  over(async (one) => {
    const id = await teamMessage(one);
    const none = await viewOfOnly(one);
    assert.deepEqual([none?.team, none?.parts, none?.elements], [true, [], []]);
    assert.deepEqual(await split(one, id), { accepted: true, reason: null });
    const shared = await viewOfOnly(one);
    assert.deepEqual(shared?.elements, [TEXT, FAQ_ID]);
    assert.deepEqual(shared?.parts, [
      { title: 'Prices', elements: [TEXT], state: 'waiting', step: null },
      { title: 'Questions', elements: [FAQ_ID], state: 'waiting', step: null },
    ]);
    assert.match((await split(one, id)).reason ?? '', /shared out already/);
  }));

test('a split that cannot be made says why and keeps nothing', () =>
  over(async (one) => {
    const alone = await one.taken();
    assert.match((await split(one, alone)).reason ?? '', /not for a team/);
    await one.post(`/api/v1/requests/${alone}/done`, { message: 'Done' });
    const id = await teamMessage(one);
    const gone = { parts: [part('Gone', ['sections/Faq:section/Gone'])] };
    assert.match(
      (await split(one, id, gone)).reason ?? '',
      /no element sections\/Faq:section\/Gone/,
    );
    const many = Array.from({ length: 21 }, (_, at) => `${FAQ_ID}/Item${at}`);
    const tooMany = { parts: [part('A', many.slice(0, 11)), part('B', many.slice(11))] };
    assert.match((await split(one, id, tooMany)).reason ?? '', /more than 20 elements/);
    assert.deepEqual((await viewOfOnly(one))?.parts, []);
  }));

test('a part reads only its own elements, code and catalog, with every task', () =>
  over(async (one) => {
    const id = await teamMessage(one);
    await split(one, id);
    const prices = await contextOf(one, id, 1);
    assert.deepEqual(
      prices.sources.map((source) => source.file),
      [TSX_FILE, SCSS_FILE],
    );
    const questions = await contextOf(one, id, 2);
    assert.deepEqual(
      questions.sources.map((source) => source.file),
      [FAQ_FILE],
    );
    assert.equal(questions.elements.length, 1);
    assert.deepEqual(questions.catalog, []);
    assert.deepEqual(questions.tasks, ['Say the prices plainly', 'Answer']);
    const beyond = await one.get(`/api/v1/requests/${id}?part=3`);
    assert.equal(beyond.status, 400);
    assert.equal(json<{ code: string }>(beyond.text).code, 'REQUEST_INVALID');
  }));

test("a part's steps show on the part, not among the message's steps, until it ends", () =>
  over(async (one) => {
    const id = await teamMessage(one);
    await split(one, id);
    await one.get(`/api/v1/requests/${id}/kit?part=1`);
    const working = await viewOfOnly(one);
    assert.deepEqual([working?.parts[0]?.state, working?.parts[0]?.step], ['working', 'kit']);
    assert.deepEqual(working?.steps, []);
    await one.post(`/api/v1/requests/${id}/part`, { part: 1, failed: false });
    const ended = await viewOfOnly(one);
    assert.deepEqual([ended?.parts[0]?.state, ended?.parts[0]?.step], ['done', null]);
  }));

test('a dropped message shows the parts that had not ended as stopped', () =>
  over(async (one) => {
    const id = await teamMessage(one);
    await split(one, id);
    await one.get(`/api/v1/requests/${id}/kit?part=1`);
    await one.post(`/api/v1/requests/${id}/part`, { part: 2, failed: true });
    await one.post(`/api/v1/drafts/shop/requests/${id}/drop`, {});
    assert.deepEqual(
      (await viewOfOnly(one))?.parts.map(({ state, step }) => [state, step]),
      [
        ['stopped', null],
        ['failed', null],
      ],
    );
  }));

test('the activity has each agent that began, with its log, tokens and times', () =>
  over(async (one) => {
    const id = await teamMessage(one);
    await split(one, id);
    await one.get(`/api/v1/requests/${id}/kit?part=1`);
    const posted = await one.post(`/api/v1/requests/${id}/activity`, {
      items: [
        { part: 1, said: 'Look' },
        { part: 1, said: 'ing.' },
        { part: 1, note: 'Prices are next', tokens: 120 },
        { part: 3, said: 'Nobody hears this' },
      ],
    });
    assert.equal(posted.status, 200, posted.text);
    await one.post(`/api/v1/requests/${id}/change?part=1`, textChange('Ours', 'Nowhere'));
    await one.post(`/api/v1/requests/${id}/change?part=1`, textChange('Our plans'));
    await one.post(`/api/v1/requests/${id}/part`, { part: 1, failed: false });
    const { agents } = await activity(one, id);
    assert.deepEqual(
      agents.map((agent) => agent.part),
      [1],
    );
    const [agent] = agents;
    assert.equal(agent?.tokens, 120);
    assert.equal(typeof agent?.since, 'string');
    assert.equal(typeof agent?.until, 'string');
    assert.deepEqual(
      agent?.log.map((entry) => entry.kind),
      ['step', 'said', 'note', 'step', 'refused', 'step', 'changed'],
    );
    const said = agent?.log[1];
    assert.equal(said?.kind === 'said' ? said.text : '', 'Looking.');
    assert.deepEqual((await activity(one, '00000000-0000-4000-8000-000000000009')).agents, []);
  }));

test('words after a step begin with themselves, words that go on keep their break', () =>
  over(async (one) => {
    const id = await teamMessage(one);
    await split(one, id);
    await one.get(`/api/v1/requests/${id}/kit?part=1`);
    await one.post(`/api/v1/requests/${id}/activity`, {
      items: [
        { part: 1, said: '\n\nLooking.' },
        { part: 1, said: '\n\nFound it.' },
      ],
    });
    const said = (await activity(one, id)).agents[0]?.log[1];
    assert.equal(said?.kind === 'said' ? said.text : '', 'Looking.\n\nFound it.');
  }));

test('the same step is not logged twice in a row, unless the agent had ended', () =>
  over(async (one) => {
    const id = await teamMessage(one);
    const read = () => one.get(`/api/v1/requests/${id}/kit`);
    await read();
    await read();
    assert.equal((await activity(one, id)).agents[0]?.log.length, 1);
    // The split ends the lead's turn; its next step is when it came back.
    await split(one, id);
    await read();
    assert.equal((await activity(one, id)).agents[0]?.log.length, 2);
  }));
