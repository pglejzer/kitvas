// `kitvas flow …`: the project's click-through flows (`.kitvas/flows.json`): make one, remove one,
// list them, or check one (its screens in order and every broken link on the way).

import {
  type BrokenLink,
  brokenCount,
  flowSummary,
  type Stop,
  type TargetProblem,
  targetProblem,
  walkFlow,
} from '../../../drafts/index.ts';
import {
  type Flow,
  FlowSchema,
  KitvasError,
  MAX_FLOWS,
  readFlows,
  type Translate,
  writeFlows,
} from '../../../shared/index.ts';
import { defineCommand, requireWorkspace } from '../../registry.ts';
import { type DraftDeps, openDrafts } from '../draft/draft.ts';
import { targetText } from '../draft/link.ts';

export type FlowView =
  | { flow: Flow }
  | { id: string }
  | { flows: (Flow & { screens: number; broken: number })[] }
  | { id: string; screens: Stop[]; broken: BrokenLink[]; start: TargetProblem | null };

function renderView(data: FlowView, t: Translate): string {
  if ('flow' in data)
    return t('flow.new.ok', { id: data.flow.id, start: targetText(data.flow.start) });
  if ('flows' in data) {
    if (data.flows.length === 0) return t('flow.list.none');
    return data.flows
      .map((flow) =>
        t('flow.list.row', {
          id: flow.id,
          name: flow.name,
          screens: flow.screens,
          broken: flow.broken,
        }),
      )
      .join('\n');
  }
  if (!('screens' in data)) return t('flow.remove.ok', { id: data.id });
  const lines = data.screens.map((stop, at) =>
    t('flow.check.screen', { step: at + 1, draft: stop.draft, state: stop.state }),
  );
  for (const link of data.broken) {
    lines.push(
      t('flow.check.broken', {
        draft: link.draft,
        element: link.element,
        to: targetText(link.to),
        problem: t(`link.problem.${link.problem}`),
      }),
    );
  }
  if (data.start !== null) {
    lines.push(t('flow.check.start', { problem: t(`link.problem.${data.start}`) }));
  }
  if (brokenCount(data) === 0) {
    lines.push(t('flow.check.ok', { id: data.id, screens: data.screens.length }));
  }
  return lines.join('\n');
}

export function createFlowCommand(deps: DraftDeps) {
  const invalid = (detail: string) => new KitvasError('FLOW_INVALID', { detail });
  return defineCommand<FlowView>({
    name: 'flow',
    summary: 'command.flow.summary',
    run(ctx) {
      const sub = ctx.positionals[0];
      const id = ctx.positionals[1];
      const needId = (): string => {
        if (id === undefined) throw new KitvasError('USAGE', { detail: ctx.t('flow.usage.id') });
        return id;
      };
      switch (sub) {
        case 'new': {
          const { name, start, state } = ctx.flags;
          if (id === undefined || name === undefined || start === undefined) {
            throw new KitvasError('USAGE', { detail: ctx.t('flow.usage.new') });
          }
          const drafts = openDrafts(deps, ctx);
          const made = FlowSchema.safeParse({
            id,
            name: name.trim(),
            start: { draft: start, ...(state === undefined ? {} : { state }) },
          });
          if (!made.success) {
            const first = made.error.issues[0];
            throw invalid(`${first?.path.join('.') ?? ''}: ${first?.message ?? ''}`);
          }
          const { data: flow } = made;
          if (targetProblem(drafts, flow.start) !== null) {
            throw invalid(`"${start}" is not a draft that can start a flow, or has no such state`);
          }
          const file = readFlows(ctx.cwd);
          if (file.flows.some((one) => one.id === flow.id)) throw invalid(`flow "${id}" exists`);
          if (file.flows.length >= MAX_FLOWS)
            throw invalid(`a project keeps at most ${MAX_FLOWS} flows`);
          writeFlows(ctx.cwd, { ...file, flows: [...file.flows, flow] });
          return { flow };
        }
        case 'remove': {
          const wanted = needId();
          requireWorkspace(ctx);
          const file = readFlows(ctx.cwd);
          if (!file.flows.some((one) => one.id === wanted)) {
            throw new KitvasError('FLOW_NOT_FOUND', { id: wanted });
          }
          writeFlows(ctx.cwd, { ...file, flows: file.flows.filter((one) => one.id !== wanted) });
          return { id: wanted };
        }
        case 'list': {
          const drafts = openDrafts(deps, ctx);
          return {
            flows: readFlows(ctx.cwd).flows.map((flow) => flowSummary(drafts, flow)),
          };
        }
        case 'check': {
          const wanted = needId();
          const drafts = openDrafts(deps, ctx);
          const flow = readFlows(ctx.cwd).flows.find((one) => one.id === wanted);
          if (flow === undefined) throw new KitvasError('FLOW_NOT_FOUND', { id: wanted });
          return { id: wanted, ...walkFlow(drafts, flow.start) };
        }
        default:
          throw new KitvasError('USAGE', {
            detail: ctx.t('flow.usage.unknown', { name: sub ?? '' }),
          });
      }
    },
    render: renderView,
    failure(data) {
      if (!('screens' in data) || brokenCount(data) === 0) return undefined;
      return new KitvasError('FLOW_BROKEN', { id: data.id, count: brokenCount(data) });
    },
  });
}
