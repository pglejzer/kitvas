// One more width card beside the one the server drew: the draft page's (`cards.ts`) and a guest's
// (`guest/page.ts`). Whoever asks for it puts it on the canvas and into the list of cards.

import { newChannel } from '../../board/thing-view.ts';
import { text } from '../../edit/texts.ts';
import type { Frame } from '../../frames.ts';
import { cardSize } from '../caption.ts';
import { cardAddress } from '../card-rules.ts';
import { frameHeight } from '../width.ts';

export type WidthCard = { width: number; figure: HTMLElement; frame: Frame };

export function sizeFrame(
  element: HTMLIFrameElement,
  width: number,
  height = frameHeight(width),
): void {
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;
  element.width = String(width);
}

/**
 * A card `width` wide on a channel of its own, with the same markup as the server's (`widthCard` in
 * `src/studio/pages/draft/draft-stage.ts`), named as the card of `lead`. `from` is the address of
 * the version it shows, `state` the state; none for an address that is no frame's.
 */
export function createWidthCard(
  lead: Frame,
  from: string,
  state: string | undefined,
  width: number,
): WidthCard | undefined {
  const channel = newChannel();
  const src = cardAddress(from, channel, state);
  if (src === undefined) return undefined;
  const figure = document.createElement('figure');
  figure.className = 'card-box';
  figure.dataset.card = 'width';
  figure.dataset.cardWidth = String(width);
  const caption = document.createElement('figcaption');
  caption.className = 'card-caption';
  const name = document.createElement('span');
  name.className = 'card-name';
  name.textContent = lead.element.closest('figure')?.querySelector('.card-name')?.textContent ?? '';
  const size = document.createElement('span');
  size.className = 'card-size';
  size.dataset.cardSize = '';
  size.textContent = cardSize(width, text);
  caption.append(name, size);
  const box = document.createElement('div');
  box.className = 'card-frame';
  const element = document.createElement('iframe');
  // The sandbox is on before the frame is in the page, so it never loads without it.
  element.setAttribute('sandbox', 'allow-scripts');
  element.setAttribute('referrerpolicy', 'no-referrer');
  element.title = text('canvas.cardTitle', { title: lead.element.title, width });
  element.dataset.frame = 'width';
  element.dataset.channel = channel;
  sizeFrame(element, width);
  element.src = src;
  box.append(element);
  figure.append(caption, box);
  return { width, figure, frame: { role: 'current', channel, element, ready: false } };
}
