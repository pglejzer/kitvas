// The people of a shared draft (plan 69): what a page tells a frame about the others (their
// pointers and outlines, a place to bring into view) and what the frame says back (where the
// pointer is, what a click picked). A guest's words are data: a name is written as text, and a
// colour travels as a place in `PEOPLE_TONES`, never as a colour. Both sides read a message whole
// with the reader of its direction, which answers `undefined` for anything odd.

import { isRecord } from '../../src/shared/values/guards.ts';
import { MAX_LIST_PLACE } from '../../src/shared/values/paths.ts';
import {
  type ElementRef,
  MAX_COMMENTS,
  MAX_GUEST_NAME,
  MAX_GUESTS,
  PEOPLE_TONES,
} from '../../src/shared/values/share.ts';
import { type FrameBox, frameBox } from './canvas-protocol.ts';
import { isId, isText, itemUpTo, ours } from './guards.ts';
import { cleanScroll, type Scroll } from './protocol.ts';

/** Somebody as a frame draws them: a pointer in the page's own pixels (`tap`: a finger), and an outline. */
export type FramePerson = {
  /** The person's place in `PEOPLE_TONES`; each person has their own. */
  tone: number;
  name: string;
  at: Scroll | null;
  tap: boolean;
  element: ElementRef | null;
};

/** How many open comments an element has. */
export type CommentMark = { id: string; count: number };

export type PeopleStudioBody =
  /** The comment counts to draw; `[]` takes them away. */
  | { type: 'comments'; marks: CommentMark[] }
  /** Tell where the pointer is; a click selects. */
  | { type: 'watch'; pointer: boolean; pick: boolean }
  /** Everybody to draw; `[]` takes the overlay away. */
  | { type: 'people'; people: FramePerson[] }
  /** Bring this place, or this element, into view. */
  | { type: 'reveal'; at: Scroll }
  | { type: 'reveal'; element: ElementRef };

export type PeopleFrameBody =
  /** Whole pixels of the page, its scroll counted in. */
  | { type: 'point'; at: Scroll | null; tap: boolean }
  /** What a click picked; `null`: nothing. */
  | { type: 'taken'; element: ElementRef | null }
  /** Where it lies in the view now; `null`: not there. */
  | { type: 'revealed'; box: FrameBox | null };

type Head = { kitvas: 1; channel: string };
export type PeopleStudioMessage = Head & PeopleStudioBody;
export type PeopleFrameMessage = Head & PeopleFrameBody;

const isTone = itemUpTo(PEOPLE_TONES.length - 1);
const isItem = itemUpTo(MAX_LIST_PLACE);
const isMarkCount = itemUpTo(MAX_COMMENTS);

/** An element as a message carries it: `null` for none, `undefined` for one that is odd. */
function elementIn(value: unknown): ElementRef | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const { id, item } = value;
  if (!isId(id)) return undefined;
  if (item === undefined) return { id };
  return isItem(item) ? { id, item } : undefined;
}

/** A place as a message carries it: `null` for none, `undefined` for one that is odd. */
function placeIn(value: unknown): Scroll | null | undefined {
  if (value === null) return null;
  return isRecord(value) ? cleanScroll(value.x, value.y) : undefined;
}

function personIn(value: unknown): FramePerson | undefined {
  if (!isRecord(value)) return undefined;
  const { tone, name, tap } = value;
  const at = placeIn(value.at);
  const element = elementIn(value.element);
  if (!isTone(tone) || !isText(name, MAX_GUEST_NAME) || typeof tap !== 'boolean') return undefined;
  if (at === undefined || element === undefined) return undefined;
  return { tone, name, at, tap, element };
}

/** The guests and the host, each tone once. */
function peopleIn(value: unknown): FramePerson[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_GUESTS + 1) return undefined;
  const read: FramePerson[] = [];
  const tones = new Set<number>();
  for (const one of value) {
    const person = personIn(one);
    if (!person || tones.has(person.tone)) return undefined;
    tones.add(person.tone);
    read.push(person);
  }
  return read;
}

/** Each element once, with a count from 1. */
function marksIn(value: unknown): CommentMark[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_COMMENTS) return undefined;
  const read = new Map<string, number>();
  for (const one of value) {
    if (!isRecord(one)) return undefined;
    const { id, count } = one;
    if (!isId(id) || read.has(id) || !isMarkCount(count) || count === 0) return undefined;
    read.set(id, count);
  }
  return Array.from(read, ([id, count]) => ({ id, count }));
}

/** A place or an element, never both and never none. */
function revealIn(message: Record<string, unknown>): PeopleStudioBody | undefined {
  const { at, element } = message;
  if (at !== undefined) {
    const place = element === undefined ? placeIn(at) : undefined;
    return place ? { type: 'reveal', at: place } : undefined;
  }
  const ref = elementIn(element);
  return ref ? { type: 'reveal', element: ref } : undefined;
}

function studioBody(message: Record<string, unknown>): PeopleStudioBody | undefined {
  if (message.type === 'watch') {
    const { pointer, pick } = message;
    if (typeof pointer !== 'boolean' || typeof pick !== 'boolean') return undefined;
    return { type: 'watch', pointer, pick };
  }
  if (message.type === 'people') {
    const people = peopleIn(message.people);
    return people ? { type: 'people', people } : undefined;
  }
  if (message.type === 'comments') {
    const marks = marksIn(message.marks);
    return marks ? { type: 'comments', marks } : undefined;
  }
  return message.type === 'reveal' ? revealIn(message) : undefined;
}

function frameSays(message: Record<string, unknown>): PeopleFrameBody | undefined {
  if (message.type === 'point') {
    const at = placeIn(message.at);
    const { tap } = message;
    return at === undefined || typeof tap !== 'boolean' ? undefined : { type: 'point', at, tap };
  }
  if (message.type === 'taken') {
    const element = elementIn(message.element);
    return element === undefined ? undefined : { type: 'taken', element };
  }
  if (message.type !== 'revealed') return undefined;
  const box = frameBox(message.box);
  return box === undefined ? undefined : { type: 'revealed', box };
}

/** A people message from the page on `channel`; `undefined` for any other message or a bad one. */
export function readPeopleStudio(data: unknown, channel: string): PeopleStudioMessage | undefined {
  const message = ours(data, channel);
  const body = message && studioBody(message);
  return body && { kitvas: 1, channel, ...body };
}

/** A people message from a frame on `channel`; `undefined` for any other message or a bad one. */
export function readPeopleFrame(data: unknown, channel: string): PeopleFrameMessage | undefined {
  const message = ours(data, channel);
  const body = message && frameSays(message);
  return body && { kitvas: 1, channel, ...body };
}
