// What an element shows and no markup holds, kept in the markup of an original for its page to set.

import { CANVAS_MARK } from '../../src/checks/domain/kit/original-page.ts';
import { LAYER_MARK, SOURCE_MARK } from '../../src/checks/domain/kit/top-layer.ts';

/** The popover each element opened as its source. */
const opened = new WeakMap<Element, Element>();

/** From now on the source of each popover the page's code opens is known: no page tells it later. */
export function hearSources(): void {
  const { showPopover } = HTMLElement.prototype;
  HTMLElement.prototype.showPopover = function (options) {
    if (options?.source) opened.set(options.source, this);
    showPopover.call(this, options);
  };
}

/** What a `blob:` address holds, as a data URL: only the page that made the address knows it. */
function dataOf(address: string): string {
  const request = new XMLHttpRequest();
  request.open('GET', address, false);
  request.overrideMimeType('text/plain; charset=x-user-defined');
  request.send();
  const bytes = [...request.responseText].map((one) =>
    String.fromCharCode(one.charCodeAt(0) & 255),
  );
  return `data:${request.getResponseHeader('Content-Type')};base64,${btoa(bytes.join(''))}`;
}

/** Puts on `copy`, the copy of `own` in the markup, what `own` shows and its markup does not tell. */
export function keepShown(own: Element, copy: Element): void {
  if (own.scrollTop !== 0) copy.setAttribute('data-kv-prop-scroll-top', String(own.scrollTop));
  if (own.scrollLeft !== 0) copy.setAttribute('data-kv-prop-scroll-left', String(own.scrollLeft));
  // Markup shows the first option of a list where nothing is chosen.
  if (own instanceof HTMLSelectElement && own.selectedIndex < 0)
    copy.setAttribute('data-kv-prop-selected-index', '-1');
  const popovers = [...document.querySelectorAll(':popover-open')];
  if (popovers.includes(own)) copy.setAttribute(LAYER_MARK, `popover ${popovers.indexOf(own)}`);
  const from = popovers.findIndex((one) => one === opened.get(own));
  if (from >= 0) copy.setAttribute(SOURCE_MARK, String(from));
  if (own.matches(':modal')) copy.setAttribute(LAYER_MARK, 'modal');
  try {
    if (own instanceof HTMLImageElement && own.src.startsWith('blob:')) {
      copy.setAttribute('src', dataOf(own.src));
      copy.setAttribute('data-kv-blob', '');
    }
    if (own instanceof HTMLCanvasElement) copy.setAttribute(CANVAS_MARK, own.toDataURL());
  } catch {
    // The browser lets nobody read a canvas that holds a picture of another place, nor an address
    // the page took back.
  }
}
