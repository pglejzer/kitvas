// The frame's side of the editor screen's canvas (plan 15, task B). A frame takes the pointer and
// the keys while the person is over it, so it forwards what belongs to the screen, in Preview and
// in Edit: the zoom wheel (Ctrl or Cmd with the wheel; a pinch arrives as one) and the screen's
// keys. It also forwards Space, which pans the canvas: always in Edit, and in Preview unless a
// control has keyboard focus, which Space presses. It answers `locate` with an element's box, for
// "zoom to selection".
//
// Keys typed into a field stay with the field. The editor's own keys (`keys.ts`) are other keys,
// and its inline text editor is a field, so no key is handled twice.
//
// Plan 31: it answers `sections` with the boxes of the section roots the view meets (the board
// snaps to them), and each scroll it tells carries the section at the top of the view (`anchor`),
// so a width card that follows (`scroll-to` with that anchor) puts its own copy of the section at
// the same place, or goes by the share of its page when it has no such section.
// `wheelOf`, `spaceStep`, `isField`, `pressedBySpace`, `boxOf`, `sectionBoxes`, `anchorOf` and
// `scrollTopFor` are pure; the rest is the DOM around them.

import {
  type CanvasStudioMessage,
  type FrameBox,
  type LocatedBox,
  MAX_CANVAS_PX,
  MAX_DELTA,
  MAX_SECTIONS,
  type SectionAnchor,
  type ShellKeyLike,
  shellKeyOf,
} from '../../channel/canvas-protocol.ts';
import type { FrameMessage } from '../../channel/protocol.ts';
import { chainOf, idAt } from '../drag/page-read.ts';
import { elementsWith } from '../edit/tree.ts';

export type CanvasDeps = {
  channel: string;
  post: (message: FrameMessage) => void;
};

export type Canvas = {
  /** A canvas message from the page (`locate`). */
  handle(message: CanvasStudioMessage): void;
  /** Edit mode went on or off: in Edit, Space is the canvas's even on a focused control. */
  edit(on: boolean): void;
};

const cut = (value: number, most: number): number => Math.max(-most, Math.min(most, value));

/** The parts of a wheel event the forwarding reads. */
export type WheelLike = {
  ctrlKey: boolean;
  metaKey: boolean;
  clientX: number;
  clientY: number;
  deltaY: number;
  /** 0 pixels, 1 lines, 2 pages. */
  deltaMode: number;
};

/**
 * What a wheel event sends to the page: only with Ctrl or Cmd held (a pinch sets `ctrlKey`). The
 * step is in pixels and, like the point, inside what the protocol carries. `null` for a plain
 * wheel, which scrolls the page in the frame.
 */
export function wheelOf(event: WheelLike): { x: number; y: number; deltaY: number } | null {
  if (!event.ctrlKey && !event.metaKey) return null;
  const { clientX, clientY, deltaY } = event;
  if (![clientX, clientY, deltaY].every(Number.isFinite)) return null;
  // A mouse may report lines or pages; the page zooms by pixels.
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
  const pixels = deltaY * unit;
  return {
    x: cut(clientX, MAX_CANVAS_PX),
    y: cut(clientY, MAX_CANVAS_PX),
    deltaY: cut(pixels, MAX_DELTA),
  };
}

/** The parts of a key event's target the field check reads. */
export type FieldLike = { tagName?: string; isContentEditable?: boolean } | null;

