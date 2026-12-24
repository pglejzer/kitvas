// The comments as plain data: what the panel counts, changes and waits for. No DOM.

import {
  type CommentView,
  type ElementRef,
  MAX_COMMENTS,
  type ReplyView,
} from '../../../src/shared/values/share.ts';

/** A comment with its number: its place in the whole list, counted from the oldest. */
export type Numbered = { n: number; comment: CommentView };

/** The list with each comment's number, in the same order; the list is newest first. */
export function numbered(comments: readonly CommentView[]): Numbered[] {
  return comments.map((comment, index) => ({ n: comments.length - index, comment }));
}

/** Whether both are the same copy of the same element; the only copy and the first are one. */
export function sameElement(a: ElementRef | null, b: ElementRef | null): boolean {
  return a !== null && b !== null && a.id === b.id && (a.item ?? 0) === (b.item ?? 0);
}

/** The comments that are not done: the number in the head, on the rail and on the guest's button. */
export function openCount(comments: readonly CommentView[]): number {
  return comments.filter((comment) => !comment.done).length;
}

/** The list with one comment changed, removed (`null`) or, when it is not known yet, put first. */
export function withComment(
  comments: readonly CommentView[],
  id: string,
  comment: CommentView | null,
): CommentView[] {
  if (comment === null) return comments.filter((one) => one.id !== id);
  if (!comments.some((one) => one.id === id)) return [comment, ...comments];
  return comments.map((one) => (one.id === id ? comment : one));
}

/** Whether the draft holds as many comments and replies as it may. */
export function isFull(comments: readonly CommentView[]): boolean {
  return comments.reduce((count, one) => count + 1 + one.replies.length, 0) >= MAX_COMMENTS;
}

/** Whether a list shows that an act was done: the server answers it by nothing else. */
export type Arrived = (comments: readonly CommentView[]) => boolean;

/** The comments, or with `id` the replies of that comment. */
const entries = (comments: readonly CommentView[], id?: string): readonly ReplyView[] =>
  id === undefined ? comments : (comments.find((one) => one.id === id)?.replies ?? []);

/** A new comment, or a reply to `replyTo`: one of your own that `before` did not hold. */
export function written(before: readonly CommentView[], text: string, replyTo?: string): Arrived {
  const had = new Set(entries(before, replyTo).map((one) => one.id));
  return (comments) =>
    entries(comments, replyTo).some((one) => one.mine && !had.has(one.id) && one.text === text);
}

/** A changed text: the comment `id`, or with `reply` that reply in it, holds it. */
export function changed(id: string, text: string, reply?: string): Arrived {
  return (comments) =>
    entries(comments, reply === undefined ? undefined : id).some(
      (one) => one.id === (reply ?? id) && one.text === text,
    );
}
