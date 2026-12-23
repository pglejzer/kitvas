// The messages people write in the studio's editor, answered by agents of the session they have open:
// waits for a message of every studio that runs on this computer, whatever folder the session is
// in, starts one agent for it or the agents of a team, serves their tools, posts what they say while
// they work and the last words as the answer. It runs in every session, so with no studio running a
// look costs one folder listing, and nothing here ever throws into the session.

import type {
  AgentReport,
  Chunk,
  Engine,
  RegisteredTool,
  Spawned,
  ToolCall,
  TurnStep,
} from './engine.ts';
import { gather, hasNews, takeNews } from './feed.ts';
import { type Context, cut, promptOf } from './prompt.ts';
import { type Answer, call, type Studio, studiosFinder } from './studio.ts';
import { createMessage, type Message, newNotes, type Part, type Worker, whoOf } from './team.ts';
import { partQuery, ROLES, type Role, type SplitAnswer, TOOLS, type Tool } from './tools.ts';

/** Between two looks for a running studio. */
const LOOK_MS = 5_000;
/** Before asking again while another tool answers the messages. */
const HELD_MS = 15_000;
/** How long the studio holds one wait for a message, in seconds. */
const WAIT_S = 50;
/** The studio takes an answer or a reason of at most this many characters. */
const MAX_WORDS = 500;
const MAX_DESCRIPTION = 40;
/** Before each post of what the agents say, so one carries many pieces. */
const POST_MS = 300;

type Next = { held: boolean; request: { request: { id: string } } | null; stopped: string[] };

/** What one session holds. `claude plugin validate` lets only plain functions take `$`. */
export type Tunnel = {
  /** The messages in work or in the queue: one that has its answer or was stopped is out. */
  messages: Set<Message>;
  /** The agents that did not end yet, by their ids. */
  workers: Map<string, Worker>;
  /** By key, as found last: a studio that starts again has another token. */
  studios: Map<string, Studio>;
  /** Starts run one after another: two of them register the same tools. */
  queue: Promise<unknown>;
};

export const createTunnel = (): Tunnel => ({
  messages: new Set(),
  workers: new Map(),
  studios: new Map(),
  queue: Promise.resolve(),
});

/** A key is only ever that of a studio a look found, and none is forgotten. */
const studioOf = (tunnel: Tunnel, key: string): Studio => tunnel.studios.get(key) as Studio;

function send(
  $: Engine,
  tunnel: Tunnel,
  { key, id }: Message,
  path: string,
  body?: object,
): Promise<Answer> {
  return call($, studioOf(tunnel, key), `/requests/${id}${path}`, body);
}

function stopAgent($: Engine, agentId: string): Promise<unknown> {
  return $.tool.call({ tool: 'TaskStop', task_id: agentId }).catch(() => undefined);
}

function roleOf({ message, part }: Worker, { request }: Context): Role {
  if (part > 0) return 'hand';
  if (message.parts.length > 0) return 'closer';
  return request.team && request.parts.length === 0 ? 'lead' : 'alone';
}

/** The tools stand in the session only while the agent starts: it keeps them, no one else does. */
async function spawn(
  $: Engine,
  tunnel: Tunnel,
  worker: Worker,
  context: Context,
): Promise<Spawned> {
  const { message, part } = worker;
  const { text, kind, ai } = context.request;
  const role = roleOf(worker, context);
  const rules = await $.fs.read(`${$.plugin.root}/reference/editor-agent.md`);
  const prompt =
    role === 'alone'
      ? rules
      : `${rules}\n\n${await $.fs.read(`${$.plugin.root}/reference/editor-team.md`)}`;
  const about = message.parts[part - 1]?.title ?? (text || kind);
  const tools: RegisteredTool[] = [];
  try {
    for (const { spec } of TOOLS) {
      if (!ROLES[role].includes(spec.name)) continue;
      tools.push(await $.tool.register({ ...spec, isDeferred: false }));
    }
    const { agent } = await $.agent.register({
      name: 'editor',
      description: 'Answers one message of the kitvas editor. Started by kitvas only.',
      prompt,
      tools: tools.map(({ tool }) => tool),
      effort: ai.effort,
      omitClaudeMd: true,
    });
    const spawned = await $.agent.spawn({
      subagentType: agent,
      prompt: [...whoOf(role, worker), promptOf(context)].join('\n\n'),
      description: `kitvas: ${cut(about, MAX_DESCRIPTION)}`,
      model: ai.model,
    });
    if (spawned.agentId !== undefined) {
      // Known at once: it streams its first words while the tools below are taken back.
      tunnel.workers.set(spawned.agentId, worker);
      // The person stopped the message while the agent started.
      if (!tunnel.messages.has(message)) await stopAgent($, spawned.agentId);
    }
    return spawned;
  } finally {
    for (const tool of tools) await tool.dispose().catch(() => undefined);
  }
}

