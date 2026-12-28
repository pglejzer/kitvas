// `original` of `kit verify` (ADR 0093): one page (a catalog example, or the original kitvas drew
// from a project's code) opened offline at its page address, walked for its layers at rest and with each
// control under a real pointer, with keyboard focus and pressed, and shot at rest. The page tools
// are the ones the checks and the hand-off use: the facts walk, the states pass, the layer walk.
// A root fixed to the window stands in the page first, and a state the page's script set (its
// markup changed, or focus given to the control is on another element) is marked `scripted`. For an
// original a run of its package walked (ADR 0129), a state the run kept is read on the markup it
// kept, put under the root for that read, with focus on the element it marks. Its copy is clicked
// where the run kept a click, and what an action opens outside the copy's root is read with it
// (`reference/playwright-outside.ts`). What runs in the page is in `playwright-measure-page.ts`.

import { mkdirSync } from 'node:fs';
import { dirname, parse } from 'node:path';
import { ownPath, pageAddress } from '../../../shared/index.ts';
import {
  FOCUS_MARK,
  OUTSIDE_MARK,
  POINT_MARK,
  pinnedFrame,
} from '../../domain/kit/original-page.ts';
import { openLayers } from '../../domain/kit/top-layer.ts';
import { layerFacts } from '../../domain/page/layer-parse.ts';
import { LAYER_SVG_MAX, LAYER_TEXT_MAX, LAYERS_NODE_CAP } from '../../domain/page/layers.ts';
import type { Measure, MeasuredFrame, MeasureReport, MeasureState } from '../../ports/browser.ts';
import { openPage, routeFromDisk } from '../browser/disk-pages.ts';
import type { KeptPages } from '../browser/kept-pages.ts';
import { readNamedClasses } from '../browser/playwright-lacking.ts';
import {
  fixedClock,
  holdResize,
  prepare,
  quietResize,
  restartClock,
  stayOnPage,
} from '../browser/prepare.ts';
import { cancelEndless, holdTimers, settle, timersOver } from '../browser/settle.ts';
import { STILL } from '../browser/still.ts';
import { walkNodes } from '../facts/playwright-facts-walk.ts';
import {
  aim,
  blurAll,
  CONTROLS,
  endStates,
  focusControl,
  holdPointer,
  hovered,
  MOTION_OFF,
  prepareStates,
} from '../facts/playwright-states.ts';
import { decodeIn, firstLine } from '../images/playwright-images.ts';
import { pageSize, REACH_MAX, shadowReach, widened } from '../images/playwright-reach.ts';
import {
  noteOutside,
  OUTSIDE_MARKS,
  opensOutside,
  outsideBack,
  standOutside,
} from '../reference/playwright-outside.ts';
import { installLayerTools } from './playwright-layers-text.ts';
import { readLayers } from './playwright-layers-walk.ts';
import {
  drawnBox,
  dropMarks,
  firstPainting,
  focusMarked,
  focusShown,
  fontsReady,
  hasExtent,
  markedPoint,
  readPlaced,
  rendered,
  rootMarkup,
  scrollSwapped,
  scrolls,
  standMoved,
  standRoots,
  swapIn,
  swapOut,
  unreadOf,
  unscroll,
} from './playwright-measure-page.ts';

type PlaywrightBrowser = import('playwright-core').Browser;
type Page = import('playwright-core').Page;

/** As a visit waits for one page. */
const PAGE_TIMEOUT_MS = 15_000;
/** A page a part holds only to hear its size has heard it by the read, and no original holds one. */
const NO_BLANK = 'object[data="about:blank"]{display:none!important}';
/** A whole measure: the load, the shot and a few controls take seconds. */
export const MEASURE_TIMEOUT_MS = 60_000;
/** Elements the facts walk indexes: an example is far smaller. */
const WALK_CAP = LAYERS_NODE_CAP;
const VISIT_CAP = LAYERS_NODE_CAP * 20;
const STYLE_ID = 'kitvas-measure-style';
const AWAY: [number, number] = [-10, -10];

