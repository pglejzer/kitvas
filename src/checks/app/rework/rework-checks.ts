// The rework rules of a check (ADR 0045), and what was kept of the original.

import type { Kept, RawFinding } from '../../domain/findings/finding.ts';
import { VIEWPORTS } from '../../domain/page/page.ts';
import type { Before } from '../../domain/rework/before.ts';
import {
  actionNowLinkFindings,
  beforeProblemFindings,
  protectedFindings,
  reworkKept,
  reworkScore,
} from '../../domain/rework/rework.ts';
import type { VisitInput } from '../../domain/rules/index.ts';
import { uncappedFindings } from '../before.ts';

type ReworkResult = {
  findings: RawFinding[];
  score: { fixed: number; left: number } | null;
  kept: Kept | null;
};

const isMainWidth = (width: number): boolean =>
  VIEWPORTS.some((viewport) => viewport.width === width);

/**
 * The rework rules (ADR 0045) over the baseline state's visits at the phone and laptop widths: the
 * protected items once the person confirmed them, the original's controls that became links, and the
 * original's problems against this version's, counted with no cap. Nothing when no page was measured,
 * since nothing could be held against the original then.
 */
export function reworkChecks(before: Before, measured: VisitInput[]): ReworkResult {
  const visits = measured.filter(
    (visit) => visit.stateKind === 'baseline' && isMainWidth(visit.seen.width),
  );
  if (visits.length === 0) return { findings: [], score: null, kept: null };
  const kept = reworkKept(before.inventory.items, visits);
  const findings = actionNowLinkFindings(before.inventory.items, visits);
  if (before.protected?.confirmed === true) {
    findings.push(...protectedFindings(before.protected.items, visits));
  }
  if (before.problems === null) return { findings, score: null, kept };
  const after = uncappedFindings(visits);
  findings.push(...beforeProblemFindings(before.problems, after));
  return { findings, score: reworkScore(before.problems, after), kept };
}
