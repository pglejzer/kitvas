// Use case: `kitvas handoff env`. Which programs are on the PATH and what version each tells. Only
// each program's version command runs, with fixed arguments; nothing here names a stack (ADR 0097).

import { type Host, isWsl } from '../../../shared/index.ts';
import {
  type EnvFacts,
  PROBE_IDS,
  PROBES,
  probeOf,
  type Runtime,
  versionOf,
} from '../../domain/code/env.ts';
import type { Probes } from '../../ports/probes.ts';

export type EnvDeps = { probes: Probes; host: Host };

const KNOWN: ReadonlySet<string> = new Set(PROBE_IDS);

const OS: Readonly<Record<string, EnvFacts['os']>> = {
  win32: 'windows',
  darwin: 'macos',
  linux: 'linux',
};

/** The last part of a path, whichever slash it uses. */
const fileName = (path: string): string => path.split(/[\\/]/).pop() ?? path;

export async function readEnv(
  deps: EnvDeps,
  input: { only: readonly string[] | null },
): Promise<EnvFacts> {
  const { probes, host } = deps;
  const asked = input.only === null ? PROBES : input.only.map(probeOf);
  const runtimes = await Promise.all(
    asked.map(async (probe): Promise<Runtime> => {
      const path = probes.find(probe.id) ?? null;
      const known = KNOWN.has(probe.id);
      if (path === null) return { id: probe.id, known, found: false, version: null, path };
      const result = await probes.run(path, probe.args);
      const version = result.code === 0 ? versionOf(result.output) : null;
      return { id: probe.id, known, found: version !== null, version, path };
    }),
  );
  const shell = host.env.SHELL ?? host.env.ComSpec;
  return {
    os: OS[host.platform] ?? 'other',
    wsl: host.platform === 'linux' && isWsl(host),
    shell: shell === undefined || shell === '' ? null : fileName(shell),
    runtimes,
  };
}