/**
 * Both pages stand in one frame: every element around the root, and the root. What an example's code
 * moved out beside the root, and `standMoved` left there, is in no original: it is cut away, so it
 * covers nothing and the pointer passes through it, and its code still finds it where it put it.
 * Every element of it: one with `display: contents` has no box to cut its children with. What an
 * action opened outside the example lets the pointer through too where it stands under the root, on
 * both pages, as it does in the run.
 */
const FRAME = `${pinnedFrame(':has(#root), #root', 'body:has(#root)')}
body > :not(:has(#root), #root), body > :not(:has(#root), #root) * { clip-path: inset(100%) !important; }
[${OUTSIDE_MARK}], [${OUTSIDE_MARK}] * { pointer-events: none !important; }`;

const SAY = {
  empty: 'the page rendered nothing',
  failed: 'the example failed to render',
  tools: 'the page tools could not be set up',
  shot: 'the page could not be shot',
  late: `the page did not answer within ${MEASURE_TIMEOUT_MS / 1000} s`,
};

/** The picture of an element with a box in one dimension only: nothing to see. */
const NO_PICTURE = { width: 0, height: 0, data: new Uint8Array() };

/**
 * The root's first element that paints and what it draws, with the reach of its shadow; undefined
 * when it draws nothing.
 */
async function shoot(page: Page, file: string): Promise<Uint8Array | undefined> {
  const root = (await page.evaluateHandle(firstPainting)).asElement();
  const box = root === null ? null : await root.evaluate(drawnBox);
  if (root === null || box === null) return undefined;
  const reach = await root.evaluate(shadowReach, REACH_MAX);
  // The page has room all round the widened box, so the page's own edge never cuts a shadow: the
  // content moves by the reach at the start edges, and the page reaches as far as the box and its
  // reach at the end edges (the frame sheet's `min-height: 0 !important` gives way to an inline
  // one). The room is for the page only: `#root` keeps the width it was measured at, so a copy's
  // script sees no wider example. All is taken back after the shot.
  const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  const rootStyle = await page.evaluate(
    ([left, top, width, height]) => {
      const example = document.getElementById('root') as HTMLElement;
      const before = example.getAttribute('style');
      // Read before the page is widened.
      example.style.setProperty('width', getComputedStyle(example).width, 'important');
      const style = document.documentElement.style;
      style.setProperty('translate', `${left}px ${top}px`, 'important');
      style.setProperty('min-width', `${width}px`, 'important');
      style.setProperty('min-height', `${height}px`, 'important');
      return before;
    },
    [
      reach.left,
      reach.top,
      Math.ceil(scroll.x + box.x + box.width + reach.left + reach.right),
      Math.ceil(scroll.y + box.y + box.height + reach.top + reach.bottom),
    ],
  );
  try {
    const size = await page.evaluate(pageSize);
    const moved = {
      ...box,
      x: box.x + size.scrollX + reach.left,
      y: box.y + size.scrollY + reach.top,
    };
    const rect = widened(moved, reach, size);
    if (rect === undefined) return undefined;
    const [x, y, width, height] = rect;
    mkdirSync(dirname(ownPath(file)), { recursive: true });
    // A picture of the full page resizes the window for a moment: code that closes what is open on
    // a resize hears none of it.
    await page.evaluate(holdResize, true);
    return await page.screenshot({
      path: file,
      fullPage: true,
      clip: { x, y, width, height },
      animations: 'disabled',
      style: STILL,
    });
  } finally {
    await page.evaluate((before) => {
      for (const name of ['translate', 'min-width', 'min-height']) {
        document.documentElement.style.removeProperty(name);
      }
      const example = document.getElementById('root') as HTMLElement;
      if (before === null) example.removeAttribute('style');
      else example.setAttribute('style', before);
    }, rootStyle);
    // The page hears of the window's size back at its next frame.
    await page.evaluate(settle, true);
    await page.evaluate(holdResize, false);
  }
}

