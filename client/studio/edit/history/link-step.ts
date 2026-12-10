// Undo and redo of a link step (flows design, "Linking in the editor"): a change of where an
// element leads is in no version, so its step has no ops and never reaches the edits route. Undo
// sets the target the element had before and redo the one the step set, both through the links
// route; the step itself moves between the stacks unchanged, so it can go back and forth.

import type { LinkSet, SetLinkRequest } from '../../../../src/studio/api/flows/flow-schemas.ts';
import type { Answer } from '../api.ts';
import type { Gesture, Store } from '../store.ts';
import { sameStep } from '../sync/remap.ts';

export type PostLink = (slug: string, body: SetLinkRequest) => Promise<Answer<LinkSet>>;

/**
 * Sends the undo or the redo of the link step `top` of its stack; `true` once it is set. A request
 * that fails leaves both stacks as they were and tells the person through `failed` (ADR 0061).
 */
export async function backLink(
  store: Store,
  post: PostLink,
  kind: 'undo' | 'redo',
  top: Gesture,
  link: NonNullable<Gesture['link']>,
): Promise<boolean> {
  store.set({ busy: true });
  const to = kind === 'undo' ? link.before : link.to;
  const answer = await post(store.get().slug, { element: link.element, to });
  if (!answer.ok) {
    const failed = { kind, gesture: top, status: answer.status, code: answer.code };
    store.set({ busy: false, failed });
    return false;
  }
  const { undo, redo } = store.get();
  const without = (stack: Gesture[]): Gesture[] => stack.filter((step) => !sameStep(step, top));
  store.set({
    busy: false,
    failed: null,
    undo: kind === 'undo' ? without(undo) : [...undo, top],
    redo: kind === 'undo' ? [...redo, top] : without(redo),
  });
  return true;
}
