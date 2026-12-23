// The people of a shared draft (plan 69): what a page tells a frame about the others (their
// pointers and outlines, a place to bring into view) and what the frame says back (where the
// pointer is, what a click picked). A guest's words are data: a name is written as text, and a
// colour travels as a place in `PEOPLE_TONES`, never as a colour. Both sides read a message whole
// with the reader of its direction, which answers `undefined` for anything odd.

import { isRecord } from '../../src/shared/values/guards.ts';
import { MAX_LIST_PLACE } from '../../src/shared/values/paths.ts';
import {
  type ElementRef,
  type ElementSpot,
  MAX_COMMENTS,
  MAX_GUEST_NAME,
  MAX_GUESTS,
  PEOPLE_TONES,
} from '../../src/shared/values/share.ts';
import { type FrameBox, frameBox } from './canvas-protocol.ts';
import { isId, isText, itemUpTo, ours } from './guards.ts';
import { cleanScroll, type Scroll } from './protocol.ts';

/**
 * Somebody as a frame draws them: a pointer in the page's own pixels or at a place in an element
 * (`tap`: a finger), and an outline.
 */
export type FramePerson = {
  /** The person's place in `PEOPLE_TONES`; each person has their own. */
  tone: number;
  name: string;
  at: Scroll | ElementSpot | null;
  tap: boolean;
  element: ElementRef | null;
};

/** The open comments on one element: each one's number and its author's colour, rising. */
export type CommentMark = { element: ElementRef; numbers: { n: number; tone: number }[] };

export type PeopleStudioBody =
  /** The comment numbers to draw; `[]` takes them away. */
  | { type: 'comments'; marks: CommentMark[] }
  /** Tell where the pointer is; a click selects. */
  | { type: 'watch'; pointer: boolean; pick: boolean }
  /** Everybody to draw; `[]` takes the overlay away. */
  | { type: 'people'; people: FramePerson[] }
  /** Bring this place, or this element, into view. */
  | { type: 'reveal'; at: Scroll }
  | { type: 'reveal'; element: ElementRef };

export type PeopleFrameBody =
  /** `at`: whole pixels of the page, its scroll counted in. `over`: the element under it. */
  | { type: 'point'; at: Scroll | null; over: ElementSpot | null; tap: boolean }
  /** What a click picked; `null`: nothing. */
  | { type: 'taken'; element: ElementRef | null }
  /** Where it lies in the view now; `null`: not there. */
  | { type: 'revealed'; box: FrameBox | null }
  /** The pointer is on the numbers of an element, or pressed them; `box`: where they lie in the frame's view. */
  | { type: 'marked'; element: ElementRef; box: FrameBox; press: boolean }
  /** The pointer left them. */
  | { type: 'unmarked' }
  /** A right click on an element or on its numbers, at this place of the frame's view. */
  | { type: 'asked'; element: ElementRef; at: Scroll };

type Head = { kitvas: 1; channel: string };
export type PeopleStudioMessage = Head & PeopleStudioBody;
export type PeopleFrameMessage = Head & PeopleFrameBody;

const isTone = itemUpTo(PEOPLE_TONES.length - 1);
const isItem = itemUpTo(MAX_LIST_PLACE);
const isNumber = itemUpTo(MAX_COMMENTS);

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

const isShare = (value: unknown): value is number =>
  typeof value === 'number' && value >= 0 && value <= 1;

/** A place in an element: `null` for none, `undefined` for one that is odd. */
function spotIn(value: unknown): ElementSpot | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const element = elementIn(value);
  const { x, y } = value;
  return element && isShare(x) && isShare(y) ? { ...element, x, y } : undefined;
}

function personIn(value: unknown): FramePerson | undefined {
  if (!isRecord(value)) return undefined;
  const { tone, name, tap } = value;
  // Only a place in an element names one.
  const inElement = isRecord(value.at) && value.at.id !== undefined;
  const at = inElement ? spotIn(value.at) : placeIn(value.at);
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

/** At least one number, each from 1 and above the one before it. */
function numbersIn(value: unknown): CommentMark['numbers'] | undefined {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_COMMENTS) return undefined;
  const read: CommentMark['numbers'] = [];
  let before = 0;
  for (const one of value) {
    if (!isRecord(one)) return undefined;
    const { n, tone } = one;
    if (!isNumber(n) || n <= before || !isTone(tone)) return undefined;
    before = n;
    read.push({ n, tone });
  }
  return read;
}

/** Each element once, and each copy of a list's item is its own. */
function marksIn(value: unknown): CommentMark[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_COMMENTS) return undefined;
  const read = new Map<string, CommentMark>();
  for (const one of value) {
    if (!isRecord(one)) return undefined;
    const element = elementIn(one.element);
    const numbers = numbersIn(one.numbers);
    if (!element || !numbers) return undefined;
    const copy = `${element.id} ${element.item ?? 0}`;
    if (read.has(copy)) return undefined;
    read.set(copy, { element, numbers });
  }
  return [...read.values()];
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
    const over = spotIn(message.over);
    const { tap } = message;
    if (at === undefined || over === undefined || typeof tap !== 'boolean') return undefined;
    return { type: 'point', at, over, tap };
  }
  if (message.type === 'taken') {
    const element = elementIn(message.element);
    return element === undefined ? undefined : { type: 'taken', element };
  }
  if (message.type === 'unmarked') return { type: 'unmarked' };
  if (message.type === 'marked') {
    const element = elementIn(message.element);
    const box = frameBox(message.box);
    const { press } = message;
    if (!element || !box || typeof press !== 'boolean') return undefined;
    return { type: 'marked', element, box, press };
  }
  if (message.type === 'asked') {
    const element = elementIn(message.element);
    const at = placeIn(message.at);
    return element && at ? { type: 'asked', element, at } : undefined;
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
