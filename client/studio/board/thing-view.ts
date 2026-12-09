// One thing's figure on the board (plan 30): the label above it, which keeps its size on the
// screen as a width card's caption does and is what moves the thing, and the thing's frame, cut
// down to the box the frame told plus how far it draws past it. The figure's corner is the thing's
// box; a transform places it in the canvas's world, and its frame is never moved in the DOM. The
// frame is sandboxed as a width card's is, and is that card's window wide (the card the thing was
// made at), so the kit's media queries answer as they did there. Only the numbers a frame tells
// size the cut: nothing it sends goes into the page as markup. Each frame the board makes gets a
// fresh channel (`newChannel`).

import type { Thing } from '../../../src/shared/values/board.ts';
import type { Ground } from '../../channel/guards.ts';
import type { Reach, ThingShown } from '../../channel/protocol.ts';
import { channelOf } from '../canvas/card-rules.ts';
import { frameHeight } from '../canvas/width.ts';
import { text } from '../edit/texts.ts';
import type { Frame } from '../frames.ts';
import { type Cut, cutOf } from './place.ts';

export type ThingAct = 'put-back' | 'use' | 'discard' | 'compare';

/** One action of a thing as the bar and the menu show it: off with its reason, or on (`null`). */
export type ThingActState = { act: ThingAct; reason: string | null };

/** The words of a thing's actions, on the action bar and in the context menu. */
export const ACT_WORDS: Record<ThingAct, string> = {
  'put-back': 'board.putBack',
  use: 'board.variant.use',
  discard: 'board.variant.discard',
  compare: 'board.variant.compare',
};

/**
 * What a thing offers: Use, Discard and Compare for a variant of Claude's, Put back for a thing
 * with a home or an origin.
 */
export function actsOf(thing: Thing): ThingAct[] {
  if (thing.variant !== undefined) return ['use', 'discard', 'compare'];
  return thing.home === undefined && thing.origin === undefined ? [] : ['put-back'];
}

/** A thing on the board as the editor sees it: where it lies, its frame and its figure. */
export type ThingView = { thing: Thing; frame: Frame; figure: HTMLElement };

/** The words a figure shows: `thing` names it ("{name} on the board"), `cannot` says it failed. */
export type ThingTexts = { thing: string; cannot: string };

/**
 * How long a thing's frame has to draw it once its page loaded; then the label says it cannot be
 * drawn. Counted from each load (a build taken), never from the frame's making: a kit's page may
 * take longer than this to load.
 */
export const NO_BOX_MS = 4_000;

export type ThingFigure = {
  view: ThingView;
  label: HTMLElement;
  /** The part of the frame shown, from the box's top left. */
  cut(): Cut;
  /** Puts the box's top left at world pixels `left`, `top`. */
  at(left: number, top: number): void;
  /** The frame told its box: the cut follows it, on the ground the frame told (ADR 0149). */
  told(width: number, height: number, reach: Reach, ground: Ground | null): void;
  /** The thing cannot be drawn: the label says so, and what was shown stays. */
  cannot(on: boolean): void;
  /**
   * Its frame loaded its page (`ready`): unless `drew` says it drew in `NO_BOX_MS`, it cannot be
   * drawn. A page of a build without the thing (`shows`) waits for the build that has it.
   */
  loaded(drew: () => boolean): void;
  /** What its frame's page shows of the thing, as each `box` tells it. */
  shows(thing: ThingShown): void;
  /** The thing's marks changed: the label shows the variant's place. */
  marked(thing: Thing): void;
};

/** A variant thing's label from its request: the variant's name. */
export function showVariant(figure: HTMLElement, label: string | null): void {
  const lead = figure.querySelector('.board-variant');
  if (lead && label !== null) lead.textContent = text('board.variant.label', { label });
}

const NO_REACH: Reach = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Paints the ground a frame told behind what it shows, in the element's own corners (ADR 0149):
 * an element that paints no background of its own stands on the colour it stood on in its page.
 */