export async function measurePage(
  browser: PlaywrightBrowser,
  kept: KeptPages,
  input: Measure,
): Promise<MeasureReport> {
  // Offline, so the page may be answered from the whole disk: an original's sheets name the
  // project's files and its packages' wherever they are.
  const root = parse(input.page).root;
  const open = async (): Promise<Page> => {
    const context = await browser.newContext({
      viewport: { width: input.width, height: input.height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      // Nothing of an original may reach the network; a catalog page needs none.
      offline: true,
    });
    await prepare(context);
    await context.addInitScript(fixedClock);
    await context.addInitScript(stayOnPage);
    await context.addInitScript(quietResize);
    await routeFromDisk(context, root);
    return context.newPage();
  };
  // A page whose script never yields answers nothing: without a limit the run would wait for good.
  // Its report is a failed one, so its context is closed and never cleaned.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<MeasureReport>((resolve) => {
    timer = setTimeout(() => resolve({ state: 'failed', error: SAY.late }), MEASURE_TIMEOUT_MS);
  });
  try {
    return await kept.use(
      root,
      open,
      (page) =>
        Promise.race([
          measureIn(page, input).catch(
            (cause: unknown): MeasureReport => ({ state: 'failed', error: firstLine(cause) }),
          ),
          late,
        ]),
      (report) => report.state !== 'failed',
    );
  } catch (cause) {
    return { state: 'failed', error: firstLine(cause) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The markup under the root is no longer rest's, read without the classes no sheet names: a copy is
 * made without them, so one an original's code sets is no state of it.
 */
async function leftRest(page: Page, atRest: string): Promise<boolean> {
  const markup = await page.evaluate(rootMarkup);
  if (markup === atRest) return false;
  const named = new Set(await page.evaluate(readNamedClasses));
  const [now, before] = [markup, atRest].map((text) =>
    text.replace(/ class="([^"]*)"/g, (_, all: string) => {
      const kept = all.split(/\s+/).filter((name) => named.has(name));
      return kept.length === 0 ? '' : ` class="${kept.join(' ')}"`;
    }),
  );
  return now !== before;
}

