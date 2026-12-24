// The other people of a shared draft, drawn on the prototype (plan 69): their pointers, and an
// outline around what each picked, with their names. One overlay as `page/marks.ts` has: at the end
// of `body`, in a closed shadow root, hidden from assistive technology, never taking the pointer,
// in the page's coordinates. Its box is cut to the page, so it adds no scroll. The colours are the
// people's own (`PEOPLE_TONES`), not the studio's tones; names are written as text only.

import {
  type ElementRef,
  type ElementSpot,
  PEOPLE_TONES,
} from '../../../src/shared/values/share.ts';
import { POINTER_RULES } from '../../../src/studio/pages/brand/person.ts';
import type { FramePerson } from '../../channel/people-protocol.ts';
import type { Scroll } from '../../channel/protocol.ts';
import { copyAt } from '../edit/items.ts';
import { createFollow } from '../page/follow/follow.ts';
import { overlayHostStyle, setPlace } from '../page/overlay/host.ts';
import { placeRing } from '../page/place.ts';
import { pageRect } from '../page/rect.ts';
import { flipsOf, placeInBox, placePointer, placeTab, type Size } from './place.ts';
import { pointerNode } from './pointer.ts';

const SHEET = `
.page { position: absolute; left: 0; top: 0; overflow: hidden; pointer-events: none; }
.ring, .tabs { position: absolute; left: 0; top: 0; }
.ring { box-sizing: border-box; border: solid var(--who); }
.tabs { display: flex; gap: 2px; width: max-content; transform-origin: 0 0; }
.tab {
  min-width: 0; max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  padding: 1px 7px; border-radius: 3px 3px 0 0; background: var(--who); color: white;
  font: 600 11px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; letter-spacing: 0;
}
${POINTER_RULES}
.who { z-index: 1; }
.who-left > .who-name { margin-left: 0; translate: calc(-100% - 2px) 0; }
.who-up > .who-name { position: absolute; bottom: 100%; margin-top: 0; margin-bottom: 2px; }
.off { display: none; }
`;

export type Overlay = {
  /** Draws these people in place of the ones drawn before. An empty list removes the overlay. */
  draw(people: readonly FramePerson[]): void;
  /** Puts everything where the page is now. */
  update(): void;
  follow(until: Promise<unknown>): void;
  /** The inverse of the canvas zoom: what is drawn keeps its size on the screen. */
  scale(value: number): void;
};

type Pointer = {
  node: HTMLElement;
  at: Scroll | ElementSpot;
  name: string;
  tap: boolean;
  element?: Element | undefined;
};
/** One outline and the names of those who picked the same copy. */
type Outline = {
  ref: ElementRef;
  ring: HTMLElement;
  row: HTMLElement;
  element?: Element | undefined;
};
type Layer = { host: HTMLElement; box: HTMLElement };

function createLayer(): Layer {
  const host = document.createElement('kitvas-people');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = overlayHostStyle(2147483647);
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = document.createElement('style');
  sheet.textContent = SHEET;
  const box = document.createElement('div');
  box.className = 'page';
  shadow.append(sheet, box);
  document.body.append(host);
  return { host, box };
}

/** A node of class `kind` in a person's colour (`--who`). */
export function inColour(kind: string, tone: number): HTMLElement {
  const node = document.createElement('div');
  node.className = kind;
  node.style.setProperty('--who', PEOPLE_TONES[tone] ?? PEOPLE_TONES[0]);
  return node;
}