export function paintGround(element: HTMLElement, ground: Ground | null): void {
  element.style.backgroundColor = ground?.colour ?? '';
  element.style.borderRadius = ground?.radius ?? '';
}

/** A channel for a new frame: it only tells the frames of this page apart, nothing secret. */
export function newChannel(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return channelOf(bytes);
}

function span(className: string, text: string): HTMLSpanElement {
  const part = document.createElement('span');
  part.className = className;
  part.textContent = text;
  return part;
}

/** `src` is the thing's frame address (`thingAddress`); none leaves the frame empty. */
export function createThingFigure(input: {
  thing: Thing;
  channel: string;
  src: string | undefined;
  texts: ThingTexts;
}): ThingFigure {
  const { thing, channel, texts } = input;
  const figure = document.createElement('figure');
  figure.className = 'board-thing';
  figure.dataset.thing = thing.name;
  const label = document.createElement('figcaption');
  // Plain on the canvas, as a card's caption: the name (the thing's move handle) and a variant's
  // place. Its actions are on the action bar.
  label.className = 'board-label';
  // Focusable by script only: a drag of the label takes the keys, so Esc reaches the page.
  label.tabIndex = -1;
  const said = span('board-said', texts.cannot);
  said.hidden = true;
  const marks = span('board-marks', '');
  label.append(span('board-name', thing.name), said, marks);
  const box = document.createElement('div');
  box.className = 'board-cut';
  const element = document.createElement('iframe');
  // The sandbox is on before the frame is in the page, so it never loads without it.
  element.setAttribute('sandbox', 'allow-scripts');
  element.setAttribute('referrerpolicy', 'no-referrer');
  element.title = texts.thing.replace('{name}', thing.name);
  element.dataset.frame = 'thing';
  element.dataset.channel = channel;
  // The window of the card the thing was made at; `widthOf` of the card list reads the attribute.
  element.width = String(thing.card);
  element.style.width = `${thing.card}px`;
  element.style.height = `${frameHeight(thing.card)}px`;
  if (input.src !== undefined) element.src = input.src;
  box.append(element);
  figure.append(label, box);

  let shown = cutOf(thing.box, 0, NO_REACH);
  function told(width: number, height: number, reach: Reach, ground: Ground | null): void {
    shown = cutOf(width, height, reach);
    figure.style.width = `${width}px`;
    figure.style.height = `${height}px`;
    paintGround(figure, ground);
    box.style.left = `${shown.left}px`;
    box.style.top = `${shown.top}px`;
    box.style.width = `${shown.width}px`;
    box.style.height = `${shown.height}px`;
    element.style.left = `${shown.frame.x}px`;
    element.style.top = `${shown.frame.y}px`;
    // The label stands above what is shown, a shadow above the box included.
    label.style.setProperty('--board-reach', `${reach.top}px`);
  }
  // Until the frame tells its box: the box's width, nothing of its height, the label alone.
  told(thing.box, 0, NO_REACH, null);

  function marked(next: Thing): void {
    // Until the request is read: the variant's place; `showVariant` puts its name.
    const lead =
      next.variant === undefined
        ? []
        : [
            span(
              'board-variant',
              text('board.variant.label', { label: `${next.variant.index + 1}` }),
            ),
          ];
    marks.replaceChildren(...lead);
  }
  marked(thing);

  function cannot(on: boolean): void {
    said.hidden = !on;
    figure.toggleAttribute('data-cannot', on);
  }
  let wait: ReturnType<typeof setTimeout> | undefined;
  /** What the page in the frame shows of the thing; `null` before it told. */
  let page: ThingShown | null = null;

  return {
    view: { thing, frame: { role: 'current', channel, element, ready: false }, figure },
    label,
    cut: () => shown,
    at(left, top) {
      figure.style.transform = `translate(${left}px, ${top}px)`;
    },
    told,
    cannot,
    loaded(drew) {
      clearTimeout(wait);
      wait = setTimeout(() => {
        if (!drew() && page !== 'missing') cannot(true);
      }, NO_BOX_MS);
    },
    shows(thing) {
      page = thing;
    },
    marked,
  };
}
