// The project's flows as they are changed: a new flow, a screen's address set, renamed or removed.
// Every change is pure over the file read and keeps the other flows as they are; the command and the
// studio write the file.

import {
  type Flow,
  FlowSchema,
  type FlowsFile,
  KitvasError,
  type LinkTarget,
  MAX_FLOWS,
} from '../../../shared/index.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import { targetProblem } from './link-problems.ts';
import { flowSlugs, walkFlow } from './walk-flow.ts';

const invalid = (detail: string) => new KitvasError('FLOW_INVALID', { detail });

/** A flow as the file takes it; throws `FLOW_INVALID` naming what is wrong. */
export function checkedFlow(value: unknown): Flow {
  const made = FlowSchema.safeParse(value);
  if (made.success) return made.data;
  const first = made.error.issues[0];
  throw invalid(`${first?.path.join('.') ?? ''}: ${first?.message ?? ''}`);
}

/**
 * A new flow as the file takes it. One given no routes gets the address `/` for its start: a start
 * with no address leaves the flow once another screen becomes the start.
 */
export function newFlow(flow: Pick<Flow, 'id' | 'name' | 'start'>): Flow {
  return checkedFlow({ routes: [{ path: '/', to: flow.start }], ...flow });
}

/** Throws `FLOW_INVALID` when a flow cannot start at, or an address cannot lead to, `to`. */
export function checkTarget(drafts: DraftStore, to: LinkTarget): void {
  if (targetProblem(drafts, to) === null) return;
  throw invalid(`"${to.draft}" is not a draft that can be played, or has no such state`);
}

/** The flow `id`; throws `FLOW_NOT_FOUND`. */
export function findFlow(file: FlowsFile, id: string): Flow {
  const found = file.flows.find((one) => one.id === id);
  if (found === undefined) throw new KitvasError('FLOW_NOT_FOUND', { id });
  return found;
}

export const replaceFlow = (file: FlowsFile, flow: Flow): FlowsFile => ({
  ...file,
  flows: file.flows.map((one) => (one.id === flow.id ? flow : one)),
});

/** The file with a new flow at its end. */
export function addFlow(drafts: DraftStore, file: FlowsFile, flow: Flow): FlowsFile {
  checkTarget(drafts, flow.start);
  if (file.flows.some((one) => one.id === flow.id)) throw invalid(`flow "${flow.id}" exists`);
  if (file.flows.length >= MAX_FLOWS) throw invalid(`a project keeps at most ${MAX_FLOWS} flows`);
  return { ...file, flows: [...file.flows, flow] };
}

/** Sets, or with `to` null removes, the screen of an address; pure. `before`: what it led to. */
export function setRoute(
  file: FlowsFile,
  flow: string,
  path: string,
  to: LinkTarget | null,
): { file: FlowsFile; before: LinkTarget | null } {
  const found = findFlow(file, flow);
  const before = found.routes.find((route) => route.path === path)?.to ?? null;
  let routes = found.routes.filter((route) => route.path !== path);
  if (to !== null) {
    routes =
      before === null
        ? [...found.routes, { path, to }]
        : found.routes.map((route) => (route.path === path ? { path, to } : route));
  }
  return { file: replaceFlow(file, checkedFlow({ ...found, routes })), before };
}

/** The route of `was` under the address `path`, in its place; `path` must be free. */
export function renameRoute(file: FlowsFile, flow: string, was: string, path: string): FlowsFile {
  const found = findFlow(file, flow);
  if (found.routes.some((route) => route.path === path)) {
    throw invalid(`"${path}" already has a screen`);
  }
  const routes = found.routes.map((route) => (route.path === was ? { ...route, path } : route));
  return replaceFlow(file, checkedFlow({ ...found, routes }));
}

/** The flows that hold a draft: it is the start, has a route, or the walk reaches it. */
export function flowsWith(drafts: DraftStore, file: FlowsFile, slug: string): Flow[] {
  return file.flows.filter((flow) => flowSlugs(flow, walkFlow(drafts, flow)).includes(slug));
}
