// The one draft the door was opened for, as the door is handed it (made in `studio/share/`). It is all
// the door can read: nothing here takes a draft's name, a path or a kit, so there is nothing to ask
// for another draft with.

import type {
  CommentAct,
  CommentView,
  SharedThing,
  Show,
  Shown,
} from '../../shared/values/share.ts';

/** A file as the door sends it. `packed`: the bytes are gzip, sent with `content-encoding: gzip`. */
export type DoorFile = { body: Buffer | string; type: string; packed?: true };

export type SharedDraft = {
  title: string;
  /**
   * The label of the state asked for; `null` when the draft is gone, the version is not built, or it
   * has no such state, option or width.
   */
  stateLabel(ask: Show): string | null;
  /** A file of a version's build by its name in the list of its files (`js/index.js`). */
  file(version: number, name: string, query: URLSearchParams): Promise<DoorFile | null>;
  things(version: number): SharedThing[];
  /** The elements that lead to another screen, never where they lead. */
  links(version: number): string[];
  guestPage(input: {
    nonce: string;
    host: string;
    key: string;
    shown: Shown;
    name: string;
  }): string;
  joinPage(input: { nonce: string; name: string }): string;
  /** `guest.js` or `fonts/<file>`, as the studio serves them below `/assets/`. */
  asset(name: string): Promise<DoorFile | null>;
  comments: SharedComments;
};

/** The comments of the shared draft, as `studio/share/comments/` keeps them. */
export type SharedComments = {
  /**
   * Reads them once. The answer says them as `who` sees them, their elements named as `version`
   * names them; with `id` that one alone, nothing when it is gone.
   */
  view(version: number): (who: string, id?: string) => CommentView[];
  /** Whether the act was done: not another's comment, nor one that is gone. */
  act(
    who: { id: string; name: string; tone: number; host: boolean },
    act: CommentAct,
    version: number,
  ): boolean;
  /** Puts `name` on every comment and reply that `who` wrote. */
  call(who: string, name: string): void;
  /**
   * Told the id of the comment an act changed, for a reply that of its comment; none when more than
   * one may have changed. The way back stops the listening.
   */
  onChange(listener: (id?: string) => void): () => void;
};
