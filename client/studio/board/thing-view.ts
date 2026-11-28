// One thing's figure on the board (plan 30): the label above it, which keeps its size on the
// screen as a width card's caption does and is what moves the thing, and the thing's frame, cut
// down to the box the frame told plus how far it draws past it. The figure's corner is the thing's
// box; a transform places it in the canvas's world, and its frame is never moved in the DOM. The
// frame is sandboxed as a width card's is, and is that card's window wide (the card the thing was
// made at), so the kit's media queries answer as they did there. Only the numbers a frame tells
// size the cut: nothing it sends goes into the page as markup.

import type { Thing } from '../../../src/shared/values/board.ts';
import type { Reach } from '../../channel/protocol.ts';
import { frameHeight } from '../canvas/width.ts';
import type { Frame } from '../frames.ts';
import { type Cut, cutOf } from './place.ts';

/** A thing on the board as the editor sees it: where it lies, its frame and its figure. */
export type ThingView = { thing: Thing; frame: Frame; figure: HTMLElement };

/** The words a figure shows: `thing` names it ("{name} on the board"), `cannot` says it failed. */
export type ThingTexts = { thing: string; cannot: string };

export type ThingFigure = {
  view: ThingView;
  label: HTMLElement;
  /** The part of the frame shown, from the box's top left. */
  cut(): Cut;
  /** Puts the box's top left at world pixels `left`, `top`. */
  at(left: number, top: number): void;
  /** The frame told its box: the cut follows it. */
  told(width: number, height: number, reach: Reach): void;
  /** The thing cannot be drawn: the label says so, and what was shown stays. */
  cannot(on: boolean): void;
};

const NO_REACH: Reach = { top: 0, right: 0, bottom: 0, left: 0 };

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
  label.className = 'board-label';
  // Focusable by script only: a drag of the label takes the keys, so Esc reaches the page.
  label.tabIndex = -1;
  const said = span('board-said', texts.cannot);
  said.hidden = true;
  label.append(span('board-name', thing.name), said);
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
  function told(width: number, height: number, reach: Reach): void {
    shown = cutOf(width, height, reach);
    figure.style.width = `${width}px`;
    figure.style.height = `${height}px`;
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
  told(thing.box, 0, NO_REACH);

  return {
    view: { thing, frame: { role: 'current', channel, element, ready: false }, figure },
    label,
    cut: () => shown,
    at(left, top) {
      figure.style.transform = `translate(${left}px, ${top}px)`;
    },
    told,
    cannot(on) {
      said.hidden = !on;
      figure.toggleAttribute('data-cannot', on);
    },
  };
}
