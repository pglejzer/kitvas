// `kitvas kit verify <id> [--only <Name>[,<Name>…]] [--current <Name>[,<Name>…]]`: the verify use
// case's answer, for the whole kit or for the named components (`--only`), with a sentence
// per issue, and the record of where each component of a `code` kit came from (C9). `kit.ts` routes here.

import {
  type ComparedEntry,
  VERIFY_STEPS,
  type VerifyFile,
  type VerifyIssue,
  type VerifyProgress,
} from '../../../checks/index.ts';
import { recordOrigins } from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';
import type { KitDeps } from './kit.ts';

/** `kit verify` as the CLI answers it: the verify file, each issue with its sentence. */
export type KitVerifyView = { view: 'verify' } & Omit<VerifyFile, 'issues'> & {
    issues: (VerifyIssue & { message: string })[];
  };

/** The component names of a flag such as `--only Button, Card`; [] when it is absent. */
export const namesOf = (flag: string | undefined): string[] =>
  (flag ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');

export async function verifyView(
  deps: KitDeps,
  ctx: CommandContext,
  id: string,
): Promise<KitVerifyView> {
  // verifyKit writes generated/kit.ts itself once the schema step passes; loading the kit
  // here first would turn a kit.json that fails the schema into an error instead of a report.
  const only = namesOf(ctx.flags.only);
  // A line on stderr for each page done: stdout keeps the answer alone.
  const progress: VerifyProgress = (step, done, total) =>
    ctx.err(ctx.t('kits.verify.progress', { step, done, total }));
  const file = await deps.verify(ctx.cwd, id, only.length > 0 ? only : undefined, progress);
  const current = namesOf(ctx.flags.current);
  try {
    recordOrigins(
      { kits: deps.kits, kitWriter: deps.kitWriter, files: deps.projectFiles(ctx.cwd) },
      id,
      { current },
    );
  } catch (error) {
    // A kit that fails the schema cannot load: verify's report says why, and nothing is recorded.
    if (!(error instanceof KitvasError)) throw error;
  }
  return {
    view: 'verify',
    ...file,
    issues: file.issues.map((issue) => ({ ...issue, message: ctx.t(issue.key, issue.params) })),
  };
}

export function renderVerify(data: KitVerifyView, t: Translate): string {
  const named = (state: string): string =>
    VERIFY_STEPS.filter((step) => data.steps[step] === state).join(', ');
  const lines = data.valid
    ? [t('kits.verify.ok', { id: data.kit, steps: named('passed') })]
    : [
        t('kits.verify.failed', { id: data.kit, count: data.issues.length }),
        ...data.issues.map((issue) => `  ${issue.step}  ${issue.path}: ${issue.message}`),
      ];
  // A valid kit can still carry advice (a component without a reference image).
  if (data.valid && data.issues.length > 0) {
    lines.push(
      t('kits.verify.advice'),
      ...data.issues.map((issue) => `  ${issue.step}  ${issue.path}: ${issue.message}`),
    );
  }
  const skipped = named('skipped');
  if (skipped) lines.push(t('kits.verify.skipped', { steps: skipped }));
  const compared = data.compared ?? [];
  if (compared.length > 0) {
    const count = (level: ComparedEntry['level']): number =>
      compared.filter((row) => row.level === level).length;
    lines.push(
      t('kits.verify.compared', {
        app: count('app'),
        package: count('package'),
        code: count('code'),
        read: count('read'),
      }),
    );
  }
  const part = data.only ? [t('kits.verify.only', { names: data.only.join(', ') })] : [];
  return [...lines, ...data.notes.map((note) => t(note)), ...part].join('\n');
}
