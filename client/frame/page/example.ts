// The example frame's side of the studio channel, bundled into a kit's catalog as `kitvas-example`.
// The generated entry hands it the keys of the examples it holds and a `render` that commits
// synchronously. It renders the example `?example=<key>` names and marks the page with the result
// (`<html data-example="shown|failed">`). `__KITVAS_DRAW__(key)` draws any other example on the
// same page, for `kit compile`'s trial: it first puts the page back as start left it (the root's
// and the body's attributes, the body's children, storage, focus, scroll) and empties the noted
// context reads, then renders and marks the page the same way. Inside the studio's kit page it
// tells the page whether the example was shown and how tall the page is, so it can size the frame. The
// studio never sends an example frame anything, so nothing here listens. A kit with themes shows
// the one `?opt-theme=<id>` names, else its default (ADR 0114): its choice on the root, its
// attributes on the root and the body, before the example renders in it. An address with
// `CLASS_PROBE` turns the JSX runtime's class probe on, for `kit verify`'s step `render`.

import { CLASS_PROBE } from '../../../src/shared/values/class-probe.ts';
import {
  choiceFromQuery,
  type DraftOption,
  THEME_OPTION,
} from '../../../src/shared/values/options.ts';
import { type FrameMessage, MAX_SIZE, readHash } from '../../channel/protocol.ts';
import { settle } from './measure.ts';
import { createChoices } from './options.ts';
import { createThemeSwitch, type ThemeAttributes } from './theme-attributes.ts';

/** A kit's themes: as the option `theme`, and what each one sets. */
export type ExampleThemes = { option: DraftOption; attributes: ThemeAttributes };

export type ExampleInput = {
  /** Keys of the examples this bundle holds, in catalog order. */
  keys: readonly string[];
  /**
   * Renders one example in a theme (`undefined` for a kit without themes); true when it rendered,
   * false when it threw (caught by an error boundary).
   */
  render(key: string, theme: string | undefined): boolean;
  /** The kit's themes; absent for a kit without any. */
  themes?: ExampleThemes;
};

/** The part of an element's box the height needs; a `DOMRect` has it. */
export type Box = { bottom: number };

/**
 * The size goes out again after these delays: the kit page's script may start after the frame,
 * and a message sent before its listener exists is lost. Fonts and images that arrive late change
 * the height as well.
 */
const AGAIN_MS = [500, 1500, 4000];

/** The example `?example=` asks for, when this bundle holds it; `undefined` for anything else. */
export function chosenExample(search: string, keys: readonly string[]): string | undefined {
  const asked = new URLSearchParams(search).get('example');
  return asked !== null && keys.includes(asked) ? asked : undefined;
}

/**
 * The page's height in whole CSS pixels: the largest of `base` (the bottom of the body) and the
 * bottom of every box plus `gap` (viewport coordinates plus `scrollY`). A modal `<dialog>` or a
 * portal sits outside the body's flow, so the boxes count it; `gap` keeps the body's padding below
 * it. Values that are no finite number are skipped; the result is in the range the protocol accepts.
 */
export function exampleHeight(
  base: number,
  boxes: Iterable<Box>,
  scrollY: number,
  gap = 0,
): number {
  const offset = Number.isFinite(scrollY) ? scrollY : 0;
  const below = Number.isFinite(gap) && gap > 0 ? gap : 0;
  let largest = Number.isFinite(base) ? base : 0;
  for (const box of boxes) {
    const bottom = box.bottom + offset + below;
    if (Number.isFinite(bottom) && bottom > largest) largest = bottom;
  }
  return Math.min(Math.max(Math.ceil(largest), 0), MAX_SIZE);
}

/** A `render` that throws past the error boundary (a provider failed) shows nothing either. */
function renderSafely(
  render: ExampleInput['render'],
  key: string,
  theme: string | undefined,
): boolean {
  try {
    return render(key, theme) === true;
  } catch (error) {
    reportError(error);
    return false;
  }
}

/** Puts the theme the address names (else the default) on the page and gives its id. */
function showTheme(themes: ExampleThemes): string | undefined {
  const html = document.documentElement;
  const choices = createChoices(
    html,
    [themes.option],
    choiceFromQuery([themes.option], new URLSearchParams(location.search)),
    createThemeSwitch([html, document.body], themes.attributes),
  );
  return choices.get()[THEME_OPTION];
}