async function start($: Engine, tunnel: Tunnel, worker: Worker): Promise<void> {
  const { message, part } = worker;
  if (!tunnel.messages.has(message)) return;
  const shown = await send($, tunnel, message, partQuery(part));
  if (!shown.ok) {
    await end($, tunnel, worker, true, shown.reason);
    return;
  }
  const context = shown.data as Context;
  const { model } = context.request.ai;
  const { agentId, deny, model: given } = await spawn($, tunnel, worker, context);
  if (agentId === undefined || given === undefined) {
    const reason = `Claude Code did not start the work: ${deny ?? 'it gave no reason'}`;
    await end($, tunnel, worker, true, reason);
    return;
  }
  if (given.includes(model)) return;
  worker.isOver = true;
  await stopAgent($, agentId);
  const reason = `Claude Code runs this on ${given}, not on ${model}. Pick another model.`;
  await end($, tunnel, worker, true, reason);
}

/** Puts the start of the agent of a part into the queue. */
function begin($: Engine, tunnel: Tunnel, message: Message, part: number): void {
  const worker: Worker = { message, part, heard: message.notes.length, isOver: false };
  tunnel.queue = tunnel.queue
    .then(() => start($, tunnel, worker))
    .catch((error) =>
      end($, tunnel, worker, true, `Claude Code could not start the work: ${error}`),
    );
}

/**
 * What follows when an agent ended or never started: a hand's part has ended, and after the last one
 * the lead comes back; the words of every other agent answer the message.
 */
async function end(
  $: Engine,
  tunnel: Tunnel,
  { message, part }: Worker,
  failed: boolean,
  text: string,
): Promise<void> {
  if (!tunnel.messages.has(message)) return;
  const words = cut(text, MAX_WORDS);
  const own = message.parts[part - 1];
  if (own) {
    own.ended = { failed, words };
    // Asked before the post: of two hands that end at once only one is the last.
    const isLast = message.parts.every(({ ended }) => ended !== null);
    await send($, tunnel, message, '/part', { part, failed });
    if (isLast) begin($, tunnel, message, 0);
    return;
  }
  // The studio takes what an agent said only until the answer. The person may stop it meanwhile.
  await message.posting;
  if (!tunnel.messages.delete(message)) return;
  if (failed) await send($, tunnel, message, '/fail', { reason: words });
  else await send($, tunnel, message, '/done', { message: words });
}

/** At once, never in the queue: what waits there sees that its message is gone. */
function stop($: Engine, tunnel: Tunnel, key: string, ids: readonly string[]): void {
  const isStopped = (message: Message): boolean => message.key === key && ids.includes(message.id);
  for (const message of tunnel.messages) if (isStopped(message)) tunnel.messages.delete(message);
  for (const [agentId, { message }] of tunnel.workers) {
    if (isStopped(message)) void stopAgent($, agentId);
  }
}

/** Until the studio is gone. The next wait begins at once, so other drafts are answered too. */
async function listen($: Engine, tunnel: Tunnel, key: string, tool: object): Promise<void> {
  for (;;) {
    const studio = studioOf(tunnel, key);
    const got = await call($, studio, '/requests/next', { tool, timeout: WAIT_S });
    if (!got.ok) return;
    const { held, request, stopped } = got.data as Next;
    stop($, tunnel, key, stopped);
    if (held) await $.clock.sleep(HELD_MS);
    if (request === null) continue;
    const message = createMessage(key, request.request.id);
    tunnel.messages.add(message);
    begin($, tunnel, message, 0);
  }
}

