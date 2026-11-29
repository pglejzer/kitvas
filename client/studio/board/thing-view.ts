// One thing's figure on the board (plan 30): the label above it, which keeps its size on the
// screen as a width card's caption does and is what moves the thing, and the thing's frame, cut
// down to the box the frame told plus how far it draws past it. The figure's corner is the thing's
// box; a transform places it in the canvas's world, and its frame is never moved in the DOM. The
// frame is sandboxed as a width card's is, and is that card's window wide (the card the thing was
// made at), so the kit's media queries answer as they did there. Only the numbers a frame tells
// size the cut: nothing it sends goes into the page as markup. Each frame the board makes gets a
// fresh channel (`newChannel`).

import type { Thing } from '../../../src/shared/values/board.ts';
import type { Reach } from '../../channel/protocol.ts';
import { channelOf } from '../canvas/card-rules.ts';
import { frameHeight } from '../canvas/width.ts';
import { text } from '../edit/texts.ts';
import type { Frame } from '../frames.ts';
import { icon } from '../ui/icon.ts';
import { type Cut, cutOf } from './place.ts';

/** What a press on a button of the label tells (bubbling from the figure, detail `{ name, act }`). */
export const THING_ACT = 'kitvas:thing-act';

export type ThingAct = 'put-back' | 'use' | 'discard' | 'compare';

const WORDS: Record<ThingAct, string> = {
  'put-back': 'board.putBack',
  use: 'board.variant.use',
  discard: 'board.variant.discard',
  compare: 'board.variant.compare',
};

/** What a label offers: Use, Discard and Compare for a variant of Claude's, Put back for a thing with a home. */
export function actsOf(thing: Thing): ThingAct[] {
  if (thing.variant !== undefined) return ['use', 'discard', 'compare'];
  return thing.home === undefined ? [] : ['put-back'];
}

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
  /** The thing's marks changed: the label shows the buttons that go with them. */
  marked(thing: Thing): void;
};

/** A button of the label off with its reason as its title, or on (`null`). A press on an off one does nothing. */
export function showAct(figure: HTMLElement, act: ThingAct, reason: string | null): void {
  const one = figure.querySelector<HTMLElement>(`[data-act="${act}"]`);
  if (!one) return;
  one.setAttribute('aria-disabled', String(reason !== null));
  one.title = reason ?? '';
}

/** A variant thing's label from its request: the variant's name, and why Use is off. */
export function showVariant(
  figure: HTMLElement,
  label: string | null,
  reason: string | null,
): void {
  const lead = figure.querySelector('.board-variant');
  if (lead && label !== null) lead.textContent = text('board.variant.label', { label });
  showAct(figure, 'use', reason);
}

const NO_REACH: Reach = { top: 0, right: 0, bottom: 0, left: 0 };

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
  // A pill on the canvas, as the action bar on a selection is: the name, then the buttons.
  label.className = 'k-pop k-pill board-label';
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

  function button(act: ThingAct): HTMLButtonElement {
    const one = document.createElement('button');
    one.type = 'button';
    // Use is the lead action, as on the action bar.
    one.className = act === 'use' ? 'k-btn k-btn-primary board-act' : 'k-btn board-act';
    one.dataset.act = act;
    if (act === 'put-back') one.append(icon('undo'));
    one.append(text(WORDS[act]));
    // The label is the thing's move handle: a press on a button is none of its moves.
    one.addEventListener('pointerdown', (event) => event.stopPropagation());
    one.addEventListener('click', () => {
      if (one.getAttribute('aria-disabled') === 'true') return;
      const detail = { name: thing.name, act };
      figure.dispatchEvent(new CustomEvent(THING_ACT, { bubbles: true, detail }));
    });
    return one;
  }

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
    const parts = [...lead, ...actsOf(next).map(button)];
    const sep = span('k-sep', '');
    sep.setAttribute('role', 'separator');
    sep.setAttribute('aria-orientation', 'vertical');
    marks.replaceChildren(...(parts.length > 0 ? [sep] : []), ...parts);
  }
  marked(thing);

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
    marked,
  };
}