/**
 * Records the page as it is now: the attributes of the root and the body, and the body's children.
 * Gives what puts it back, and empties storage, focus and scroll, which an example may have changed.
 */
function recordPage(): () => void {
  const { documentElement: html, body } = document;
  const attributes = [html, body].map(
    (element) =>
      [
        element,
        new Map(
          element.getAttributeNames().map((name) => [name, element.getAttribute(name) ?? '']),
        ),
      ] as const,
  );
  const children = [...body.children];
  return () => {
    for (const [element, recorded] of attributes) {
      for (const name of element.getAttributeNames()) {
        if (!recorded.has(name)) element.removeAttribute(name);
      }
      for (const [name, value] of recorded) {
        if (element.getAttribute(name) !== value) element.setAttribute(name, value);
      }
    }
    for (const child of [...body.children]) {
      if (!children.includes(child)) child.remove();
    }
    localStorage.clear();
    sessionStorage.clear();
    (document.activeElement as HTMLElement | null)?.blur();
    scrollTo(0, 0);
  };
}

/** Every element of the body, portals and the top layer included. */
function* bodyBoxes(): Generator<Box> {
  for (const element of document.body.querySelectorAll('*')) yield element.getBoundingClientRect();
}

/**
 * The body's own box, not the document's scroll height: the scroll height never drops below the
 * frame, so a frame that started taller than its example could never shrink to it.
 */
function measureHeight(): number {
  const { body } = document;
  const gap = Number.parseFloat(getComputedStyle(body).paddingBottom);
  return exampleHeight(body.getBoundingClientRect().bottom + scrollY, bodyBoxes(), scrollY, gap);
}

/** Calls `report` when the page's size changes, at most once per animation frame. */
function watchSize(report: () => void): void {
  if (typeof ResizeObserver !== 'function') return;
  let frame = 0;
  const observer = new ResizeObserver(() => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      report();
    });
  });
  observer.observe(document.documentElement);
  observer.observe(document.body);
}

/**
 * What the page says about its example on `<html data-example>`, framed or not: `kit verify`
 * opens the page without the studio and reads it there.
 */
export const exampleMark = (shown: boolean): 'shown' | 'failed' => (shown ? 'shown' : 'failed');

export function startExample({ keys, render, themes }: ExampleInput): void {
  const key = chosenExample(location.search, keys);
  // `kit verify` asks the JSX runtime for the class probe before the example renders.
  if (new URLSearchParams(location.search).has(CLASS_PROBE)) {
    (globalThis as { __KITVAS_CLASS_PROBE__?: boolean }).__KITVAS_CLASS_PROBE__ = true;
  }
  const theme = themes === undefined ? undefined : showTheme(themes);
  const restore = recordPage();
  const shown = key !== undefined && renderSafely(render, key, theme);
  document.documentElement.dataset.example = exampleMark(shown);
  // The mark was not on the page when it was recorded, so putting the page back takes it off.
  (globalThis as { __KITVAS_DRAW__?: (next: string) => 'shown' | 'failed' }).__KITVAS_DRAW__ = (
    next,
  ) => {
    restore();
    (globalThis as { __KITVAS_CONTEXTS_CLEAR__?: () => void }).__KITVAS_CONTEXTS_CLEAR__?.();
    const mark = exampleMark(keys.includes(next) && renderSafely(render, next, theme));
    document.documentElement.dataset.example = mark;
    return mark;
  };
  const link = readHash(location.hash);
  // Not framed, or no channel asked for: the example is on the page, nothing more to do.
  if (!link || window.parent === window) return;

  const { channel } = link;
  const studio = window.parent;
  // The studio and the prototype origin share the host name; only the port differs. `URL` writes
  // it the way `event.origin` does (no `:80`).
  const studioOrigin = new URL(`http://${location.hostname}:${link.studioPort}`).origin;
  const report = (): void => {
    const message: FrameMessage = {
      kitvas: 1,
      channel,
      type: 'example',
      shown,
      height: measureHeight(),
    };
    studio.postMessage(message, studioOrigin);
  };

  // `render` has committed the example by now.
  report();
  settle().then(report, report);
  for (const delay of AGAIN_MS) setTimeout(report, delay);
  watchSize(report);
}
