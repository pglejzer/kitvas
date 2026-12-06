// `original` of `kit verify` (ADR 0093): one page (a catalog example, or the original kitvas drew
// from a project's code) opened offline at its page address, walked for its layers at rest and with each
// control under a real pointer, with keyboard focus and pressed, and shot at rest. The page tools
// are the ones the checks and the hand-off use: the facts walk, the states pass, the layer walk.
// A root fixed to the window stands in the page first, and a state the page's script set (its
// markup changed, or focus given to the control is on another element) is marked `scripted`. For an
// original a run of its package walked (ADR 0129), a state the run kept is read on the markup it
// kept, put under the root for that read, with focus on the element it marks.

import { mkdirSync } from 'node:fs';
import { dirname, parse } from 'node:path';
import { pageAddress } from '../../../shared/index.ts';
import { FOCUS_MARK } from '../../domain/kit/original-page.ts';
import { layerFacts } from '../../domain/page/layer-parse.ts';
import {
  LAYER_SVG_MAX,
  LAYER_TEXT_MAX,
  LAYERS_NODE_CAP,
  type PlacedRead,
} from '../../domain/page/layers.ts';
import type { Measure, MeasuredFrame, MeasureReport, MeasureState } from '../../ports/browser.ts';
import { answerFromDisk, openPage } from '../browser/disk-pages.ts';
import { settle } from '../browser/settle.ts';
import { walkNodes } from '../facts/playwright-facts-walk.ts';
import {
  aim,
  blurAll,
  CONTROLS,
  endStates,
  focusControl,
  hovered,
  prepareStates,
} from '../facts/playwright-states.ts';
import { decodeIn, firstLine, inBlankPage } from '../images/playwright-images.ts';
import { pageSize, REACH_MAX, shadowReach, widened } from '../images/playwright-reach.ts';
import { installLayerTools } from './playwright-layers-text.ts';
import { readLayers } from './playwright-layers-walk.ts';

type PlaywrightBrowser = import('playwright-core').Browser;
type PlaywrightContext = import('playwright-core').BrowserContext;
type Page = import('playwright-core').Page;

/** As a visit waits for one page. */
const PAGE_TIMEOUT_MS = 15_000;
/** A whole measure: the load, the shot and a few controls take seconds. */
export const MEASURE_TIMEOUT_MS = 60_000;
/** Elements the facts walk indexes: an example is far smaller. */
const WALK_CAP = LAYERS_NODE_CAP;
const VISIT_CAP = LAYERS_NODE_CAP * 20;
const STYLE_ID = 'kitvas-measure-style';
const AWAY: [number, number] = [-10, -10];

/**
 * Both pages stand in one frame, whatever a project's styles say of the page itself: every element
 * around the root, and the root, is a plain block with no box and no ground of its own, and the body
 * keeps the frame's 16 px. What a component inherits (font, colour, custom properties) is untouched.
 */
const FRAME = `
:has(#root), #root {
  display: block !important; position: static !important; float: none !important;
  width: auto !important; min-width: 0 !important; max-width: none !important;
  height: auto !important; min-height: 0 !important; max-height: none !important;
  margin: 0 !important; padding: 0 !important; border: 0 !important;
  overflow: visible !important; scrollbar-gutter: auto !important;
  transform: none !important; columns: auto !important; contain: none !important;
  background: none !important;
}
body:has(#root) { padding: 16px !important; }
`;

const SAY = {
  empty: 'the page rendered nothing',
  failed: 'the example failed to render',
  tools: 'the page tools could not be set up',
  shot: 'the page could not be shot',
  late: `the page did not answer within ${MEASURE_TIMEOUT_MS / 1000} s`,
};

/** Runs in the page: the fonts the page asked for, loaded, so lines break as they will. */
function fontsReady(): Promise<null> {
  return document.fonts.ready.then(() => null);
}

/**
 * Runs in the page: an original carries no element ids, so a copy's come off as well and both are
 * walked alike (the layer walk keeps an element that has one).
 */