export function createOverlay(): Overlay {
  let layer: Layer | undefined;
  let scale = 1;
  /** By tone: a pointer keeps its node, so it glides from one place to the next. */
  const pointers = new Map<number, Pointer>();
  let outlines: Outline[] = [];
  const page = createFollow(update);

  function drawPointers(people: readonly FramePerson[]): void {
    const here = new Set<number>();
    for (const { tone, name, at, tap } of people) {
      if (!at) continue;
      here.add(tone);
      const had = pointers.get(tone);
      if (had && had.name === name && had.tap === tap) {
        had.at = at;
        // `page.watch` forgets what was observed: the element is observed again.
        had.element = undefined;
      } else {
        had?.node.remove();
        pointers.set(tone, { node: pointerNode({ tone, name, tap }), at, name, tap });
      }
    }
    for (const [tone, pointer] of pointers) {
      if (here.has(tone)) continue;
      pointer.node.remove();
      pointers.delete(tone);
    }
  }

  function drawOutlines(box: HTMLElement, people: readonly FramePerson[]): void {
    for (const { ring, row } of outlines) {
      ring.remove();
      row.remove();
    }
    const byCopy = new Map<string, Outline>();
    for (const { tone, name, element } of people) {
      if (!element) continue;
      const copy = `${element.id} ${element.item ?? 0}`;
      let outline = byCopy.get(copy);
      if (!outline) {
        outline = { ref: element, ring: inColour('ring', tone), row: inColour('tabs', tone) };
        box.append(outline.ring, outline.row);
        byCopy.set(copy, outline);
      }
      const tab = inColour('tab', tone);
      tab.textContent = name;
      outline.row.append(tab);
    }
    outlines = [...byCopy.values()];
  }

  function placeOutline(outline: Outline, host: { left: number; top: number }, size: Size): void {
    // Found again each time: a new render has other elements.
    const element = copyAt(outline.ref.id, outline.ref.item);
    if (element && element !== outline.element) page.observe(element);
    outline.element = element;
    const rect = element && pageRect(element);
    const ring =
      rect && (rect.width > 0 || rect.height > 0)
        ? placeRing(rect, { left: 0, top: 0 }, size.width)
        : undefined;
    outline.ring.classList.toggle('off', !ring);
    outline.row.classList.toggle('off', !ring);
    if (!ring) return;
    setPlace(outline.ring, ring.left - host.left, ring.top - host.top);
    outline.ring.style.width = `${ring.width}px`;
    outline.ring.style.height = `${ring.height}px`;
    outline.ring.style.borderWidth = `${2 * scale}px`;
    outline.ring.style.borderRadius = `${3 * scale}px`;
    outline.row.style.maxWidth = `${size.width / scale}px`;
    outline.row.style.scale = String(scale);
    const row = { width: outline.row.offsetWidth, height: outline.row.offsetHeight };
    const tab = placeTab(ring, row, size.width, scale);
    setPlace(outline.row, tab.left - host.left, tab.top - host.top);
  }

  /** Where an element's place lies now; `undefined` while the element is not on screen. */
  function inElement(pointer: Pointer, spot: ElementSpot): Scroll | undefined {
    const element = copyAt(spot.id, spot.item);
    if (element && element !== pointer.element) page.observe(element);
    pointer.element = element;
    const rect = element && pageRect(element);
    return rect && (rect.width > 0 || rect.height > 0) ? placeInBox(rect, spot) : undefined;
  }

  function placeOne(
    box: HTMLElement,
    pointer: Pointer,
    host: { left: number; top: number },
    size: Size,
  ): void {
    const { node, tap } = pointer;
    const where = 'id' in pointer.at ? inElement(pointer, pointer.at) : pointer.at;
    node.classList.toggle('off', !where);
    if (!where) return;
    const at = placePointer(where, tap, size, scale);
    node.style.translate = `${at.x - host.left}px ${at.y - host.top}px`;
    node.style.scale = String(scale);
    // Added with its place already on it, and before any layout is read: a new one does not glide.
    if (!node.isConnected) box.append(node);
    const name = node.lastElementChild as HTMLElement;
    const flips = flipsOf(
      at,
      tap,
      { width: name.offsetWidth, height: name.offsetHeight },
      size,
      scale,
    );
    node.classList.toggle('who-left', flips.left);
    node.classList.toggle('who-up', flips.up);
  }

  function update(): void {
    if (!layer) return;
    const { host, box } = layer;
    const { left, top } = pageRect(host);
    // The overlay's own box must not count in the page's height.
    box.style.width = '0';
    box.style.height = '0';
    const root = document.documentElement;
    const size = {
      width: root.clientWidth,
      height: Math.max(root.scrollHeight, document.body.scrollHeight),
    };
    box.style.width = `${size.width - left}px`;
    box.style.height = `${size.height - top}px`;
    for (const outline of outlines) placeOutline(outline, { left, top }, size);
    for (const pointer of pointers.values()) placeOne(box, pointer, { left, top }, size);
  }

  return {
    draw(people) {
      if (people.length === 0) {
        layer?.host.remove();
        layer = undefined;
        pointers.clear();
        outlines = [];
        page.stop();
        return;
      }
      layer ??= createLayer();
      drawPointers(people);
      drawOutlines(layer.box, people);
      page.watch();
      update();
    },
    update,
    follow: page.until,
    scale(value) {
      scale = value;
      update();
    },
  };
}
