// The talk with the AI tool as plain rules over the draft's requests: which messages are open, what
// each is at, and which one the next words go on from. A request without `ai` is no message of the
// talk (a "why", or one made before the talk was).

import type {
  PartView,
  RequestView,
} from '../../../../../src/studio/api/requests/request-schemas.ts';
import type { TreeNode } from '../../../../channel/edit-protocol.ts';
import { standInOf } from '../../select/selection.ts';
import { aiName, text } from '../../texts.ts';
import { presenceOf } from '../names.ts';
import { messageAtWork, type Work } from './at-work.ts';

export type Talk = {
  id: string;
  /** waiting: no tool took it yet. working: a tool has it. choice: it changed the page and nobody decided. */
  state: 'waiting' | 'working' | 'choice';
  /** The elements as the page names them now. */
  elements: readonly string[];
  /** What the tool does now, worded ("changing the page"); empty when it said nothing. */
  step: string;
  /** The tool's name (`by`, else the one that listens, else "AI"). */
  by: string;
  /** Several agents share the message out; `parts` is empty until the lead has done it. */
  team: boolean;
  parts: readonly PartView[];
};

/** Whether the agent of a part is done with it, however it went. */
export const partEnded = ({ state }: PartView): boolean =>
  state !== 'waiting' && state !== 'working';

/** The tool of a message: the one that took it, else the one that listens. */
export const toolOf = (request: RequestView): string => request.by ?? aiName();

/** What the tool does now, worded; empty while it does nothing or said nothing. */
export function stepOf(request: RequestView): string {
  const step = request.status === 'taken' ? request.steps.at(-1) : undefined;
  return step === undefined ? '' : text(`ai.step.${step}`);
}

function stateOf(request: RequestView): Talk['state'] | null {
  if (request.ai === null) return null;
  if (request.status === 'waiting') return 'waiting';
  if (request.status === 'taken') return 'working';
  return request.changed && request.decision === null ? 'choice' : null;
}

/** The open messages, newest first. One that a later open or kept message goes on from is not listed. */
export function talksOf(requests: readonly RequestView[]): Talk[] {
  const goneOn = new Set(
    requests
      .filter((request) => stateOf(request) !== null || request.decision === 'kept')
      .map((request) => request.follows),
  );
  return requests.flatMap((request): Talk[] => {
    const state = stateOf(request);
    if (state === null || goneOn.has(request.id)) return [];
    const { id, elements, team, parts } = request;
    return [{ id, state, elements, step: stepOf(request), by: toolOf(request), team, parts }];
  });
}

/** The open messages as the page shows them: one a listening tool is about to take is at work. */
export function talksNow(state: Work): Talk[] {
  const working = messageAtWork(state)?.id;
  return talksOf(state.requests).map(
    (talk): Talk => (talk.id === working ? { ...talk, state: 'working' } : talk),
  );
}

/**
 * The talk the next words go on from: the one to decide on that holds the first selected element.
 * An element that left the page is stood for by the one around it (`standInOf`).
 */
export function followingOf(
  requests: readonly RequestView[],
  selection: readonly string[],
  tree: readonly TreeNode[],
): Talk | null {
  const [first] = selection;
  if (first === undefined) return null;
  const present = presenceOf(tree);
  const holds = (id: string): boolean => standInOf(id, present) === first;
  const open = talksOf(requests);
  return open.find((talk) => talk.state === 'choice' && talk.elements.some(holds)) ?? null;
}