function dropMarks(): void {
  for (const element of document.querySelectorAll('[data-ks]')) element.removeAttribute('data-ks');
}

/**
 * Runs in the page: when nothing under the root has a box, what the example's code moved out of it
 * to the end of the page (every element of the body outside the root that is no script or sheet)
 * stands first in it, as the reference run reads an original whose element draws nothing. The
 * element left behind holds no layer.
 */
function standMoved(): void {
  const root = document.getElementById('root');
  if (root === null) return;
  const sized = (one: Element): boolean => {
    const box = one.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  if ([...root.querySelectorAll('*')].some(sized)) return;
  const kept = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT']);
  root.prepend(
    ...[...document.body.children].filter((one) => !one.contains(root) && !kept.has(one.tagName)),
  );
}

/**
 * Runs in the page: each root of the example (the first elements with a box under the root, through
 * elements of `display: contents`) that is fixed to the window stands in the page instead, as its
 * copy does. A fixed part deeper in a component is fixed on both pages and stays so.
 */
function standRoots(): void {
  const visit = (parent: Element): void => {
    for (const element of parent.children) {
      if (getComputedStyle(element).display === 'contents') visit(element);
      else if (element instanceof HTMLElement && getComputedStyle(element).position === 'fixed') {
        element.style.setProperty('position', 'relative', 'important');
        element.style.setProperty('inset', 'auto', 'important');
      }
    }
  };
  const root = document.getElementById('root');
  if (root !== null) visit(root);
}

/** Runs in the page: the markup under the root, held against the markup at rest. */
function rootMarkup(): string {
  return document.getElementById('root')?.innerHTML ?? '';
}

/** The page's own nodes a swap took out, and how far each of their elements was scrolled. */
type Scrolled = { one: Element; top: number; left: number };
type SwapWindow = { __KITVAS_REST__?: { nodes: Node[]; scrolled: Scrolled[] } | undefined };

/**
 * Runs in the page: `html` stands under the root in place of the page's own nodes, which are kept
 * as they are (the controls among them too), with how far each element is scrolled, for `swapOut`.
 * What a `<template data-kv-in-place>` holds is put before it, as the original's page does on load.
 */
function swapIn(html: string): void {
  const root = document.getElementById('root');
  if (root === null) return;
  // Markup holds no scroll: an element swapped in at the place of one scrolled now (its path of
  // child indices from the root) stands scrolled as far, as the page's own would.
  const pathOf = (one: Element): number[] => {
    const path: number[] = [];
    for (let at = one; at !== root && at.parentElement !== null; at = at.parentElement)
      path.unshift([...at.parentElement.children].indexOf(at));
    return path;
  };
  const scrolled = [...root.querySelectorAll('*')]
    .filter((one) => one.scrollTop !== 0 || one.scrollLeft !== 0)
    .map((one) => ({ one, path: pathOf(one), top: one.scrollTop, left: one.scrollLeft }));
  (window as unknown as SwapWindow).__KITVAS_REST__ = {
    nodes: Array.from(root.childNodes),
    scrolled,
  };
  const holder = document.createElement('template');
  holder.innerHTML = html;
  for (const place of holder.content.querySelectorAll('template'))
    if (place.hasAttribute('data-kv-in-place')) place.before(place.content.cloneNode(true));
  root.replaceChildren(holder.content);
  for (const { path, top, left } of scrolled) {
    const one = path.reduce<Element | undefined>((at, index) => at?.children[index], root);
    one?.scrollTo(left, top);
  }
}

/**
 * Runs in the page: the page's own nodes stand under the root again, each element scrolled as far
 * as it was: a node put back stands at its top.
 */
function swapOut(): void {
  const scope = window as unknown as SwapWindow;
  const rest = scope.__KITVAS_REST__;
  document.getElementById('root')?.replaceChildren(...(rest?.nodes ?? []));
  for (const { one, top, left } of rest?.scrolled ?? []) one.scrollTo(left, top);
  scope.__KITVAS_REST__ = undefined;
}

/** Runs in the page: focus is on the element under the root that carries `mark`, or nowhere. */
function focusMarked(mark: string): void {
  const marked = document.querySelector(`#root [${mark}]`);
  const active = document.activeElement;
  if (marked instanceof HTMLElement || marked instanceof SVGElement) {
    marked.focus({ preventScroll: true });
  } else if (active instanceof HTMLElement || active instanceof SVGElement) active.blur();
}

/** Runs in the page: the browser shows the element that has focus as `:focus-visible`. */
function focusShown(): boolean {
  return document.activeElement?.matches(':focus-visible') === true;
}

/** Runs in the page: what stands in the root, and the mark a catalog example leaves. */
function rendered(): { count: number; mark: string | null } {
  return {
    count: document.getElementById('root')?.childElementCount ?? 0,
    mark: document.documentElement.dataset.example ?? null,
  };
}

/**
 * Runs in the page: by place (the child numbers from the root) and tags, every element under the
 * root that paints an outline, and a display: in an original that of each component's root (its
 * `data-kv-scope`, SCOPE_MARK, on the tag a component stands for), in a copy that of every element,
 * so the compare reads the copy at the original's places (W37). The layer walk reads neither: a focus
 * ring is an outline, and a tag that is a block where the app leaves it in line can draw the same
 * boxes. With them, the element that has focus.
 */
function readPlaced(original: boolean): Pick<MeasuredFrame, 'outlines' | 'hosts' | 'focus'> {
  const root = document.getElementById('root');
  const outlines: PlacedRead[] = [];
  const hosts: PlacedRead[] = [];
  let focus: MeasuredFrame['focus'] = null;
  const visit = (element: Element, place: string, path: string): void => {
    if (place !== '' && element === document.activeElement) focus = { place, element: path };
    const style = getComputedStyle(element);
    if (
      place !== '' &&
      style.outlineStyle !== 'none' &&
      Number.parseFloat(style.outlineWidth) > 0
    ) {
      outlines.push({
        place,
        element: path,
        value: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}, offset ${style.outlineOffset}`,
      });
    }
    if (place !== '' && (!original || element.hasAttribute('data-kv-scope'))) {
      hosts.push({ place, element: path, value: style.display });
    }
    const children = Array.from(element.children);
    children.forEach((child, index) => {
      const tag = child.tagName.toLowerCase();
      const twins = children.filter((other) => other.tagName === child.tagName);
      const name = twins.length > 1 ? `${tag}[${twins.indexOf(child) + 1}]` : tag;
      visit(child, `${place}/${index}`, path === '' ? name : `${path} > ${name}`);
    });
  };
  if (root !== null) visit(root, '', '');
  return { outlines, hosts, focus };
}

/** Runs in the page: the selectors and declarations of the probe this browser does not read. */
function unreadOf(probe: { selectors: string[]; declarations: [string, string][] }): string[] {
  const unread: string[] = [];
  for (const selector of probe.selectors) {
    let reads = false;
    try {
      reads = CSS.supports(`selector(${selector})`);
    } catch {
      reads = false;
    }
    if (!reads) unread.push(selector);
  }
  for (const [property, value] of probe.declarations) {
    if (!CSS.supports(property, value)) unread.push(`${property}: ${value}`);
  }
  return unread;
}

/**
 * Runs in the page: the boxes of the root and of every element inside it that has a size, joined,
 * as `boundingBox` gives them, so content that floats out of its root (a floated button in a root
 * of no size) is the shot, wherever the empty root stands. The root's own box when none has one.
 * An element clipped to nothing (text for screen readers, a focus trap's anchor) paints nothing,
 * so its box, which may stand outside its parent, is no part of the shot.
 */
function drawnBox(root: Element): { x: number; y: number; width: number; height: number } {
  const own = root.getBoundingClientRect();
  let drawn: [number, number, number, number] | undefined;
  for (const element of [root, ...root.querySelectorAll('*')]) {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    const { clip, clipPath } = getComputedStyle(element);
    if (clip === 'rect(0px, 0px, 0px, 0px)' || clipPath === 'inset(50%)') continue;
    drawn = drawn
      ? [
          Math.min(drawn[0], box.left),
          Math.min(drawn[1], box.top),
          Math.max(drawn[2], box.right),
          Math.max(drawn[3], box.bottom),
        ]
      : [box.left, box.top, box.right, box.bottom];
  }
  const [left, top, right, bottom] = drawn ?? [own.left, own.top, own.right, own.bottom];
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Runs in the page: the root's first element past those clipped to nothing (a focus trap's anchor
 * its code puts beside the example paints nothing), or null.
 */
function firstPainting(): Element | null {
  for (const element of document.querySelectorAll('#root > *')) {
    const { clip, clipPath } = getComputedStyle(element);
    if (clip !== 'rect(0px, 0px, 0px, 0px)' && clipPath !== 'inset(50%)') return element;
  }
  return null;
}

/**
 * The root's first element that paints and what it draws, with the reach of its shadow; undefined
 * when it draws nothing.
 */
async function shoot(page: Page, file: string): Promise<Uint8Array | undefined> {
  const root = (await page.evaluateHandle(firstPainting)).asElement();
  const box = root === null ? null : await root.evaluate(drawnBox);
  if (root === null || box === null) return undefined;
  const reach = await root.evaluate(shadowReach, REACH_MAX);
  const size = await page.evaluate(pageSize);
  const rect = widened({ ...box, x: box.x + size.scrollX, y: box.y + size.scrollY }, reach, size);
  if (rect === undefined) return undefined;
  const [x, y, width, height] = rect;
  mkdirSync(dirname(file), { recursive: true });
  return await page.screenshot({
    path: file,
    fullPage: true,
    clip: { x, y, width, height },
    animations: 'disabled',
  });
}

export async function measurePage(
  browser: PlaywrightBrowser,
  input: Measure,
): Promise<MeasureReport> {
  let context: PlaywrightContext;
  try {
    context = await browser.newContext({
      viewport: { width: input.width, height: input.height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      // Nothing of an original may reach the network; a catalog page needs none.
      offline: true,
    });
  } catch (cause) {
    return { state: 'failed', error: firstLine(cause) };
  }
  // A page whose script never yields answers nothing: without a limit the run would wait for good.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<MeasureReport>((resolve) => {
    timer = setTimeout(() => resolve({ state: 'failed', error: SAY.late }), MEASURE_TIMEOUT_MS);
  });
  const work = measureIn(browser, context, input).catch(
    (cause: unknown): MeasureReport => ({ state: 'failed', error: firstLine(cause) }),
  );
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
    await context.close().catch(() => undefined);
  }
}

async function measureIn(
  browser: PlaywrightBrowser,
  context: PlaywrightContext,
  input: Measure,
): Promise<MeasureReport> {
  const errors: string[] = [];
  const frames: MeasuredFrame[] = [];
  // Offline, so the page may be answered from the whole disk: an original's sheets name the
  // project's files and its packages' wherever they are.
  await answerFromDisk(context, parse(input.page).root);
  const page = await context.newPage();
  page.setDefaultTimeout(PAGE_TIMEOUT_MS);
  page.on('pageerror', (error) => errors.push(error.message));
  await openPage(page, `${pageAddress(input.page)}${input.search}`);
  await page.addStyleTag({ content: FRAME });
  await page.evaluate(settle);
  await page.evaluate(fontsReady);
  const shown = await page.evaluate(rendered);
  if (shown.mark === 'failed') return { state: 'failed', error: errors[0] ?? SAY.failed };
  if (shown.count === 0) return { state: 'failed', error: errors[0] ?? SAY.empty };

  /** Puts the markup a run kept for this state under the root; false when it kept none. */
  const swap = async (state: MeasureState, control: number): Promise<boolean> => {
    const kept = input.states?.find(
      (one) => one.state === state && one.control === control && one.width === input.width,
    );
    if (kept === undefined) return false;
    await page.evaluate(swapIn, kept.html);
    await page.evaluate(standRoots);
    return true;
  };

  // Where the run kept its rest at this width, that stands from the start, before the page is
  // walked: its controls are read there, and each state swapped in comes back to it.
  await swap('rest', -1);
  await page.evaluate(standMoved);
  // Before anything is read, and before the markup at rest is kept: the inline style is markup.
  await page.evaluate(standRoots);
  await page.evaluate(dropMarks);
  await page.evaluate(walkNodes, { cap: WALK_CAP, root: 'draft' as const });
  if (!(await page.evaluate(installLayerTools))) return { state: 'failed', error: SAY.tools };
  // A state whose markup differs from rest's was set by the page's script, not by CSS (C6); so was
  // one read on the markup a run kept, and one where focus left the control it was given to (`set`).
  let atRest = '';
  const read = async (state: MeasureState, control: number, set = false): Promise<void> => {
    await page.evaluate(settle);
    const markup = await page.evaluate(rootMarkup);
    if (state === 'rest') atRest = markup;
    const raw = await page.evaluate(readLayers, {
      cap: LAYERS_NODE_CAP,
      visits: VISIT_CAP,
      textMax: LAYER_TEXT_MAX,
      svgMax: LAYER_SVG_MAX,
    });
    const placed = await page.evaluate(readPlaced, input.search === '');
    const scripted = set || markup !== atRest;
    frames.push({ state, control, facts: layerFacts(raw), ...placed, scripted });
  };
  // Motion off before anything is read, so a look is read where it ends, at rest too.
  const controls = await page.evaluate(prepareStates, {
    selector: CONTROLS,
    cap: input.controls,
    id: STYLE_ID,
  });
  await page.mouse.move(...AWAY);
  // Nothing focused as the read begins, as the reference run's walk began: focus the page's script
  // gave at its start is no state of rest.
  await page.evaluate(blurAll);
  // The shot comes before the markup at rest is kept: it hides the caret through each field's
  // inline style and takes that back, which leaves an empty style attribute in the markup.
  await page.evaluate(settle);
  const png = await shoot(page, input.shot);
  await read('rest', -1);

  for (let at = 0; at < controls; at += 1) {
    const point = await page.evaluate(aim, { at, middle: true });
    if (point !== null) {
      await page.mouse.move(point[0], point[1]);
      await page.evaluate(settle);
      if (await page.evaluate(hovered, at)) {
        const over = await swap('hover', at);
        if (over) {
          // The pointer comes back, so the browser finds what stands under it now.
          await page.mouse.move(...AWAY);
          await page.mouse.move(point[0], point[1]);
          await page.evaluate(focusMarked, FOCUS_MARK);
        }
        await read('hover', at, over);
        if (over) await page.evaluate(swapOut);
      }
      const pressed = await swap('active', at);
      // Pressed, never clicked: the pointer leaves before it is let go.
      await page.mouse.down();
      if (pressed) await page.evaluate(focusMarked, FOCUS_MARK);
      await read('active', at, pressed);
      await page.mouse.move(...AWAY);
      await page.mouse.up();
      await page.evaluate(blurAll);
      if (pressed) await page.evaluate(swapOut);
    }
    await page.keyboard.press('Shift');
    const given = await swap('focus', at);
    if (given) await page.evaluate(focusMarked, FOCUS_MARK);
    // Focus a script moved off the control is a state too, where the browser shows it.
    const own = !given && (await page.evaluate(focusControl, at));
    if (own || (await page.evaluate(focusShown))) await read('focus', at, !own);
    await page.evaluate(blurAll);
    if (given) await page.evaluate(swapOut);
  }
  await page.evaluate(endStates).catch(() => undefined);
  const unread = input.probe === undefined ? [] : await page.evaluate(unreadOf, input.probe);
  if (png === undefined) return { state: 'empty' };
  const pixels = await inBlankPage(browser, (blank) =>
    decodeIn(blank, png, 'the screenshot', errors),
  );
  if (pixels === undefined) return { state: 'failed', error: errors[0] ?? SAY.shot };
  return { state: 'measured', frames, pixels, unread };
}
