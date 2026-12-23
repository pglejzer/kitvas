import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  clock,
  logLineOf,
  membersOf,
  totalOf,
} from '../../../../../../client/studio/edit/ai/work/facts.ts';
import type { PartView } from '../../../../../../src/studio/api/requests/request-schemas.ts';
import type {
  Activity,
  AgentWork,
  LogEntry,
} from '../../../../../../src/studio/api/requests/team-schemas.ts';
import { message } from '../talk/message-setup.ts';

const at = (seconds: number): string =>
  new Date(Date.parse('2026-12-22T10:00:00.000Z') + seconds * 1000).toISOString();

const part = (over: Partial<PartView> = {}): PartView => ({
  title: 'Prices',
  elements: ['sections/Prices:section'],
  state: 'working',
  step: null,
  ...over,
});

/** Without a log of its own it reads from its start on. */
const agent = (over: Partial<AgentWork> = {}): AgentWork => ({
  part: 0,
  since: at(0),
  until: null,
  tokens: 0,
  log: [{ kind: 'step', at: over.since ?? at(0), step: 'reading' }],
  ...over,
});

const activity = (now: number, ...agents: AgentWork[]): Activity => ({ now: at(now), agents });

const said = (seconds: number, words: string): LogEntry => ({
  kind: 'said',
  at: at(seconds),
  text: words,
});

const step = (seconds: number, name: 'reading' | 'changing'): LogEntry => ({
  kind: 'step',
  at: at(seconds),
  step: name,
});

test('one agent alone at work: its last sentence, else its step, else that it starts', () => {
  const request = message({ steps: ['reading', 'changing'] });
  const log = [step(0, 'reading'), said(1, 'I read the page. Now the card.\n')];
  const talking = membersOf(request, activity(42, agent({ tokens: 8120, log })));
  assert.equal(talking.length, 1);
  assert.deepEqual(talking[0], {
    part: 0,
    elements: [],
    state: 'working',
    line: { said: 'Now the card.' },
    time: 42_000,
    tokens: 8120,
    share: 100,
    spans: [{ from: 0, width: 100 }],
    log,
  });
  const silent = membersOf(request, activity(1, agent()));
  assert.deepEqual(silent[0]?.line, { key: 'ai.step.changing' });
  const fresh = membersOf(message(), activity(1, agent()));
  assert.deepEqual(fresh[0]?.line, { key: 'ai.work.starts' });
});

test('an ended message says how it ended', () => {
  const ended = activity(9, agent({ until: at(5) }));
  const stateOf = (over: Parameters<typeof message>[0]) => {
    const [only] = membersOf(message(over), ended);
    return [only?.state, only?.line, only?.time];
  };
  assert.deepEqual(stateOf({ status: 'answered', answer: { kind: 'done', message: '' } }), [
    'done',
    { key: 'ai.work.done' },
    5000,
  ]);
  assert.deepEqual(stateOf({ status: 'failed', answer: { kind: 'failed', reason: 'x' } }), [
    'failed',
    { key: 'ai.work.failed' },
    5000,
  ]);
  assert.deepEqual(stateOf({ status: 'dropped' }), ['stopped', { key: 'ai.work.stopped' }, 5000]);
});

test('a team: the lead waits for the others, a part that did not begin is there too', () => {
  const request = message({
    team: true,
    parts: [
      part({ step: 'reading' }),
      part({ title: 'Head', state: 'waiting' }),
      part({ title: 'Foot', state: 'done' }),
    ],
  });
  const members = membersOf(
    request,
    activity(10, agent({ until: at(2) }), agent({ part: 1, since: at(2) })),
  );
  assert.deepEqual(
    members.map((one) => [one.part, one.state, one.line, one.time]),
    [
      [0, 'working', { key: 'ai.work.waits' }, 2000],
      [1, 'working', { key: 'ai.step.reading' }, 8000],
      [2, 'waiting', { key: 'ai.work.starts' }, null],
      [3, 'done', { key: 'ai.work.done' }, null],
    ],
  );
  assert.deepEqual(members[0]?.elements, []);
  assert.deepEqual(members[1]?.elements, ['sections/Prices:section']);
});

test('a part done with no change on the page says so, never the lead', () => {
  const done = () => part({ state: 'done' });
  const request = message({
    team: true,
    status: 'answered',
    answer: { kind: 'done', message: '' },
    parts: [done(), done()],
  });
  const changed: LogEntry = { kind: 'changed', at: at(1), findings: 0 };
  const members = membersOf(
    request,
    activity(9, agent(), agent({ part: 1, log: [changed] }), agent({ part: 2 })),
  );
  assert.deepEqual(
    members.map((one) => one.line),
    [{ key: 'ai.work.done' }, { key: 'ai.work.done' }, { key: 'ai.work.unchanged' }],
  );
});

