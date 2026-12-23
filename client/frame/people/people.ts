// The frame's part of a shared draft's people (plan 69), for the runtime: it hears what the page
// asks (`people-protocol.ts`), tells what the person does (`tell.ts`), draws the others
// (`overlay.ts`) and the comment numbers (`numbers.ts`), both off the page while a drag runs, and
// brings a place into view (`reveal.ts`).

import type {
  CommentMark,
  FramePerson,
  PeopleFrameBody,
  PeopleFrameMessage,
  PeopleStudioBody,
} from '../../channel/people-protocol.ts';
import { hushed } from '../page/hush.ts';
import { createNumbers } from './numbers.ts';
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
  const tell = (body: PeopleFrameBody): void => post({ ...head, ...body });
  const telling = createTelling(tell);
  const shown = hushed<FramePerson[]>((people) => overlay.draw(people), []);
  const numbers = createNumbers(tell);
  const counted = hushed<CommentMark[]>((marks) => numbers.draw(marks), []);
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
      numbers.follow(until);
    },
    update() {
      overlay.update();
      numbers.update();
    },
    scale(value) {
      overlay.scale(value);
      numbers.scale(value);
    },
  };
}
