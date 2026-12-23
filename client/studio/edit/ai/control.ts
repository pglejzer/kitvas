// What the Chat tab lets the tools on the canvas do (redesign spec, goals 10 and 11; plan 19):
// the ask bar sends through it, the variant pill shows and applies through it. The tab fills it
// when it mounts (`setAiControl`); a tool that finds none (the tab is not on the page) is off.

import type { EditOp } from '../../../../src/edit/index.ts';
import type { Talk } from './talk/talk.ts';

/** One variant of an answered request, as the pill names it. */
export type VariantRef = {
  /** `variantKey(request, index)` of `requests.ts`. */
  key: string;
  request: string;
  index: number;
  label: string;
  /** It can be shown and applied now: built, not out of date, not blocked. */
  ready: boolean;
  /** The card's words for why it cannot be applied now; `null` or absent while it can. */
  reason?: string | null;
};

export type AiControl = {
  /**
   * Sends a `say` request about the selection, or about the elements of the message it goes on from
   * (`following`). `images`: files of the draft's `src/img`. False when nothing was sent.
   */
  send(words: string, images?: readonly string[]): Promise<boolean>;
  /** Sends an `improve` request about the selection. False when nothing was sent. */
  improve(): Promise<boolean>;
  /** The open talks of the draft, newest first. */
  talks(): readonly Talk[];
  /** The message the next words go on from: the `choice` talk that holds selection[0]; null: a new one. */
  following(): string | null;
  /** "What to fix": selects the talk's elements and puts the cursor in the ask bar. */
  fix(id: string): void;
  /** Ends the work, or takes a waiting message back. Each says in a toast why it did not work. */
  stop(id: string): Promise<boolean>;
  keep(id: string): Promise<boolean>;
  undo(id: string): Promise<boolean>;
  /** The variants of the newest open answered request that names `selection[0]`; `[]` with none. */
  variantsFor(selection: readonly string[]): VariantRef[];
  /** Holds a variant on the canvas until `show(null)`, an apply, or a change of the selection. */
  show(key: string | null): void;
  /**
   * Applies a variant as one gesture; `also` goes in the same request after its edits (Use on the
   * board takes the request's things away with it). False when it was not applied.
   */
  apply(key: string, also?: readonly EditOp[]): Promise<boolean>;
  /** A variant by its key as the tab has it now; `null` when the tab holds no card of it. */
  refOf(key: string): VariantRef | null;
  /**
   * Lays out every variant of an answered request as things on the board, one undo step (plan 31,
   * CC3). False when nothing was laid out.
   */
  layOut(request: string): Promise<boolean>;
  /** Hears every change of what the control answers and of what the canvas shows. */
  onChange(listener: () => void): () => void;
};

let control: AiControl | null = null;

export function setAiControl(next: AiControl | null): void {
  control = next;
}

/** The Chat tab's control; `null` until the tab has mounted. */
export function aiControl(): AiControl | null {
  return control;
}
