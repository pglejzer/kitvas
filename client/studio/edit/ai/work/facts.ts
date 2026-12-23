// What the view of the agents' work shows, as plain data from a message and the studio's activity
// answer: the time and tokens of the whole message, the rows and the words of a log line. Texts are
// keys. No DOM. Times are by the studio's clock (`Activity.now`), in ms.

import type {
  PartView,
  RequestView,
} from '../../../../../src/studio/api/requests/request-schemas.ts';
import type {
  Activity,
  AgentWork,
  LogEntry,
} from '../../../../../src/studio/api/requests/team-schemas.ts';

type State = PartView['state'];
type Step = NonNullable<PartView['step']>;

/** The second line of a row: the agent's own words, or a text of the studio. */
export type Line = { said: string } | { key: string };

/** A stretch of time an agent worked: `from` and `width` in percent of the message's axis. */
export type Span = { from: number; width: number };

export type Member = {
  /** 0: the lead, or the one agent of a message without a team. */
  part: number;
  /** What a press on the row flashes; none for the lead, or for one agent, which has no row. */
  elements: readonly string[];
  state: State;
  line: Line;
  /** `null` before the agent began. */
  time: number | null;
  tokens: number;
  /** Whole percent of all counted tokens. */
  share: number;
  spans: Span[];
  log: readonly LogEntry[];
};

const ms = (iso: string): number => Date.parse(iso);

const endOf = (agent: AgentWork, now: string): number => ms(agent.until ?? now);

/** When the first part began; infinity without one. */
const partsBegin = (agents: readonly AgentWork[]): number =>
  Math.min(...agents.filter((one) => one.part !== 0).map((one) => ms(one.since)));

/** When an agent worked. The lead rests from when its parts begin, up to its next step. */
function workedOf(agent: AgentWork, { agents, now }: Activity): { begins: number; ends: number }[] {
  const rests = agent.part === 0 ? partsBegin(agents) : Number.POSITIVE_INFINITY;
  const ends = endOf(agent, now);
  const first = { begins: ms(agent.since), ends: Math.min(ends, rests) };
  const back = agent.log.find((entry) => entry.kind === 'step' && ms(entry.at) >= rests);
  return back === undefined ? [first] : [first, { begins: ms(back.at), ends }];
}

/** The last sentence of the last words the agent said. */
function lastSaid(log: readonly LogEntry[]): string | undefined {
  const entry = log.findLast((one) => one.kind === 'said');
  return entry?.text
    .trim()
    .split(/(?<=[.!?])\s+|\n+/)
    .at(-1);
}

function lineOf(state: State, step: Step | null, log: readonly LogEntry[]): Line {
  if (state === 'waiting') return { key: 'ai.work.starts' };
  if (state !== 'working') return { key: `ai.work.${state}` };
  const said = lastSaid(log);
  if (said !== undefined) return { said };
  return { key: step === null ? 'ai.work.starts' : `ai.step.${step}` };
}

/** Part 0 has no state of its own: it is the message's. */
function stateOfMessage(request: RequestView): State {
  if (request.status === 'taken') return 'working';
  if (request.status === 'dropped') return 'stopped';
  return request.status === 'failed' ? 'failed' : 'done';
}

/** When the first agent began. */
const startOf = (agents: readonly AgentWork[]): number =>
  Math.min(...agents.map((one) => ms(one.since)));

/**
 * The whole message. `time`: since the first agent began, up to now while the message is taken,
 * else up to the last end. It is also the axis of every agent's spans.
 */
export function totalOf(
  request: RequestView,
  { agents, now }: Activity,
): { time: number; tokens: number } {
  const end =
    request.status === 'taken' ? ms(now) : Math.max(...agents.map((one) => endOf(one, now)));
  return {
    time: end - startOf(agents),
    tokens: agents.reduce((sum, one) => sum + one.tokens, 0),
  };
}

/** The lead or the one agent first, then every part, whether it began or not. */
export function membersOf(request: RequestView, activity: Activity): Member[] {
  const total = totalOf(request, activity);
  const start = startOf(activity.agents);
  // Not 0: a percent of an axis with no length, or of no tokens.
  const percent = (value: number, all: number): number => (value / Math.max(all, 1)) * 100;
  const member = (part: number, own: Pick<Member, 'elements' | 'state' | 'line'>): Member => {
    const agent = activity.agents.find((one) => one.part === part);
    const worked = agent === undefined ? [] : workedOf(agent, activity);
    const tokens = agent?.tokens ?? 0;
    return {
      part,
      ...own,
      time:
        agent === undefined
          ? null
          : worked.reduce((sum, { begins, ends }) => sum + ends - begins, 0),
      tokens,
      share: Math.round(percent(tokens, total.tokens)),
      spans: worked.map(({ begins, ends }) => ({
        from: percent(begins - start, total.time),
        width: percent(ends - begins, total.time),
      })),
      log: agent?.log ?? [],
    };
  };
  const logOf = (part: number): readonly LogEntry[] =>
    activity.agents.find((one) => one.part === part)?.log ?? [];
  // Only an agent's log can tell: of a part without one nothing is known.
  const changedNothing = (part: number): boolean =>
    activity.agents.some(
      (one) => one.part === part && one.log.every((entry) => entry.kind !== 'changed'),
    );
  const state = stateOfMessage(request);
  const waits =
    state === 'working' &&
    request.parts.some((one) => one.state === 'waiting' || one.state === 'working');
  // A lead that is back after its parts says anew: what it said before they began is old.
  const began = partsBegin(activity.agents);
  const leadLog = logOf(0).filter((one) => !Number.isFinite(began) || ms(one.at) >= began);
  const first = member(0, {
    elements: [],
    state,
    line: waits ? { key: 'ai.work.waits' } : lineOf(state, request.steps.at(-1) ?? null, leadLog),
  });
  const parts = request.parts.map((one, index) =>
    member(index + 1, {
      elements: one.elements,
      state: one.state,
      line:
        one.state === 'done' && changedNothing(index + 1)
          ? { key: 'ai.work.unchanged' }
          : lineOf(one.state, one.step, logOf(index + 1)),
    }),
  );
  return [first, ...parts];
}

/** `key`: the studio's words, the whole line or the heading of `words`, which are the agent's. */
export type LogLine = {
  key: string | null;
  params?: Record<string, string | number>;
  words: string | null;
};

export function logLineOf(entry: LogEntry): LogLine {
  switch (entry.kind) {
    case 'step':
      return { key: `ai.step.${entry.step}`, words: null };
    case 'said':
      return { key: null, words: entry.text };
    case 'note':
      return { key: 'ai.work.note', words: entry.text };
    case 'refused':
      return { key: 'ai.work.change.refused', params: { reason: entry.reason }, words: null };
    case 'changed': {
      const { findings } = entry;
      if (findings > 1) {
        return { key: 'ai.work.change.many', params: { n: findings }, words: null };
      }
      return { key: `ai.work.change.${findings === 0 ? 'ok' : 'one'}`, words: null };
    }
  }
}

/** A length of time as "m:ss". */
export function clock(time: number): string {
  const seconds = Math.floor(time / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** A number of tokens with its thousands apart; the studio's words are English. */
export const count = (value: number): string => value.toLocaleString('en-US');
