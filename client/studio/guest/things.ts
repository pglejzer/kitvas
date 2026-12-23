// The board's things on a guest's page: each a figure where the host put it, with no control on it.
// The editor's board (`../board/board.ts`) draws the same figures and lets them be moved.

import type { SharedThing } from '../../../src/shared/values/share.ts';
import type { FrameMessage } from '../../channel/protocol.ts';
import { drawnX, type Span } from '../board/place.ts';
import {
  createThingFigure,
  newChannel,
  type ThingFigure,
  type ThingTexts,
} from '../board/thing-view.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import { thingAddress } from '../canvas/card-rules.ts';
import { widthCards } from '../canvas/together.ts';
import type { Box } from '../canvas/zoom.ts';
import type { Frame } from '../frames.ts';

type Entry = { thing: SharedThing; figure: ThingFigure; drew: boolean; box: Box };
type BoxMessage = Extract<FrameMessage, { type: 'box' }>;

/** Everything of a thing but its place: with another of these its frame needs another address. */
const madeOf = ({ box, card, fit, held }: SharedThing): string =>
  JSON.stringify([box, card, fit, held]);

const CORNER: Box = { x: 0, y: 0, width: 0, height: 0 };

export function mountThings(
  host: HTMLElement,
  lead: Frame,
  list: CardList,
  canvas: Pick<Canvas, 'worldBox' | 'areaFrom' | 'measure'>,
) {
  const texts: ThingTexts = {
    thing: host.dataset.boardThing ?? '',
    cannot: host.dataset.boardCannot ?? '',
  };
  const entries = new Map<string, Entry>();
  const entryOf = (frame: Frame): Entry | undefined =>
    [...entries.values()].find((entry) => entry.figure.view.frame === frame);

  /** Puts every thing beside the cards as they lie now: a layout read. */
  function place(): void {
    const at = canvas.worldBox(lead, CORNER);
    const span: Span = { left: 0, right: 0 };
    for (const frame of widthCards(list)) {
      const x = canvas.worldBox(frame, CORNER).x - at.x;
      span.left = Math.min(span.left, x);
      span.right = Math.max(span.right, x + frame.element.offsetWidth);
    }
    for (const { thing, figure, box } of entries.values()) {
      box.x = Math.round(at.x + drawnX(thing.x, thing.card, span));
      box.y = Math.round(at.y + thing.y);
      figure.at(box.x, box.y);
    }
    canvas.measure();
  }

  canvas.areaFrom(() => {
    // A guest puts nothing there: a board without things needs no room past the cards.
    if (entries.size === 0) return null;
    return [...entries.values()].map(({ figure, box }) => {
      const { left, top, width, height } = figure.cut();
      return { x: box.x + left, y: box.y + top, width, height };
    });
  });

  return {
    /** Shows these things; a new one's frame gets its address from `from`, a card's. */
    show(things: readonly SharedThing[], from: string): void {
      const wanted = new Map(things.map((thing) => [thing.name, thing]));
      for (const [name, { thing, figure }] of entries) {
        const next = wanted.get(name);
        if (next && madeOf(next) === madeOf(thing)) continue;
        entries.delete(name);
        figure.view.figure.remove();
        list.remove(figure.view.frame);
      }
      for (const thing of things) {
        const known = entries.get(thing.name);
        if (known) {
          known.thing = thing;
          continue;
        }
        const channel = newChannel();
        const src = thingAddress(from, channel, thing);
        const figure = createThingFigure({ thing, channel, src, texts });
        entries.set(thing.name, { thing, figure, drew: false, box: { ...CORNER } });
        host.append(figure.view.figure);
        list.add(figure.view.frame, thing.name);
      }
      place();
    },
    ready(frame: Frame): void {
      const entry = entryOf(frame);
      entry?.figure.loaded(() => entry.drew);
    },
    /** A box a thing's frame told; one of no width says the page cannot draw the thing. */
    box(frame: Frame, { width, height, reach, thing, ground }: BoxMessage): void {
      const entry = entryOf(frame);
      if (!entry) return;
      entry.figure.shows(thing);
      if (width === 0) {
        // A thing that never drew may still be on its way in a build: the time decides.
        if (entry.drew) entry.figure.cannot(true);
        return;
      }
      entry.drew = true;
      entry.figure.cannot(false);
      entry.figure.told(width, height, reach, ground);
      canvas.measure();
    },
  };
}
