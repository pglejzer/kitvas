// The part of Claude Code's interface for plugins that the tunnel uses, from its own declarations
// (Claude Code 2.1.355). They are written here because the module `claude-code` exists only inside
// Claude Code, never for the type check of this repository.

export type HttpInit = {
  method: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
};

export type ToolSpec = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  isDeferred: boolean;
};

/** What a register call answers: the full name, and what takes the registration back. */
export type RegisteredTool = { tool: string; dispose: () => Promise<void> };

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export type AgentSpec = {
  name: string;
  description: string;
  prompt: string;
  tools: readonly string[];
  effort: Effort;
  omitClaudeMd: true;
};

export type SpawnInput = {
  subagentType: string;
  prompt: string;
  description: string;
  model: string;
};

/** A started agent, or the reason none was started. */
export type Spawned =
  | { model: string; agentId?: string; deny?: undefined }
  | { deny: string; model?: undefined; agentId?: undefined };

/** `$`: everything a hooks module reaches outside itself. */
export type Engine = {
  plugin: { root: string };
  env: { get: (name: string) => Promise<string | undefined> };
  fs: {
    read: (path: string) => Promise<string>;
    /** Rejects for a folder that is not there. */
    list: (path: string) => Promise<{ name: string }[]>;
  };
  http: { fetch: (url: string, init: HttpInit) => Promise<{ ok: boolean; text: string }> };
  clock: { sleep: (ms: number) => Promise<void> };
  tool: {
    register: (spec: ToolSpec) => Promise<RegisteredTool>;
    call: (input: { tool: 'TaskStop'; task_id: string }) => Promise<unknown>;
  };
  agent: {
    register: (spec: AgentSpec) => Promise<{ agent: string }>;
    spawn: (input: SpawnInput) => Promise<Spawned>;
  };
};

export type SessionStart = { isInteractive: boolean };

/** A tool call: the tool's own arguments stand beside its name. */
export type ToolCall = { tool: string; agentId?: string; [argument: string]: unknown };
export type ToolResult = { result: unknown } | { deny: string };

export type AgentReport = {
  agentId: string;
  status: 'completed' | 'failed' | 'stopped';
  text: string;
};
export type ReportResult = { text: string } | { consumed: string };

/** One response of a model. `agentId`: absent on the main talk. */
export type TurnStep = { turnId: string; index: number; model: string; agentId?: string };

type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
};

/** A piece of a response as it is streamed. */
export type Chunk =
  | { kind: 'text' | 'thinking'; index: number; text: string }
  | { kind: 'stop'; stopReason: string | null; usage: Usage | null }
  | { kind: 'tool' | 'input' | 'engine' };

/** What is beneath, and the hook itself: the chunks, then the result of the response. */
type Stream = (e: TurnStep) => AsyncGenerator<Chunk, unknown, void>;

type Hook<Input, Result> = (
  $: Engine,
  e: Input,
  next: (e: Input) => Promise<Result>,
) => Result | Promise<Result>;

/** Registers a hook on an event; a matcher narrows what it hears. */
export type On = {
  (event: 'session.start', hook: Hook<SessionStart, { cwd: string }>): unknown;
  (event: 'tool.call', matcher: { tool: string }, hook: Hook<ToolCall, ToolResult>): unknown;
  (
    event: 'agent.offer',
    matcher: { agent: string },
    hook: Hook<{ agent: string }, { isOffered: boolean }>,
  ): unknown;
  (event: 'agent.report', hook: Hook<AgentReport, ReportResult>): unknown;
  (event: 'turn.step', hook: ($: Engine, e: TurnStep, next: Stream) => ReturnType<Stream>): unknown;
};
