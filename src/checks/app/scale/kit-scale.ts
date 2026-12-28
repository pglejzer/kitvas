// Use case: `kitvas kit scale`. The spacing, sizes of type, radii and shadows the kit's drawn
// examples use, counted by value (plus those of a rework's original when a draft is named), and the
// tokens the kit lacks of them. A kit styled with utility classes has no such tokens to give: it
// says so, and no browser is opened.

import type { DraftStore } from '../../../drafts/index.ts';
import { cssVarName, requireKit } from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { proposeScale, type ScaleGroup } from '../../domain/scan/scale.ts';
import { type StyleCounts, sumCounts } from '../../domain/scan/style-counts.ts';
import { readBefore } from '../before.ts';
import type { DrawDeps } from '../draw/draw-examples.ts';
import { inspectExamples } from '../verify/inspect-examples.ts';

export type ScaleDeps = DrawDeps & { drafts: DraftStore; t: Translate };

export type KitScale = {
  id: string;
  /** The examples counted. */
  examples: number;
  /** The kit's styles are utility classes: nothing is counted or proposed. */
  classes: boolean;
  groups: ScaleGroup[];
  /** DTCG groups to add to the project's token file; `{}` when nothing is lacking. */
  tokens: Record<string, unknown>;
};

/** The counts of the draft's original; a draft with none is a usage error. */
function originalCounts(deps: ScaleDeps, slug: string): StyleCounts {
  const counts = readBefore(deps.drafts, slug)?.counts ?? null;
  if (counts === null) {
    throw new KitvasError('USAGE', { detail: deps.t('kits.scale.noCounts', { slug }) });
  }
  return counts;
}

export async function kitScale(
  deps: ScaleDeps,
  project: string,
  id: string,
  draft?: string,
): Promise<KitScale> {
  const loaded = requireKit(deps.kits, id);
  const original = draft === undefined ? [] : [originalCounts(deps, draft)];
  if (loaded.kit.runtime.styles.tailwind !== undefined) {
    return { id, examples: 0, classes: true, groups: [], tokens: {} };
  }
  const reports = await inspectExamples(deps, project, id, { counts: true });
  const counts = sumCounts([...reports.map(({ report }) => report.counts), ...original]);
  const tokens = loaded.tokens.map(({ path, type }) => ({ name: cssVarName(path), type }));
  return { id, examples: reports.length, classes: false, ...proposeScale(counts, tokens) };
}
