// What an element shows and no markup holds, kept in the markup of an original for its page to set.

import { CANVAS_MARK } from '../../src/checks/domain/kit/original-page.ts';
import { LAYER_MARK, SOURCE_MARK } from '../../src/checks/domain/kit/top-layer.ts';

/** The popover each element opened as its source. */
const opened = new WeakMap<Element, Element>();

/** The text the page's code gave each sheet it made without an element. */
const given = new WeakMap<CSSStyleSheet, string>();

/**
 * From now on it is known what no page tells later: the source of each popover the page's code
 * opens, and the text of each sheet it makes.
 */
export function hearPage(): void {
  const { showPopover } = HTMLElement.prototype;
  HTMLElement.prototype.showPopover = function (options) {
    if (options?.source) opened.set(options.source, this);
    showPopover.call(this, options);
  };
  const { replaceSync } = CSSStyleSheet.prototype;
  CSSStyleSheet.prototype.replaceSync = function (text) {
    given.set(this, text);
    replaceSync.call(this, text);
  };
}

/**
 * The text of a sheet as it was written: a rule the browser writes out loses a shorthand with a
 * variable in it once a longhand of it follows. Only rules put in one by one have no such text.
 */
export function textOf(sheet: CSSStyleSheet): string {
  const written = given.get(sheet) ?? sheet.ownerNode?.textContent;
  return written || Array.from(sheet.cssRules, (rule) => rule.cssText).join('\n');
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

/** What a keyframe tells of itself, beside the properties it sets. */
const OF_FRAME = new Set(['offset', 'computedOffset', 'easing', 'composite']);

/** The style an element has from animations its page's code made, which hold it once they are over. */
function heldStyle(own: Element): [string, string][] {
  const style = getComputedStyle(own);
  return own
    .getAnimations()
    .filter((one) => one.constructor === Animation && one.playState === 'finished')
    .flatMap(({ effect }) => (effect as KeyframeEffect).getKeyframes())
    .flatMap((frame) => Object.keys(frame))
    .filter((name) => !OF_FRAME.has(name))
    .map((name) => [name, Reflect.get(style, name) as string]);
}

/**
 * Puts on `copy`, the copy of `own` in the markup, what `own` shows and its markup does not tell:
 * a field its live state as its attribute or its text (a property sets only the property).
 */
export function keepShown(own: Element, copy: Element): void {
  if (own instanceof HTMLInputElement) {
    if (own.type === 'checkbox' || own.type === 'radio')
      copy.toggleAttribute('checked', own.checked);
    else if (own.value !== own.defaultValue) copy.setAttribute('value', own.value);
  } else if (own instanceof HTMLOptionElement) copy.toggleAttribute('selected', own.selected);
  else if (own instanceof HTMLTextAreaElement) copy.textContent = own.value;
  if (own.scrollTop !== 0) copy.setAttribute('data-kv-prop-scroll-top', String(own.scrollTop));
  if (own.scrollLeft !== 0) copy.setAttribute('data-kv-prop-scroll-left', String(own.scrollLeft));
  for (const [name, value] of heldStyle(own)) Reflect.set((copy as HTMLElement).style, name, value);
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