/** Typing belongs here: an input, a textarea, a select, or text being edited in place. */
export function isField(target: FieldLike): boolean {
  if (!target) return false;
  if (target.isContentEditable === true) return true;
  const tag = (target.tagName ?? '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/** The parts of a key event's target the pressing check reads. */
export type PressLike = { tagName?: string; role?: string | null } | null;

const PRESSING_ROLES = ['button', 'checkbox', 'switch', 'radio', 'tab', 'option', 'menuitem'];

/** Space presses it: a button, a summary, or an element with a pressing role. Not a link. */
export function pressedBySpace(target: PressLike): boolean {
  if (!target) return false;
  const tag = (target.tagName ?? '').toUpperCase();
  return tag === 'BUTTON' || tag === 'SUMMARY' || PRESSING_ROLES.includes(target.role ?? '');
}

/** The parts of a key event the Space rule reads. */
export type SpaceLike = {
  type: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
};

/**
 * What a key event means for panning.
 * - `send`: tell the page Space went down (`true`) or up (`false`); `null` to say nothing.
 * - `prevent`: the page in the frame must not get the key (it would scroll or press a button).
 * Space is the canvas's outside a field. In Preview it stays the page's when `keyed`: a control
 * that Space presses has keyboard focus (a control a mouse click left focused is not `keyed`, so
 * a person who uses the mouse can still pan). A repeat of a held Space is kept from the page
 * without being sent again. A key that comes up is always told, so the canvas never stays in pan.
 */
export function spaceStep(
  event: SpaceLike,
  state: { edit: boolean; down: boolean; field: boolean; keyed: boolean },
): { send: boolean | null; prevent: boolean } {
  const nothing = { send: null, prevent: false };
  if (event.code !== 'Space') return nothing;
  if (event.type === 'keyup') return state.down ? { send: false, prevent: true } : nothing;
  if (event.type !== 'keydown') return nothing;
  if (state.field || event.ctrlKey || event.metaKey || event.altKey) return nothing;
  if (!state.edit && state.keyed) return nothing;
  return { send: state.down ? null : true, prevent: true };
}

/** What `boxOf` reads of a `DOMRect`. */
export type RectLike = { left: number; top: number; width: number; height: number };

/** A rectangle of the frame's viewport as the protocol carries it; `null` for one it refuses. */
export function boxOf(rect: RectLike): FrameBox | null {
  const { left, top, width, height } = rect;
  if (![left, top, width, height].every(Number.isFinite)) return null;
  if (Math.abs(left) > MAX_CANVAS_PX || Math.abs(top) > MAX_CANVAS_PX) return null;
  if (width < 0 || height < 0) return null;
  return {
    x: left,
    y: top,
    width: Math.min(width, MAX_CANVAS_PX),
    height: Math.min(height, MAX_CANVAS_PX),
  };
}

/**
 * Which of `ids` (an element's own id, then those of the marked elements around it) is the
 * outermost its own function draws: the nearest copy of the root the function returns, whose tag
 * every id of the function starts with; of one that draws no node, the last inside it.
 */
export function outermostOf(ids: readonly string[]): number {
  const root = /^[^:]*:[^/]*/.exec(ids[0] ?? '')?.[0] ?? '';
  const at = ids.indexOf(root);
  return at === -1 ? ids.findLastIndex((id) => id.startsWith(`${root}/`)) : at;
}

/**
 * How wide the outermost of them stands, its margins counted; the element's width without any. The
 * carry sweep hands it to a browser as written, with what it calls.
 */
export function roomOf(element: Element): number {
  const chain = chainOf(element);
  const outer = chain[outermostOf(chain.map(idAt))] ?? element;
  const { width } = outer.getBoundingClientRect();
  if (outer === element) return width;
  const { marginLeft, marginRight } = getComputedStyle(outer);
  return width + Number.parseFloat(marginLeft) + Number.parseFloat(marginRight);
}

/** How far down the page is scrolled, 0 to 1; 0 when the page is no taller than the view. */
export function scrollRatio(top: number, height: number, view: number): number {
  const room = height - view;
  if (!(room > 0) || !Number.isFinite(top)) return 0;
  return Math.min(1, Math.max(0, top / room));
}

/** The scroll position for `ratio` on a page of `height` seen through `view`. */
export function scrollTopOf(ratio: number, height: number, view: number): number {
  return Math.round(Math.min(1, Math.max(0, ratio)) * Math.max(0, height - view));
}

/**
 * A section's root as the page draws it (ADR 0104): a top element of a section's file with no
 * marked element around it (`around` is the id of the nearest one, `null` for none). Its tag and
 * its number say nothing: a root may be a kit component, and the third one a state returns.
 */
export const isSectionRoot = (id: string, around: string | null): boolean =>
  around === null && id.startsWith('sections/') && !id.includes('/', id.indexOf(':'));

/** A section root and its box in the view, as `getBoundingClientRect` gives it. */
export type SectionRect = { id: string; rect: RectLike };

/** Some of `rect` lies in a view `width` by `height` pixels. */
const meets = (rect: RectLike, width: number, height: number): boolean =>
  rect.left < width &&
  rect.left + rect.width > 0 &&
  rect.top < height &&
  rect.top + rect.height > 0;

/** The answer to `sections`: the roots the view meets, each box cut to the view, at most 50. */
export function sectionBoxes(
  sections: readonly SectionRect[],
  width: number,
  height: number,
): { id: string; box: FrameBox }[] {
  const found: { id: string; box: FrameBox }[] = [];
  for (const { id, rect } of sections) {
    if (found.length === MAX_SECTIONS) break;
    const left = Math.max(0, rect.left);
    const top = Math.max(0, rect.top);
    const right = Math.min(width, rect.left + rect.width);
    const bottom = Math.min(height, rect.top + rect.height);
    // Outside the view, or of no size there (a hidden section).
    if (!(right > left && bottom > top)) continue;
    const box = boxOf({ left, top, width: right - left, height: bottom - top });
    if (box) found.push({ id, box });
  }
  return found;
}

/** A section's top and height, in the pixels of the view or of the page. */
export type SectionTop = { id: string; top: number; height: number };

/**
 * Where a scroll stands: of the sections the view meets, the one whose top is nearest the view's
 * top, and how far the view's top is below it as a share of its height (−1 to 1). `undefined`
 * when the view meets none.
 */
export function anchorOf(
  sections: readonly SectionTop[],
  viewTop: number,
): SectionAnchor | undefined {
  let nearest: SectionTop | undefined;
  for (const one of sections) {
    if (!(one.height > 0)) continue;
    if (!nearest || Math.abs(one.top - viewTop) < Math.abs(nearest.top - viewTop)) nearest = one;
  }
  if (!nearest) return undefined;
  const share = (viewTop - nearest.top) / nearest.height;
  return { id: nearest.id, share: Math.min(1, Math.max(-1, share)) };
}

/**
 * The scroll for a `scroll-to`: `anchor`'s section (in `sections`, page pixels) stands as it stood
 * in the card that scrolled; a page without that section (one hidden at this width) goes to
 * `ratio` of itself, as compare does.
 */
export function scrollTopFor(
  anchor: SectionAnchor | undefined,
  sections: readonly SectionTop[],
  ratio: number,
  height: number,
  view: number,
): number {
  const section = anchor && sections.find((one) => one.id === anchor.id);
  if (!anchor || !section) return scrollTopOf(ratio, height, view);
  const top = section.top + anchor.share * section.height;
  return Math.round(Math.min(Math.max(0, height - view), Math.max(0, top)));
}

/** The section roots of the page and their boxes in the view: a layout read. */
function sectionRects(): SectionRect[] {
  const found: SectionRect[] = [];
  for (const element of document.querySelectorAll('[data-ks]')) {
    const id = element.getAttribute('data-ks') ?? '';
    // By its id alone first: only a file's top element pays for the walk to what is around it.
    if (!isSectionRoot(id, null)) continue;
    const around = element.parentElement?.closest('[data-ks]')?.getAttribute('data-ks') ?? null;
    if (isSectionRoot(id, around)) found.push({ id, rect: element.getBoundingClientRect() });
  }
  return found;
}

/**
 * Where an element lands when the canvas brings it into view: `null` when all of it shows already
 * (the page does not move), the middle of the view when it fits, its start when it is taller.
 * An element at the very edge of the view is easy to miss, so one out of view is never left there.
 */
export function revealBlock(top: number, bottom: number, view: number): 'center' | 'start' | null {
  if (top >= 0 && bottom <= view) return null;
  return bottom - top > view ? 'start' : 'center';
}

/** After a `scroll-to`, the scrolls it causes are not reported back for this long. */
export const FOLLOW_QUIET_MS = 120;
/**
 * A scroll this soon after a wheel, a finger, a key or a press on a link to a place on the page is
 * the person's own. The browser also moves a page by itself (less content, a new build, a picture
 * loading), with none of them.
 */
const HAND_MS = 300;

export function createCanvas({ channel, post }: CanvasDeps): Canvas {
  const head = { kitvas: 1 as const, channel };
  let edit = false;
  /** Space is held and the page was told. */
  let down = false;

  const fieldOf = (target: EventTarget | null): boolean =>
    isField(target instanceof HTMLElement ? target : null);

  function release(): void {
    if (!down) return;
    down = false;
    post({ ...head, type: 'space', down: false });
  }

  function onWheel(event: WheelEvent): void {
    const wheel = wheelOf(event);
    if (!wheel) return;
    // The browser's own zoom must not take it; the page zooms the canvas instead.
    event.preventDefault();
    post({ ...head, type: 'zoom-wheel', ...wheel });
  }

  /** A control that Space presses, with the focus a keyboard gives. */
  const keyedOf = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement &&
    pressedBySpace({ tagName: target.tagName, role: target.getAttribute('role') }) &&
    target.matches(':focus-visible');

  function onSpace(event: KeyboardEvent): boolean {
    const { target } = event;
    const step = spaceStep(event, { edit, down, field: fieldOf(target), keyed: keyedOf(target) });
    if (step.prevent) event.preventDefault();
    if (step.send !== null) {
      down = step.send;
      post({ ...head, type: 'space', down });
    }
    return step.prevent;
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.isComposing || onSpace(event)) return;
    if (fieldOf(event.target)) return;
    const like: ShellKeyLike = event;
    const key = shellKeyOf(like);
    if (key === null) return;
    // The browser's own Ctrl+0, and the page in the frame, must not get a screen key.
    event.preventDefault();
    // A held key is one press for the screen.
    if (!event.repeat) post({ ...head, type: 'shell-key', key });
  }

  // Capture, on the window: before any handler of the prototype, which may stop the event.
  window.addEventListener('wheel', onWheel, { capture: true, passive: false });
  window.addEventListener('keydown', onKeyDown, { capture: true });
  window.addEventListener('keyup', (event) => void onSpace(event), { capture: true });
  // The key may come up outside the frame.
  window.addEventListener('blur', release);

  // Compare scrolls both sides together, and the width cards follow each other by section: the
  // page hears each scroll, once a frame, with the section at the top of the view.
  let quietUntil = 0;
  let scrollFrame = 0;
  let handAt = Number.NEGATIVE_INFINITY;
  const byHand = (): void => {
    handAt = performance.now();
  };
  for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) {
    window.addEventListener(type, byHand, { capture: true, passive: true });
  }
  const page = (): { top: number; height: number; view: number } => ({
    top: window.scrollY,
    height: document.documentElement.scrollHeight,
    view: window.innerHeight,
  });
  window.addEventListener(
    'scroll',
    () => {
      if (scrollFrame !== 0) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        if (performance.now() < quietUntil) return;
        const { top, height, view } = page();
        const seen = sectionRects().filter(({ rect }) => meets(rect, window.innerWidth, view));
        const tops = seen.map(({ id, rect }) => ({ id, top: rect.top, height: rect.height }));
        const anchor = anchorOf(tops, 0);
        const ratio = scrollRatio(top, height, view);
        const hand = performance.now() - handAt < HAND_MS;
        post({
          ...head,
          type: 'scrolled',
          ratio,
          ...(anchor ? { anchor } : {}),
          ...(hand ? { hand } : {}),
        });
      });
    },
    { passive: true },
  );

  return {
    handle(message) {
      // `zoom` goes to the edit layer's labels (`runtime.ts`).
      if (message.type === 'scroll-to') {
        const { top, height, view } = page();
        const { anchor } = message;
        const sections = anchor
          ? sectionRects().map(({ id, rect }) => ({ id, top: rect.top + top, height: rect.height }))
          : [];
        quietUntil = performance.now() + FOLLOW_QUIET_MS;
        const to = scrollTopFor(anchor, sections, message.ratio, height, view);
        window.scrollTo({ top: to, behavior: 'instant' });
        return;
      }
      if (message.type === 'sections') {
        const boxes = sectionBoxes(sectionRects(), window.innerWidth, window.innerHeight);
        post({ ...head, type: 'section-boxes', request: message.request, boxes });
        return;
      }
      if (message.type !== 'locate') return;
      // One copy of a list item when the page names it; the first otherwise.
      const element = elementsWith(new Set([message.id]))[message.item ?? 0];
      let box: LocatedBox | null = null;
      if (element) {
        // The tools on the selection only read the box: they must not fight the person's scroll.
        if (message.scroll !== false) {
          const rect = element.getBoundingClientRect();
          const block = revealBlock(rect.top, rect.bottom, window.innerHeight);
          element.scrollIntoView({
            block: block ?? 'nearest',
            inline: 'nearest',
            behavior: 'instant',
          });
        }
        const at = boxOf(element.getBoundingClientRect());
        box = at && { ...at, room: roomOf(element) };
      }
      post({ ...head, type: 'located', request: message.request, box });
    },
    edit(on) {
      edit = on;
      if (!on) release();
    },
  };
}