async function measureIn(page: Page, input: Measure): Promise<MeasureReport> {
  const errors: string[] = [];
  const frames: MeasuredFrame[] = [];
  await page.setViewportSize({ width: input.width, height: input.height });
  page.setDefaultTimeout(PAGE_TIMEOUT_MS);
  page.on('pageerror', (error) => errors.push(error.message));
  // Heard here, a file field that is clicked opens no window of the system.
  page.on('filechooser', () => undefined);

  /** Puts the markup a run kept for this state under the root; false when it kept none. */
  const swap = async (state: MeasureState, control: number): Promise<boolean> => {
    const kept = input.states?.find(
      (one) => one.state === state && one.control === control && one.width === input.width,
    );
    if (kept === undefined) return false;
    await page.evaluate(swapIn, kept.html);
    await page.evaluate(openLayers);
    await page.evaluate(standRoots);
    await page.evaluate(scrollSwapped);
    return true;
  };

  const swapBack = async (): Promise<void> => {
    await page.evaluate(swapOut);
    await page.evaluate(openLayers);
  };

  /** Loads the page and stands it at rest, to be read: the numbers of its controls, or why it failed. */
  const enter = async (): Promise<number[] | string> => {
    await openPage(page, `${pageAddress(input.page)}${input.search}`);
    await page.addStyleTag({ content: FRAME });
    await page.evaluate(openLayers);
    await page.evaluate(timersOver, 1000);
    await page.evaluate(settle, true);
    await page.evaluate(fontsReady);
    // Before the root is counted: what the page's code moved out of it stands back in it.
    await page.evaluate(standMoved);
    const shown = await page.evaluate(rendered);
    if (shown.mark === 'failed') return errors[0] ?? SAY.failed;
    if (shown.count === 0) return errors[0] ?? SAY.empty;
    // Where the run kept its rest at this width, that stands from the start, before the page is
    // walked: its controls are read there, and each state swapped in comes back to it.
    await swap('rest', -1);
    await page.evaluate(standMoved);
    // Before anything is read, and before the markup at rest is kept: the inline style is markup.
    await page.evaluate(standRoots);
    await page.evaluate(dropMarks);
    await page.evaluate(walkNodes, { cap: WALK_CAP, root: 'draft' as const });
    if (!(await page.evaluate(installLayerTools))) return SAY.tools;
    // Motion off before anything is read, so a look is read where it ends, at rest too.
    const numbers = await page.evaluate(prepareStates, {
      selector: CONTROLS,
      cap: input.controls,
      id: STYLE_ID,
      motion: `${MOTION_OFF}${NO_BLANK}`,
      heard: input.heard,
      within: '#root > *',
    });
    await page.evaluate(cancelEndless);
    await page.mouse.move(...AWAY);
    // Nothing focused as the read begins, as the reference run's walk began: focus the page's script
    // gave at its start is no state of rest.
    await page.evaluate(blurAll);
    await page.evaluate(settle, true);
    return numbers;
  };
  // A state whose markup differs from rest's was set by the page's script, not by CSS (C6); so was
  // one read on the markup a run kept, and one where focus left the control it was given to (`set`).
  let atRest = '';
  const read = async (state: MeasureState, control: number, set = false): Promise<void> => {
    await page.evaluate(settle, true);
    // Its script may have started again what the pointer held.
    await page.evaluate(cancelEndless);
    // What the example's code moved out to the page since (an overlay's mask on its animation's
    // start, on a timer or on focus) is read where the example stands, as at rest.
    await page.evaluate(standMoved);
    await page.evaluate(standRoots);
    // What it opened outside the root is read there too, and carries element ids as the rest did.
    if (await page.evaluate(standOutside)) await page.evaluate(dropMarks);
    const markup = await page.evaluate(rootMarkup);
    if (state === 'rest') atRest = markup;
    const raw = await page.evaluate(readLayers, {
      cap: LAYERS_NODE_CAP,
      visits: VISIT_CAP,
      textMax: LAYER_TEXT_MAX,
      svgMax: LAYER_SVG_MAX,
    });
    const placed = await page.evaluate(readPlaced, input.search === '');
    await page.evaluate(outsideBack);
    const scripted = set || markup !== atRest;
    frames.push({ state, control, facts: layerFacts(raw), ...placed, scripted });
  };
  const controls = await enter();
  if (typeof controls === 'string') return { state: 'failed', error: controls };
  // The shot comes before the markup at rest is kept: it hides the caret through each field's
  // inline style and takes that back, which leaves an empty style attribute in the markup.
  const png = await shoot(page, input.shot);
  await read('rest', -1);

  // A copy held to an original its package's run walked: what an action opens outside the root is
  // read with it. No other original could hold it.
  const walked = input.clicks !== undefined;
  const note = { own: '#root, :has(#root)', ...OUTSIDE_MARKS };
  for (const at of controls) {
    const point = await page.evaluate(aim, { at, middle: true });
    if (walked) await page.evaluate(noteOutside, note);
    if (point !== null) {
      await page.mouse.move(point[0], point[1]);
      await page.evaluate(timersOver);
      await page.evaluate(settle, true);
      if (await page.evaluate(hovered, at)) {
        const over = await swap('hover', at);
        if (over) {
          // The pointer comes back, so the browser finds what stands under it now.
          await page.mouse.move(...AWAY);
          await page.mouse.move(...((await page.evaluate(markedPoint, POINT_MARK)) ?? point));
          await page.evaluate(focusMarked, { mark: FOCUS_MARK, press: false });
        }
        await read('hover', at, over);
        if (over) await swapBack();
      }
      const pressed = await swap('active', at);
      const before = await page.evaluateHandle(scrolls);
      // Pressed, never clicked: the pointer leaves before it is let go. A press gives focus too.
      await page.evaluate(holdTimers, true);
      if (pressed) {
        await page.mouse.move(...((await page.evaluate(markedPoint, POINT_MARK)) ?? point));
        await page.evaluate(focusMarked, { mark: FOCUS_MARK, press: true });
      }
      await page.mouse.down();
      await page.evaluate(timersOver);
      await page.evaluate(unscroll, before);
      await read('active', at, pressed);
      // Left and let go off the page, the press is no drag and no click, as in the run.
      await page.evaluate(holdPointer, true);
      await page.mouse.move(...AWAY);
      await page.mouse.up();
      await page.evaluate(holdPointer, false);
      await page.evaluate(holdTimers, false);
      await page.evaluate(blurAll);
      // What the blur closes finishes later: focus is given on what it ended in.
      await page.evaluate(timersOver);
      await page.evaluate(settle, true);
      if (pressed) await swapBack();
    }
    // What is no control by its markup takes no focus.
    if (at >= input.controls) continue;
    await page.keyboard.press('Shift');
    const given = await swap('focus', at);
    const before = await page.evaluateHandle(scrolls);
    if (given) await page.evaluate(focusMarked, { mark: FOCUS_MARK, press: false });
    const own = !given && (await page.evaluate(focusControl, at));
    await page.evaluate(unscroll, before);
    await page.evaluate(timersOver);
    // The package's code took the example off the page or hid it whole.
    const gone = !(await page.evaluate(hasExtent));
    // Focus a script moved off the control, or hid it with, is a state too, where the browser shows
    // it or the markup is no longer rest's: the rule by which a run keeps its states.
    const changed =
      (own || !gone) && ((await leftRest(page, atRest)) || (await page.evaluate(opensOutside)));
    if (changed || (await page.evaluate(focusShown))) await read('focus', at, !own);
    await page.evaluate(blurAll);
    await page.evaluate(timersOver);
    if (given) await swapBack();
    // No control is left, as on its copy's page.
    if (given && gone) break;
  }

  // Where the run kept a click of an original: its markup has no code to hear one, so its control is
  // pressed for the focus a press gives, and let go off the page.
  for (const { state, control, width } of input.states ?? []) {
    if (state !== 'click' || width !== input.width) continue;
    const point = await page.evaluate(aim, { at: control, middle: true });
    if (point === null) continue;
    await swap('click', control);
    const there = (await page.evaluate(markedPoint, POINT_MARK)) ?? point;
    await page.mouse.move(...there);
    await page.evaluate(focusMarked, { mark: FOCUS_MARK, press: true });
    await page.mouse.down();
    await page.mouse.move(...AWAY);
    await page.mouse.up();
    await page.mouse.move(...there);
    await read('click', control, true);
    await page.mouse.move(...AWAY);
    await page.evaluate(blurAll);
    await swapBack();
  }
  // A click may change a page for good: each is made on the copy's page loaded anew.
  for (const at of input.clicks ?? []) {
    const count = await enter();
    if (typeof count === 'string') return { state: 'failed', error: count };
    const point = await page.evaluate(aim, { at, middle: true });
    if (point === null) continue;
    await page.evaluate(noteOutside, note);
    await page.evaluate(restartClock);
    await page.mouse.move(...point);
    await page.evaluate(timersOver);
    await page.evaluate(settle, true);
    await page.mouse.down();
    await page.mouse.up();
    await page.evaluate(timersOver, 600);
    await read('click', at);
    // The next page loads with no pointer over it.
    await page.mouse.move(...AWAY);
  }
  await page.evaluate(endStates).catch(() => undefined);
  const unread = input.probe === undefined ? [] : await page.evaluate(unreadOf, input.probe);
  if (png === undefined) {
    // An element with a width or a height only is walked, and has no picture to hold.
    if (!(await page.evaluate(hasExtent))) return { state: 'empty' };
    return { state: 'measured', frames, pixels: NO_PICTURE, unread };
  }
  // In the page just measured, after everything else was read from it.
  const pixels = await decodeIn(page, png, 'the screenshot', errors);
  if (pixels === undefined) return { state: 'failed', error: errors[0] ?? SAY.shot };
  return { state: 'measured', frames, pixels, unread };
}