test('a lead back after its parts: its step, until it says something new', () => {
  const request = message({
    team: true,
    steps: ['reading', 'changing'],
    parts: [part({ state: 'done' })],
  });
  const done = agent({ part: 1, since: at(4), until: at(16) });
  const lineWith = (...log: LogEntry[]) =>
    membersOf(request, activity(20, agent({ log }), done))[0]?.line;
  const back = [step(0, 'reading'), said(2, 'I split this.'), step(18, 'changing')];
  assert.deepEqual(lineWith(...back), { key: 'ai.step.changing' });
  assert.deepEqual(lineWith(...back, said(19, 'All fits.')), { said: 'All fits.' });
});

test('the whole message: the time since the first agent began, and the tokens of all', () => {
  const request = message({ team: true, parts: [part()] });
  const work = activity(
    65,
    agent({ since: at(5), until: at(9), tokens: 100 }),
    agent({ part: 1, since: at(9), tokens: 20 }),
  );
  assert.deepEqual(totalOf(request, work), { time: 60_000, tokens: 120 });
  const over = totalOf(
    { ...request, status: 'answered' },
    activity(500, agent({ since: at(5), until: at(30) })),
  );
  assert.deepEqual(over, { time: 25_000, tokens: 0 });
  assert.equal(totalOf(message(), activity(7, agent())).time, 7000);
});

test('every agent on the one axis of the message, a working agent up to now', () => {
  const request = message({ team: true, parts: [part(), part({ state: 'waiting' })] });
  const members = membersOf(
    request,
    activity(20, agent({ until: at(10) }), agent({ part: 1, since: at(10) })),
  );
  assert.deepEqual(
    members.map((one) => one.spans),
    [[{ from: 0, width: 50 }], [{ from: 50, width: 50 }], []],
  );
  const atOnce = membersOf(message(), activity(0, agent()));
  assert.deepEqual(atOnce[0]?.spans, [{ from: 0, width: 0 }]);
});

test('the lead rests while its parts are at work, and works again at the end', () => {
  const lead = agent({ log: [step(0, 'reading'), step(16, 'reading'), step(18, 'changing')] });
  const work = activity(20, lead, agent({ part: 1, since: at(4), until: at(16) }));
  const request = message({ team: true, parts: [part({ state: 'done' })] });
  const [first] = membersOf(request, work);
  assert.deepEqual(first?.spans, [
    { from: 0, width: 20 },
    { from: 80, width: 20 },
  ]);
  assert.equal(first?.time, 8000);
});

test('tokens: each agent its share of all counted, none for an uncounted one', () => {
  const request = message({ team: true, parts: [part(), part()] });
  const members = membersOf(
    request,
    activity(1, agent({ tokens: 200 }), agent({ part: 1, tokens: 100 }), agent({ part: 2 })),
  );
  assert.deepEqual(
    members.map((one) => [one.tokens, one.share]),
    [
      [200, 67],
      [100, 33],
      [0, 0],
    ],
  );
  assert.equal(membersOf(message(), activity(1, agent()))[0]?.share, 0);
});

test('the words of a log line', () => {
  const changed = (findings: number): LogEntry => ({ kind: 'changed', at: at(0), findings });
  assert.equal(logLineOf(changed(0)).key, 'ai.work.change.ok');
  assert.equal(logLineOf(changed(1)).key, 'ai.work.change.one');
  assert.deepEqual(logLineOf(changed(3)), {
    key: 'ai.work.change.many',
    params: { n: 3 },
    words: null,
  });
  assert.deepEqual(logLineOf({ kind: 'refused', at: at(0), reason: 'gone' }).params, {
    reason: 'gone',
  });
  assert.deepEqual(logLineOf({ kind: 'note', at: at(0), text: 'Mind the gap.' }), {
    key: 'ai.work.note',
    words: 'Mind the gap.',
  });
  assert.deepEqual(logLineOf(said(0, 'One\nTwo')), { key: null, words: 'One\nTwo' });
  assert.deepEqual(logLineOf(step(0, 'reading')), { key: 'ai.step.reading', words: null });
});

test('a time as minutes and seconds', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(42_900), '0:42');
  assert.equal(clock(605_000), '10:05');
});
