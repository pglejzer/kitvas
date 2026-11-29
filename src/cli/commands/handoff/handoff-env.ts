// `kitvas handoff env [--only a,b]`: which programs are on the PATH, with their versions (ADR 0097).
// Only each program's version command runs; nothing is installed and no network is called.

import { type EnvFacts, MAX_ONLY, PROBE_ID, type Probes, readEnv } from '../../../handoff/index.ts';
import { type Host, KitvasError, type Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';

export type EnvCommandDeps = { probes: Probes; host: Host };
export type EnvView = { view: 'env' } & EnvFacts;

const invalid = (reason: string, at = 'only'): KitvasError =>
  new KitvasError('HANDOFF_INVALID', { at, reason });

/** `--only a,b`: at most 20 program names, each once; null without the option. */
function onlyOf(text: string | undefined): string[] | null {
  if (text === undefined) return null;
  const ids = text.split(',').map((part) => part.trim());
  const bad = ids.find((id) => !PROBE_ID.test(id));
  if (bad !== undefined) throw invalid(bad);
  const unique = [...new Set(ids)];
  if (unique.length > MAX_ONLY) throw invalid('count');
  return unique;
}

export async function runEnv(deps: EnvCommandDeps, ctx: CommandContext): Promise<EnvView> {
  const facts = await readEnv(deps, { only: onlyOf(ctx.flags.only) });
  return { view: 'env', ...facts };
}

export function renderEnv(data: EnvView, t: Translate): string {
  const found = data.runtimes.filter((runtime) => runtime.found);
  const missing = data.runtimes.filter((runtime) => !runtime.found).map((runtime) => runtime.id);
  const lines = [
    t('handoff.env.head', {
      os: data.os,
      wsl: data.wsl ? t('handoff.env.wsl') : '',
      shell: data.shell ?? '-',
      found: found.length,
      total: data.runtimes.length,
    }),
    ...found.map((runtime) =>
      t('handoff.env.found', {
        id: runtime.id,
        version: runtime.version ?? '',
        path: runtime.path ?? '',
      }),
    ),
  ];
  if (missing.length > 0) lines.push(t('handoff.env.missing', { ids: missing.join(', ') }));
  return lines.join('\n');
}
