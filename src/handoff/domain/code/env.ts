// What `kitvas handoff env` reads (ADR 0097): the programs on the PATH that a new project may need,
// with their versions. The probes are data and name no stack; an id that is not in the list is
// asked with `--version`. Pure: the programs are found and run by the `Probes` port.

export type Probe = { id: string; args: readonly string[] };

/** The programs `handoff env` asks for when `--only` is not given, in this order. */
export const PROBE_IDS = [
  'node',
  'npm',
  'pnpm',
  'yarn',
  'bun',
  'deno',
  'python3',
  'python',
  'pip',
  'uv',
  'ruby',
  'gem',
  'bundle',
  'php',
  'composer',
  'go',
  'dotnet',
  'java',
  'elixir',
  'mix',
  'cargo',
  'rustc',
] as const;

/** The programs that tell their version by other arguments than `--version`. */
const OWN_ARGS: Readonly<Record<string, readonly string[]>> = {
  go: ['version'],
  java: ['-version'],
};

/** A program's id as `--only` takes it: a plain command name, never a path or an option. */
export const PROBE_ID = /^[a-z][a-z0-9._-]{0,31}$/;

/** At most this many ids in one `--only`. */
export const MAX_ONLY = 20;

/** How the program `id` is asked for its version. */
export function probeOf(id: string): Probe {
  return { id, args: OWN_ARGS[id] ?? ['--version'] };
}

export const PROBES: readonly Probe[] = PROBE_IDS.map(probeOf);

/** The first version number in a program's output (`v24.11.0` gives `24.11.0`), or null. */
export function versionOf(output: string): string | null {
  return /\d+(?:\.\d+)+/.exec(output)?.[0] ?? null;
}

/**
 * One program. `found` only when it ran, ended with 0 and told a version. `path` is the file found
 * on the PATH, also when it did not run (the Windows Store's `python.exe` stand-in ends with 9009).
 * `known`: the id is one of `PROBE_IDS`.
 */
export type Runtime = {
  id: string;
  known: boolean;
  found: boolean;
  version: string | null;
  path: string | null;
};

/** `shell` is the file name of `SHELL`, else of `ComSpec`; `wsl` says Linux runs under Windows. */
export type EnvFacts = {
  os: 'windows' | 'macos' | 'linux' | 'other';
  wsl: boolean;
  shell: string | null;
  runtimes: Runtime[];
};
