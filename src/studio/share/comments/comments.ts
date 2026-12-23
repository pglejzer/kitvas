// What people do to a draft's comments, and the list as one of them sees it. A text was cleaned where
// it came in; here it is only kept and given back, never a path, a key or a line of a log.

import { randomUUID } from 'node:crypto';
import { builtIds, carriedId, type DraftStore, renameSteps } from '../../../drafts/index.ts';
import {
  type CommentAct,
  type CommentView,
  MAX_COMMENTS,
  type ReplyView,
} from '../../../shared/values/share.ts';
import type { SharedComments } from '../../door/shared-draft.ts';
import { type Comment, dropComments, type Reply, readComments, writeComments } from './file.ts';

export type CommentsDeps = {
  /** The folder of the files, in kitvas's data folder. */
  dir: string;
  drafts: DraftStore;
  now(): Date;
  /** Told after each act that did something. */
  changed(slug: string): void;
};

export type Comments = {
  /** The comments of the draft `slug` made at `createdAt`. */
  of(slug: string, createdAt: string): SharedComments;
  /** For a purge of the deleted draft `slug`, before it. */
  drop(slug: string): void;
};

type Who = Parameters<SharedComments['act']>[0];

/** `changed`: the comment's id. `same`: there was nothing to change. */
type Did = { changed: string } | 'same' | 'refused';

const replyView = ({ id, who, by, tone, at, text, edited }: Reply, asks: string): ReplyView => ({
  id,
  by,
  tone,
  mine: who === asks,
  at,
  text,
  edited,
});

/** The comment `id`, or with `reply` that reply in it, and the list it is in. */
function find(
  comments: Comment[],
  { id, reply }: { id: string; reply?: string },
): { one: Reply; among: Reply[] } | undefined {
  const among: Reply[] | undefined =
    reply === undefined ? comments : comments.find((comment) => comment.id === id)?.replies;
  const one = among?.find((each) => each.id === (reply ?? id));
  return among && one ? { one, among } : undefined;
}

const full = (comments: readonly Comment[]): boolean =>
  comments.reduce((count, comment) => count + 1 + comment.replies.length, 0) >= MAX_COMMENTS;

/** Changes `comments` in place. */
function apply(comments: Comment[], by: Who, act: CommentAct, version: number, at: string): Did {
  const written = (text: string): Reply => ({
    id: randomUUID(),
    who: by.id,
    by: by.name,
    tone: by.tone,
    at,
    text,
    edited: false,
  });
  const may = (one: Reply): boolean => by.host || one.who === by.id;
  if (act.act === 'add') {
    if (full(comments)) return 'refused';
    const added = written(act.text);
    comments.push({
      ...added,
      version,
      element: act.element?.id ?? null,
      ...(act.element?.item === undefined ? {} : { item: act.element.item }),
      done: false,
      thumbs: [],
      replies: [],
    });
    return { changed: added.id };
  }
  if (act.act === 'edit' || act.act === 'remove') {
    const found = find(comments, act);
    if (!found) return 'refused';
    const { one, among } = found;
    if (act.act === 'remove') {
      if (!may(one)) return 'refused';
      among.splice(among.indexOf(one), 1);
    } else {
      // A text is its author's alone: the host removes any, and rewrites none but their own.
      if (one.who !== by.id) return 'refused';
      if (one.text === act.text) return 'same';
      Object.assign(one, { text: act.text, edited: true });
    }
    return { changed: act.id };
  }
  const comment = comments.find((one) => one.id === act.id);
  if (!comment) return 'refused';
  const changed = { changed: comment.id };
  switch (act.act) {
    case 'reply':
      if (full(comments)) return 'refused';
      comment.replies.push(written(act.text));
      return changed;
    case 'thumb':
      if (comment.thumbs.includes(by.id) === act.on) return 'same';
      comment.thumbs = act.on
        ? [...comment.thumbs, by.id]
        : comment.thumbs.filter((id) => id !== by.id);
      return changed;
    case 'done':
      if (!by.host) return 'refused';
      if (comment.done === act.done) return 'same';
      comment.done = act.done;
      return changed;
  }
}

export function createComments({ dir, drafts, now, changed }: CommentsDeps): Comments {
  const listeners = new Map<string, Set<(id?: string) => void>>();
  const keep = (slug: string, createdAt: string, comments: Comment[], id?: string): void => {
    writeComments(dir, slug, createdAt, comments);
    changed(slug);
    for (const listener of listeners.get(slug) ?? []) listener(id);
  };
  return {
    of: (slug, createdAt) => ({
      view(version) {
        const stepsOf = renameSteps(drafts, slug);
        const built = builtIds(drafts, slug, version);
        const kept = readComments(dir, slug, createdAt).reverse();
        const seenBy = (comment: Comment, who: string): CommentView => {
          const id =
            comment.element === null ? null : carriedId(comment.element, comment, version, stepsOf);
          const gone = id !== null && built !== null && !built.has(id);
          return {
            ...replyView(comment, who),
            element:
              id === null || gone
                ? null
                : { id, ...(comment.item === undefined ? {} : { item: comment.item }) },
            gone,
            done: comment.done,
            thumbs: { count: comment.thumbs.length, mine: comment.thumbs.includes(who) },
            replies: comment.replies.map((reply) => replyView(reply, who)),
          };
        };
        return (who, id) =>
          (id === undefined ? kept : kept.filter((one) => one.id === id)).map((one) =>
            seenBy(one, who),
          );
      },
      act(by, act, version) {
        const comments = readComments(dir, slug, createdAt);
        const did = apply(comments, by, act, version, now().toISOString());
        if (typeof did === 'object') keep(slug, createdAt, comments, did.changed);
        return did !== 'refused';
      },
      call(who, name) {
        const comments = readComments(dir, slug, createdAt);
        const theirs = comments
          .flatMap((comment) => [comment, ...comment.replies])
          .filter((one) => one.who === who && one.by !== name);
        if (theirs.length === 0) return;
        for (const one of theirs) one.by = name;
        keep(slug, createdAt, comments);
      },
      onChange(listener) {
        const heard = listeners.get(slug) ?? new Set();
        listeners.set(slug, heard.add(listener));
        return () => {
          heard.delete(listener);
        };
      },
    }),
    drop: (slug) => dropComments(dir, drafts, slug),
  };
}
