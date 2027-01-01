// `kitvas handoff claude <slug>`: the latest version of a draft as a page for claude.ai. Offline: the
// skill puts the files up and gives its result to `handoff sent`.

import { type PreparedClaude, prepareClaude } from '../../../handoff/index.ts';
import { publishDraft, type RenderDeps } from '../../../render/index.ts';
import type { Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';
import { disposeRenderTools } from '../draft/build.ts';
import { openDrafts, slugAt } from '../draft/draft.ts';
import type { FigmaCommandDeps } from './handoff-figma.ts';

export type ClaudeView = { view: 'claude' } & PreparedClaude;

export async function runClaude(deps: FigmaCommandDeps, ctx: CommandContext): Promise<ClaudeView> {
  const drafts = openDrafts(deps, ctx);
  const slug = slugAt(ctx, 1);
  const tools = deps.render();
  try {
    const render: RenderDeps = { drafts, kits: deps.kits, ...tools };
    const prepared = await prepareClaude(
      { drafts, files: deps.files, publish: (name) => publishDraft(render, name), t: ctx.t },
      { slug, about: ctx.flags.about },
    );
    return { view: 'claude', ...prepared };
  } finally {
    await disposeRenderTools(tools);
  }
}

export function renderClaude(data: ClaudeView, t: Translate): string {
  const lines = [
    t('handoff.claude.head', {
      slug: data.slug,
      version: data.version,
      files: data.files.length,
      size: (data.size / 1024 / 1024).toFixed(1),
    }),
    t('handoff.claude.dir', { dir: data.dir }),
    t('handoff.checks', {
      state: data.checks.state,
      errors: data.checks.errors,
      warnings: data.checks.warnings,
    }),
  ];
  if (data.earlier !== null) {
    const { version, at, url } = data.earlier;
    lines.push(t('handoff.claude.earlier', { version, at, url }));
  }
  if (data.unreviewed.length > 0) {
    lines.push(t('handoff.claude.unreviewed', { paths: data.unreviewed.join(', ') }));
  }
  return lines.join('\n');
}
