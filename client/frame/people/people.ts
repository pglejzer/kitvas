// The frame's part of a shared draft's people (plan 69), for the runtime: it hears what the page
// asks (`people-protocol.ts`), tells what the person does (`tell.ts`), draws the others
// (`overlay.ts`) and the comment counts (`bubbles.ts`), both off the page while a drag runs, and
// brings a place into view (`reveal.ts`).

import type {
  CommentMark,
  FramePerson,
  PeopleFrameMessage,
  PeopleStudioBody,
} from '../../channel/people-protocol.ts';
import { hushed } from '../page/hush.ts';
import { createBubbles } from './bubbles.ts';
import { createOverlay } from './overlay.ts';
import { reveal } from './reveal.ts';
import { createTelling } from './tell.ts';

export type People = {
  handle(message: PeopleStudioBody): void;
  /** `true` takes the overlays off the page until `false`. */
  hush(on: boolean): void;
  follow(until: Promise<unknown>): void;
  /** A new render or a new sheet: the elements are found again. */
  update(): void;
  scale(value: number): void;
};

export function createPeople({
  channel,
  post,
}: {
  channel: string;
  post: (message: PeopleFrameMessage) => void;
}): People {
  const head = { kitvas: 1 as const, channel };
  const overlay = createOverlay();
  const telling = createTelling((body) => post({ ...head, ...body }));
  const shown = hushed<FramePerson[]>((people) => overlay.draw(people), []);
  const bubbles = createBubbles();
  const counted = hushed<CommentMark[]>((marks) => bubbles.draw(marks), []);
  return {
    handle(message) {
      if (message.type === 'watch') telling.watch(message.pointer, message.pick);
      else if (message.type === 'people') shown.set(message.people);
      else if (message.type === 'comments') counted.set(message.marks);
      else post({ ...head, type: 'revealed', box: reveal(message) });
    },
    hush(on) {
      shown.hush(on);
      counted.hush(on);
    },
    follow(until) {
      overlay.follow(until);
      bubbles.follow(until);
    },
    update() {
      overlay.update();
      bubbles.update();
    },
    scale(value) {
      overlay.scale(value);
      bubbles.scale(value);
    },
  };
}
