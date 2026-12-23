// A Claude Code session and a studio for the hooks module's tests: `$` over plain data, and the
// module's own hooks raised by hand. A look for the studio past `looks` ends the session's clock,
// so the module's loop ends with the test.

import { register } from '../../hooks/register.ts';
import type { AgentSpec, Engine, Spawned, SpawnInput } from '../../hooks/tunnel/engine.ts';
import { until } from '../helpers/wait.ts';

export const HOME = '/home/ada';
export const PROJECT = '/work/shop';
export const TOKEN = 'secret-token-of-the-studio-0123456789';
export const ORIGIN = 'http://127.0.0.1:4100';
/** Where a second studio listens. */
export const OTHER_ORIGIN = 'http://127.0.0.1:4200';

type Reply = { ok: boolean; body: unknown };
export type Call = {
  origin: string;
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
  timeoutMs: number;
};

export type Setup = {
  files?: Record<string, string>;
  env?: Record<string, string>;
  /** How many looks for a studio are waited for before the session ends. */
  looks?: number;
  /**
   * The answers of `/requests/next`, in order; after the last one the studio is gone. A promise
   * that never settles is a wait that is still open.
   */
  next?: unknown[];
  /** The same for the studio at `OTHER_ORIGIN`. */
  otherNext?: unknown[];
  /** The answers of the other routes, by method and path; `{}` for a route not named. */
  routes?: Record<string, Reply | (() => Reply | Promise<Reply>)>;
  /** What the start of the agent with this number, from 1, comes to. */
  spawn?: (count: number) => Spawned | Promise<Spawned>;
};

/** What the engine ends a model response with. */
export const STEP_RESULT = { stopReason: 'end_turn' };
export const agentOf = (count: number): Spawned => ({
  model: 'claude-sonnet-5-6',
  agentId: `agent-${count}`,
});

type Raised = ($: Engine, e: object, next: (e: object) => unknown) => unknown;
type Registration = { event: string; matcher: unknown; hook: Raised };

const slashes = (path: string): string => path.replaceAll('\\', '/');

export function fakeSession(setup: Setup) {
  const { files = {}, env = { HOME }, next = [], routes = {}, spawn = agentOf } = setup;
  const { otherNext = [] } = setup;
  const queues: Record<string, unknown[]> = { [ORIGIN]: next, [OTHER_ORIGIN]: otherNext };
  let looks = setup.looks ?? 0;
  const reads: string[] = [];
  const lists: string[] = [];
  const calls: Call[] = [];
  const sleeps: number[] = [];
  const tools = new Set<string>();
  const agents: AgentSpec[] = [];
  const spawned: { input: SpawnInput; tools: string[] }[] = [];
  const stopped: string[] = [];
  const hooks: Registration[] = [];

  const $: Engine = {
    plugin: { root: '/plugin' },
    env: { get: async (name) => env[name] },
    fs: {
      read: async (path) => {
        reads.push(slashes(path));
        const text = files[slashes(path)];
        if (text === undefined) throw new Error(`ENOENT: ${path}`);
        return text;
      },
      list: async (path) => {
        lists.push(slashes(path));
        const folder = `${slashes(path)}/`;
        const names = Object.keys(files)
          .filter((file) => file.startsWith(folder) && !file.slice(folder.length).includes('/'))
          .map((file) => ({ name: file.slice(folder.length) }));
        if (names.length === 0) throw new Error(`ENOENT: ${path}`);
        return names;
      },
    },
    http: {
      fetch: async (url, { method, headers, body, timeoutMs }) => {
        const { origin, pathname, search } = new URL(url);
        const path = `${pathname}${search}`;
        calls.push({
          origin,
          method,
          path,
          headers,
          body: body === undefined ? undefined : JSON.parse(body),
          timeoutMs,
        });
        if (path === '/api/v1/requests/next') {
          const answer = await queues[origin]?.shift();
          if (answer === undefined) throw new Error('ECONNREFUSED');
          return { ok: true, text: JSON.stringify(answer) };
        }
        const route = routes[`${method} ${path}`] ?? { ok: true, body: {} };
        const reply = typeof route === 'function' ? await route() : route;
        return { ok: reply.ok, text: JSON.stringify(reply.body) };
      },
    },
    clock: {
      sleep: async (ms) => {
        sleeps.push(ms);
        if (ms === 5_000 && looks-- === 0) throw new Error('the session ended');
      },
    },
    tool: {
      register: async ({ name }) => {
        const tool = `mcp__kitvas__${name}`;
        tools.add(tool);
        return {
          tool,
          dispose: async () => {
            tools.delete(tool);
          },
        };
      },
      call: async ({ task_id }) => stopped.push(task_id),
    },
    agent: {
      register: async (spec) => {
        agents.push(spec);
        return { agent: `kitvas:${spec.name}` };
      },
      spawn: async (input) => {
        spawned.push({ input, tools: [...tools] });
        return spawn(spawned.length);
      },
    },
  };

  const on = (event: string, ...rest: unknown[]): void => {
    hooks.push({
      event,
      matcher: rest.length > 1 ? rest[0] : undefined,
      hook: rest.at(-1) as Raised,
    });
  };
  register(on);

  /** What the module answers to an event; `next` is the rest of Claude Code. */
  const raise = (
    event: string,
    e: object,
    rest: (e: object) => unknown = async () => 'next',
    matcher?: object,
  ): unknown => {
    const found = hooks.find(
      (each) => each.event === event && JSON.stringify(each.matcher) === JSON.stringify(matcher),
    );
    if (!found) throw new Error(`nothing hears ${event}`);
    return found.hook($, e, rest);
  };

  /** Every fake answers at once, so what the module still does is over after one more turn. */
  const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

  return {
    settle,
    $,
    reads,
    lists,
    calls,
    sleeps,
    tools,
    agents,
    spawned,
    stopped,
    raise,
    /** Starts the session and waits until its loop ended. */
    async run(): Promise<void> {
      await raise('session.start', { cwd: PROJECT, isInteractive: true });
      await until(() => looks < 0);
      await settle();
    },
    /** Streams one model response of an agent (of the main talk without one) through the module. */
    async turn(chunks: object[], agentId?: string): Promise<{ passed: object[]; result: unknown }> {
      const beneath = async function* () {
        yield* chunks;
        return STEP_RESULT;
      };
      const e = { turnId: 'turn-1', index: 0, model: 'claude-sonnet-5-6' };
      const stream = raise(
        'turn.step',
        agentId === undefined ? e : { ...e, agentId },
        beneath,
      ) as AsyncGenerator<object, unknown, void>;
      const passed: object[] = [];
      for (;;) {
        const got = await stream.next();
        if (got.done) return { passed, result: got.value };
        passed.push(got.value);
      }
    },
    use: (name: string, e: object = {}, agentId = 'agent-1'): unknown => {
      const tool = `mcp__kitvas__${name}`;
      return raise('tool.call', { ...e, tool, agentId }, undefined, { tool });
    },
    report: (status: string, text = '', agentId = 'agent-1'): unknown =>
      raise('agent.report', { agentId, status, text }),
    /** The calls to one route. */
    sent: (path: string): Call[] => calls.filter((each) => each.path === `/api/v1${path}`),
  };
}
