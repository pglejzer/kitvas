// The step a page keeps for a change an AI tool made for one of its messages.

import type { ChangeEvent } from '../../../../src/studio/api/requests/change-schemas.ts';
import type { RequestView } from '../../../../src/studio/api/requests/request-schemas.ts';
import type { Gesture } from '../store.ts';
import { text } from '../texts.ts';
import { clip } from './chips.ts';

/** `request`: the message; not known yet when its change was quicker than the list of requests. */
export function stepOfChange(change: ChangeEvent, request: RequestView | undefined): Gesture {
  // "Improve" and its like have no words of the person: the kind's name stands for them.
  const words = request?.text || text(`ai.kind.${request?.kind ?? 'say'}`);
  return {
    ops: change.ops,
    label: text('ai.variant.label', { label: clip(words) }),
    message: { id: change.request, undone: change.undo },
    ...(change.first ? {} : { join: true }),
  };
}