/** Answers the messages of every running studio for as long as the session lasts. */
export async function run($: Engine, tunnel: Tunnel): Promise<void> {
  const look = studiosFinder($);
  const tool = { id: crypto.randomUUID(), name: 'Claude', picksModel: true };
  /** The studios a wait runs for. */
  const waiting = new Set<string>();
  for (;;) {
    for (const { key, ...studio } of await look()) {
      tunnel.studios.set(key, studio);
      if (waiting.has(key)) continue;
      waiting.add(key);
      void listen($, tunnel, key, tool)
        .catch(() => undefined)
        .then(() => waiting.delete(key));
    }
    await $.clock.sleep(LOOK_MS);
  }
}

/** The agent of a message with this id; undefined for the main talk and every other agent. */
export const workerOf = (tunnel: Tunnel, agentId: string | undefined): Worker | undefined =>
  agentId === undefined ? undefined : tunnel.workers.get(agentId);

/** A tool's answer to an agent of a message; undefined for everyone else. */
export async function use(
  $: Engine,
  tunnel: Tunnel,
  tool: Tool,
  e: ToolCall,
): Promise<string | undefined> {
  const worker = workerOf(tunnel, e.agentId);
  if (!worker) return undefined;
  const { message, part } = worker;
  if (tool.closes) await message.posting;
  if (worker.isOver || !tunnel.messages.has(message)) {
    return 'Refused: the message is not taken any more.';
  }
  const { path, body } = tool.route(e, part);
  const got = await send($, tunnel, message, path, body);
  if (!got.ok) return `Refused: ${got.reason}${newNotes(worker)}`;
  if (tool.closes) tunnel.messages.delete(message);
  if (tool.spec.name === 'tell') message.notes.push({ part, text: cut(`${e.note}`, MAX_WORDS) });
  if (tool.spec.name === 'split' && (got.data as SplitAnswer).accepted) {
    worker.isOver = true;
    // The studio took them, so they have the shape its schema asks for.
    message.parts = (e.parts as Part[]).map((each) => ({ ...each, ended: null }));
    for (const index of message.parts.keys()) begin($, tunnel, message, index + 1);
  }
  return `${tool.say(got.data)}${newNotes(worker)}`;
}

/** Whether the report was of an agent of a message, whose words then went where they belong. */
export async function report($: Engine, tunnel: Tunnel, e: AgentReport): Promise<boolean> {
  const worker = tunnel.workers.get(e.agentId);
  if (!worker) return false;
  tunnel.workers.delete(e.agentId);
  if (worker.isOver) return true;
  if (e.status === 'completed') {
    await end($, tunnel, worker, false, e.text);
  } else {
    const reason =
      e.status === 'stopped'
        ? 'The work was stopped in Claude Code.'
        : 'The work ended with an error in Claude Code. Send it again.';
    await end($, tunnel, worker, true, reason);
  }
  return true;
}

/** Posts what the agents of a message said, until there is nothing new or the message is over. */
async function post($: Engine, tunnel: Tunnel, message: Message): Promise<void> {
  do {
    await $.clock.sleep(POST_MS);
    if (!tunnel.messages.has(message)) return;
    await send($, tunnel, message, '/activity', { items: takeNews(message.feed) });
  } while (hasNews(message.feed));
  message.posting = undefined;
}

/** Hears a piece of an agent's response. It never waits, so the stream goes on at once. */
export function hear(
  $: Engine,
  tunnel: Tunnel,
  { message, part }: Worker,
  response: TurnStep,
  chunk: Chunk,
): void {
  gather(message.feed, part, response, chunk);
  if (!hasNews(message.feed) || !tunnel.messages.has(message)) return;
  message.posting ??= post($, tunnel, message).catch(() => undefined);
}
