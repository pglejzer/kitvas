// `kitvas handoff …`: a finished draft to Figma (plan 21: `figma`, `sent`, `list`), to claude.ai
// (`claude`) and into the project's code (plan 22: `target`, `brief`, `changes`, `compare`, `sent`;
// ADR 0097: `env`). The router of the subcommands; each lives in its own file. `sent` keeps every
// kind of send in the draft's record.

import { KitvasError } from '../../../shared/index.ts';
import { type Command, defineCommand } from '../../registry.ts';
import { type ClaudeView, renderClaude, runClaude } from './handoff-claude.ts';
import {
  type CodeCommandDeps,
  type CodeView,
  renderCode,
  runBrief,
  runChanges,
  runCompare,
  runTarget,
} from './handoff-code.ts';
import { type EnvCommandDeps, runEnv } from './handoff-env.ts';
import {
  type FigmaCommandDeps,
  type FigmaView,
  renderFigma,
  runFigma,
  runList,
  runSent,
} from './handoff-figma.ts';

/** Every subcommand, in the order the skill uses them. */
export const HANDOFF_SUBCOMMANDS = [
  'figma',
  'claude',
  'sent',
  'list',
  'env',
  'target',
  'brief',
  'changes',
  'compare',
] as const;
export type HandoffSubcommand = (typeof HANDOFF_SUBCOMMANDS)[number];

export type HandoffDeps = FigmaCommandDeps & CodeCommandDeps & EnvCommandDeps;
export type HandoffView = FigmaView | ClaudeView | CodeView;

const isSubcommand = (text: string): text is HandoffSubcommand =>
  (HANDOFF_SUBCOMMANDS as readonly string[]).includes(text);

const isFigmaView = (data: HandoffView): data is FigmaView =>
  data.view === 'figma' || data.view === 'sent' || data.view === 'list';

export function createHandoffCommand(deps: HandoffDeps): Command {
  return defineCommand<HandoffView>({
    name: 'handoff',
    summary: 'command.handoff.summary',
    run(ctx) {
      const sub = ctx.positionals[0] ?? '';
      if (!isSubcommand(sub)) {
        const names = HANDOFF_SUBCOMMANDS.join(', ');
        throw new KitvasError('USAGE', {
          detail: ctx.t('handoff.usage.unknown', { name: sub, names }),
        });
      }
      switch (sub) {
        case 'figma':
          return runFigma(deps, ctx);
        case 'claude':
          return runClaude(deps, ctx);
        case 'sent':
          return runSent(deps, ctx);
        case 'list':
          return runList(deps, ctx);
        case 'env':
          return runEnv(deps, ctx);
        case 'target':
          return runTarget(deps, ctx);
        case 'brief':
          return runBrief(deps, ctx);
        case 'changes':
          return runChanges(deps, ctx);
        case 'compare':
          return runCompare(deps, ctx);
      }
    },
    render(data, t) {
      if (data.view === 'claude') return renderClaude(data, t);
      return isFigmaView(data) ? renderFigma(data, t) : renderCode(data, t);
    },
  });
}
