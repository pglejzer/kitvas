// Who is where in a shared draft, from what the room says (plan 69): what each frame draws, what is
// drawn over the empty board, and where one person is. No DOM.

import type {
  ElementRef,
  ElementSpot,
  Person,
  Place,
  RoomMessage,
} from '../../../src/shared/values/share.ts';
import type { FramePerson } from '../../channel/people-protocol.ts';

/** How long the place of a tap shows. */
export const TAP_MS = 1_500;

/** The page a frame draws, as a place names it: a card by its width, a thing by its name. */
export type Spot = { on: 'card'; width: number } | { on: 'thing'; name: string };

export type BoardPointer = {
  tone: number;
  name: string;
  tap: boolean;
  at: { x: number; y: number };
};

export type Located = { element: ElementRef | null; at: Place | null };

type Pointer = { at: Place; tap: boolean };

/**
 * Where the frame of `spot` draws `at`: in that page's own pixels when it is a place in it. `widths`
 * is for the page's first card, which draws a place of a width no card has by its element.
 */
function within(
  at: Place,
  spot: Spot,
  widths: readonly number[] | undefined,
): { x: number; y: number } | ElementSpot | null {
  if (at.on === 'thing') {
    return spot.on === 'thing' && at.name === spot.name ? { x: at.x, y: at.y } : null;
  }
  if (at.on !== 'card' || spot.on !== 'card') return null;
  if (at.width === spot.width) return { x: at.x, y: at.y };
  return widths && !widths.includes(at.width) ? (at.over ?? null) : null;
}

export function createPeople(io: {
  /** The name of your own outline, on the guest's page; the host's page draws nothing of oneself. */
  you: string | undefined;
  after(ms: number, run: () => void): unknown;
  changed(): void;
}) {
  let people: Person[] = [];
  let me: string | undefined;
  let own: ElementRef | null = null;
  const pointers = new Map<string, Pointer>();
  const selections = new Map<string, ElementRef>();

  const nameOf = (person: Person): string =>
    person.id === me && io.you !== undefined ? io.you : person.name;

  function point(who: string, at: Place | null, tap: boolean): void {
    if (at === null) {
      pointers.delete(who);
      return;
    }
    const pointer = { at, tap };
    pointers.set(who, pointer);
    if (!tap) return;
    io.after(TAP_MS, () => {
      // A pointer that came meanwhile stays.
      if (pointers.get(who) !== pointer) return;
      pointers.delete(who);
      io.changed();
    });
  }

  return {
    hear(message: RoomMessage): void {
      if (message.type === 'hello') {
        me = message.you;
        return;
      }
      if (message.type === 'people') people = message.people;
      else if (message.type === 'pointer' && message.who !== me) {
        point(message.who, message.at, message.tap === true);
      } else if (message.type === 'select' && message.who !== me) {
        if (message.element) selections.set(message.who, message.element);
        else selections.delete(message.who);
      } else return;
      io.changed();
    },
    /** What this page selected: the room does not tell it back. */
    select(element: ElementRef | null): void {
      own = element;
      io.changed();
    },
    /** The line is gone: the room tells everybody's places again when it is back. */
    lost(): void {
      pointers.clear();
      selections.clear();
      own = null;
      io.changed();
    },
    /** `widths`: for the page's first card, the widths of all its cards. */
    frame(spot: Spot, widths?: readonly number[]): FramePerson[] {
      return people.flatMap((person) => {
        const pointer = pointers.get(person.id);
        const at = pointer ? within(pointer.at, spot, widths) : null;
        const mine = person.id === me && io.you !== undefined;
        const element = mine ? own : (selections.get(person.id) ?? null);
        if (!at && !element) return [];
        const tap = at !== null && pointer?.tap === true;
        return [{ tone: person.tone, name: nameOf(person), at, tap, element }];
      });
    },
    board(): BoardPointer[] {
      return people.flatMap((person) => {
        const pointer = pointers.get(person.id);
        if (pointer?.at.on !== 'board') return [];
        const { x, y } = pointer.at;
        return [{ tone: person.tone, name: nameOf(person), tap: pointer.tap, at: { x, y } }];
      });
    },
    of(id: string): Located {
      return { element: selections.get(id) ?? null, at: pointers.get(id)?.at ?? null };
    },
  };
}

export type People = ReturnType<typeof createPeople>;
