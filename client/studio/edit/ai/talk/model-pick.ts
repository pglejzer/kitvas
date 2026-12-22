// The model and the effort the person picked for the talk, kept per browser. Every message sent
// from the page carries the pick (`ai/api.ts`); the pickers on the page show it.

import {
  AI_EFFORTS,
  AI_MODELS,
  DEFAULT_AI,
} from '../../../../../src/studio/api/requests/request-limits.ts';
import type { RequestView } from '../../../../../src/studio/api/requests/request-schemas.ts';

export type Ai = NonNullable<RequestView['ai']>;

/** The local-storage key of the pick: the model and the effort with a space between. */
export const AI_PICK_KEY = 'kitvas-ai';

/** The kept pick; a part that is not in the lists, or a storage that refuses, reads as the default. */
export function readAiPick(storage: () => Pick<Storage, 'getItem'>): Ai {
  try {
    const [model, effort] = (storage().getItem(AI_PICK_KEY) ?? '').split(' ');
    return {
      model: AI_MODELS.find((one) => one === model) ?? DEFAULT_AI.model,
      effort: AI_EFFORTS.find((one) => one === effort) ?? DEFAULT_AI.effort,
    };
  } catch {
    return DEFAULT_AI;
  }
}

let picked = readAiPick(() => window.localStorage);
const listeners = new Set<() => void>();

export const pickedAi = (): Ai => picked;

/** Sets the pick for this page, and for the next ones where the storage takes it. */
export function pickAi(next: Ai): void {
  picked = next;
  try {
    window.localStorage.setItem(AI_PICK_KEY, `${next.model} ${next.effort}`);
  } catch {
    // Private windows and blocked storage: the pick holds for this page.
  }
  for (const listener of listeners) listener();
}

export function onAiPick(listener: () => void): void {
  listeners.add(listener);
}
