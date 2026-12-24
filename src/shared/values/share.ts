// Sharing one draft by a link: what the door, the studio and both pages say to each other, and the
// limits they share. Pure shapes and numbers, no package: the pages' scripts bundle this file.

import type { Thing } from './board.ts';
import type { OptionChoice } from './options.ts';

/** How many people the host may let in at once. */
export const MAX_GUESTS = 10;

/** The longest name of a guest, and of the host for guests. */
export const MAX_GUEST_NAME = 20;

/** A code's letters: without the ones that look alike (0 and O, 1, I and L). */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

/** Wrong codes a link takes before it is dead for good. */
export const CODE_TRIES = 5;

/** A sharing ends this long after the last studio page closed; the notice says so. */
export const ALONE_MINUTES = 10;

/** How long somebody may be silent before the others see them as away. */
export const AWAY_MS = 30_000;

/** The shortest time between two places of one pointer. */
export const POINTER_EVERY_MS = 50;

/** A comment's or reply's longest text, and how many comments a draft keeps. */
export const MAX_COMMENT_TEXT = 500;
export const MAX_COMMENTS = 500;

/**
 * The colours of the people, by `tone`: 0 is the host. White text on each is 4.5 to 1 or more, and
 * each is 3 to 1 or more on the panels of both themes.
 */
export const PEOPLE_TONES = [
  '#2a69d4',
  '#d6246e',
  '#0b7f69',
  '#a35c00',
  '#7d52e0',
  '#2f7d32',
  '#c2480c',
  '#0c7596',
  '#b033c4',
  '#cf2f2f',
  '#6b7310',
] as const;

/** What the host has on screen, and so every guest: only the zoom, pan and scroll are a guest's own. */
export type Show = {
  version: number;
  state: string;
  choice: OptionChoice;
  width: number;
  cards: 1 | 2 | 3;
};

/**
 * What guests hear of it. `build` goes up with each build of the version; `script` names the newest
 * one's script, which a frame takes in place (ADR 0102).
 */
export type Shown = Show & { stateLabel: string; build: number; script?: string };

/** A thing of the board as a guest sees it: where it lies and how wide it is, nothing of its source. */
export type SharedThing = Pick<Thing, 'name' | 'box' | 'card' | 'x' | 'y' | 'fit' | 'held'>;

/** Somebody who joined. Who was only invited is the host's to see (`GuestView`). */
export type Person = { id: string; name: string; tone: number; state: 'here' | 'away' };

/**
 * Where a pointer is: in a card's page (its width names the card), in a thing's page, or on the
 * board. `over`: for a page that has no card of this width.
 */
export type Place =
  | { on: 'card'; width: number; x: number; y: number; over?: ElementSpot }
  | { on: 'thing'; name: string; x: number; y: number }
  | { on: 'board'; x: number; y: number };

/** An element by its id in the shown version, and which copy of a list's item (the first without). */
export type ElementRef = { id: string; item?: number };

/** A place inside an element: `x` and `y` are shares of its width and height, 0 to 1. */
export type ElementSpot = ElementRef & { x: number; y: number };

/**
 * Where a page stands: how far down it is, 0 to 1, and the section at the top of the view with how
 * far the view is into it, as a share of its height, -1 to 1.
 */
export type PageScroll = { ratio: number; anchor?: { id: string; share: number } };

/** What somebody does to the comments; `done` is the host's alone. */
export type CommentAct =
  | { act: 'add'; text: string; element: ElementRef | null }
  | { act: 'reply'; id: string; text: string }
  | { act: 'edit'; id: string; reply?: string; text: string }
  | { act: 'thumb'; id: string; on: boolean }
  | { act: 'remove'; id: string; reply?: string }
  | { act: 'done'; id: string; done: boolean };

export type ReplyView = {
  id: string;
  by: string;
  tone: number;
  mine: boolean;
  at: string;
  text: string;
  /** Its author changed the text since `at`. */
  edited: boolean;
};

/**
 * A comment as one person sees it. `element`: as the shown version names it; `null` for the whole
 * draft, and for an element that is `gone` from it.
 */
export type CommentView = ReplyView & {
  element: ElementRef | null;
  gone: boolean;
  done: boolean;
  thumbs: { count: number; mine: boolean };
  replies: ReplyView[];
};

type Moves =
  | { type: 'pointer'; at: Place | null; tap?: true }
  | { type: 'select'; element: ElementRef | null };

/** Everything a guest may say; `name` is what they want to be called. */
export type GuestMessage =
  | Moves
  | { type: 'comment'; act: CommentAct }
  | { type: 'name'; name: string };

/** Everything the host's page says; its comments go through the studio's own API. */
export type HostMessage = Moves | { type: 'show'; show: Show } | { type: 'scroll'; at: PageScroll };

/**
 * Everything both pages hear. A connection that opens hears `hello`, then `people`, `shown`,
 * `comments` and each person's `pointer` and `select`: the messages it hears later too, so a page
 * that was away catches up by no way of its own. `shown` also comes after a build and a move on the
 * board; its `links` are the elements that lead to another screen, never where to. `comments` is
 * the whole list, the newest first; `comment` is the one that was just written, changed or removed
 * (`null`). Both are for guests alone: the host's page asks the studio's API for them. `scroll` is
 * where the host's page stands, for guests alone too.
 */
export type RoomMessage =
  | { type: 'hello'; you: string }
  | { type: 'people'; people: Person[] }
  | { type: 'shown'; shown: Shown; things: SharedThing[]; links: string[] }
  | { type: 'pointer'; who: string; at: Place | null; tap?: true }
  | { type: 'select'; who: string; element: ElementRef | null }
  | { type: 'comments'; comments: CommentView[] }
  | { type: 'comment'; id: string; comment: CommentView | null }
  | { type: 'scroll'; at: PageScroll }
  | { type: 'ended'; why: 'over' | 'access' };

/** A guest as the host's panel lists them; `blocked`: their link took `CODE_TRIES` wrong codes. */
export type GuestView = {
  id: string;
  name: string;
  tone: number;
  state: 'waiting' | 'here' | 'away' | 'blocked';
};

/** The sharing as the host, the CLI and every studio page see it: never a link, a code or a key. */
export type SharingView =
  | { on: false }
  | {
      on: true;
      slug: string;
      title: string;
      since: string;
      /** Whether its address works for a guest: Cloudflare turns a new one on in seconds or in minutes. */
      ready: boolean;
      host: string;
      guests: GuestView[];
    };

/** Given once, to the page whose click made it. The magic link is `${link}#${code}`. */
export type GuestPass = { id: string; link: string; code: string };

/** The tunnel's program on this machine, and how to install it. */
export type ToolView = {
  found: { path: string; version: string } | null;
  system: 'windows' | 'mac' | 'debian' | 'linux';
  commands: { system: 'windows' | 'mac' | 'debian'; command: string }[];
  /** Cloudflare's own page of downloads. */
  downloads: string;
};
