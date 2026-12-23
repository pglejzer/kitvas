// `kitvas flow …`: the project's click-through flows (`.kitvas/flows.json`): make one, remove one,
// list them, set or remove the screen of an address, or check one (its screens in order, every
// broken link on the way and the addresses with no screen).

import {
  addFlow,
  brokenCount,
  checkTarget,
  type FlowMap,
  type FlowWalk,
  findFlow,
  flowMap,
  flowSummary,
  newFlow,
  setRoute,
  walkFlow,
} from '../../../drafts/index.ts';
import {
  type Flow,
  KitvasError,
  type LinkTarget,
  ROUTE_PATH,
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
  | { id: string; path: string; to: LinkTarget | null; before: LinkTarget | null }
  | ({ id: string; missing: FlowMap['missing'] } & FlowWalk);

function renderView(data: FlowView, t: Translate): string {
  if ('path' in data) {
    return data.to === null
      ? t('flow.route.removed', { id: data.id, path: data.path })
      : t('flow.route.set', { id: data.id, path: data.path, to: targetText(data.to) });
  }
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
  for (const route of data.gone) {
    lines.push(
      t('flow.check.gone', {
        path: route.path,
        to: targetText(route.to),
        problem: t(`link.problem.${route.problem}`),
      }),
    );
  }
  if (data.start !== null) {
    lines.push(t('flow.check.start', { problem: t(`link.problem.${data.start}`) }));
  }
  for (const { path, from } of data.missing) {
    lines.push(t('flow.check.missing', { path, from: from.join(', ') }));
  }
  if (brokenCount(data) === 0) {
    lines.push(t('flow.check.ok', { id: data.id, screens: data.screens.length }));
  }
  return lines.join('\n');
}

export function createFlowCommand(deps: DraftDeps) {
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
          const flow = newFlow({
            id,
            name: name.trim(),
            start: { draft: start, ...(state === undefined ? {} : { state }) },
          });
          writeFlows(ctx.cwd, addFlow(drafts, readFlows(ctx.cwd), flow));
          return { flow };
        }
        case 'route': {
          const [, , typed, target] = ctx.positionals;
          const { remove, state } = ctx.flags;
          if (id === undefined || typed === undefined || (!remove && target === undefined)) {
            throw new KitvasError('USAGE', { detail: ctx.t('flow.usage.route') });
          }
          // Git Bash on Windows rewrites an argument that starts with a slash into a file path.
          const path = typed.startsWith('/') ? typed : `/${typed}`;
          if (!ROUTE_PATH.test(path)) {
            const detail = ctx.t('studio.edit.screens.badAddress');
            throw new KitvasError('FLOW_INVALID', { detail });
          }
          const drafts = openDrafts(deps, ctx);
          const to: LinkTarget | null =
            remove || target === undefined
              ? null
              : { draft: target, ...(state === undefined ? {} : { state }) };
          if (to !== null) checkTarget(drafts, to);
          const { file, before } = setRoute(readFlows(ctx.cwd), id, path, to);
          writeFlows(ctx.cwd, file);
          return { id, path, to, before };
        }
        case 'remove': {
          const wanted = needId();
          requireWorkspace(ctx);
          const file = readFlows(ctx.cwd);
          findFlow(file, wanted);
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
          const flow = findFlow(readFlows(ctx.cwd), wanted);
          const { missing } = flowMap(drafts, flow);
          return { id: wanted, ...walkFlow(drafts, flow), missing };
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
