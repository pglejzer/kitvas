// The flows that hold the draft, as the brief of the code hand-off tells them: every screen's
// addresses, and what this draft leads to.

import { type DraftStore, flowMap, flowsWith } from '../../../drafts/index.ts';
import type { FlowsFile } from '../../../shared/index.ts';
import type { CodeBrief } from '../../domain/code/brief.ts';

export function briefFlows(
  drafts: DraftStore,
  file: FlowsFile,
  slug: string,
): NonNullable<CodeBrief['flows']> {
  return flowsWith(drafts, file, slug).map((flow) => {
    const map = flowMap(drafts, flow);
    const screens = map.screens.map(({ draft, title, paths }) => ({
      draft,
      title,
      paths: paths.map(({ path }) => path),
      start: draft === flow.start.draft,
      current: draft === slug,
    }));
    return {
      id: flow.id,
      name: flow.name,
      screens,
      leads: map.leads
        .filter((lead) => lead.from === slug)
        .map(({ by, at, to }) => ({
          by,
          at,
          to,
          path: screens.find((screen) => screen.draft === to)?.paths[0] ?? null,
        })),
      missing: map.missing.filter(({ from }) => from.includes(slug)).map(({ path }) => path),
    };
  });
}
