// The walk of a reference run (ADR 0129): between a starter's two halves, each example that stands
// at rest, then each one the starter opens, right after it is opened, is given what `measure` gives
// a page (`layers/playwright-measure.ts`): the same controls in the same order, each under a real
// pointer, pressed, and given focus after a real key, with motion off and the same wait; then each
// clicked on the example mounted anew; so is what hears a press or the pointer and is no control by
// its markup (`playwright-heard.ts`). After each, the example's markup is read through the starter,
// with what the action opened outside it, and a state is kept when the package's
// own code made it differ from what a page with no script shows there. The kept states stay in the
// page until the starter's `end` takes them.
//
// The functions passed to `page.evaluate` use nothing from this module: they share state through
// `window.__KITVAS_WALK__` and the states pass's `window.__KITVAS_STATES__`.

import { isRecord } from '../../../shared/index.ts';
import {
  EXAMPLE_MARK,
  FOCUS_MARK,
  OPENED_MARK,
  POINT_MARK,
  WALK_SHEET,
} from '../../domain/kit/original-page.ts';
import type { Heard, PageRun, PageStarted, ScriptedState } from '../../ports/browser.ts';
import { restartClock } from '../browser/prepare.ts';
import { finishEntrances, holdTimers, settle, timersOver } from '../browser/settle.ts';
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
import { heardIn } from './playwright-heard.ts';
import { noteOutside, OUTSIDE_MARKS } from './playwright-outside.ts';
import {
  blurWithin,
  placedIn,
  ruled,
  standFixed,
  standOut,
  type WalkWindow,
} from './playwright-walk-page.ts';

type Page = import('playwright-core').Page;

const STYLE_ID = `${WALK_SHEET}style`;
const ALONE_ID = `${WALK_SHEET}alone`;
const FLOW_ID = `${WALK_SHEET}flow`;
const AWAY: [number, number] = [-10, -10];
/** The elements of the body the examples stand in, and what opening one drew (`standOut`). */
const HOSTS = `[${EXAMPLE_MARK}], [${OPENED_MARK}]`;

/** What a function of the page answered, or its own words; `null` when the page has none. */
export type Called = { ok: true; value: unknown } | { ok: false; error: string | null };

type Example = PageStarted['walk'][number];

/** The page's list is data from a page that runs a package's code: only what holds is walked. */
const isExample = (value: unknown): value is Example =>
  isRecord(value) && typeof value.key === 'string' && typeof value.within === 'string';

/**
 * Runs in the page: an example's walk begins in this window, with what it kept in the ones before.
 * Where its code draws it at rest otherwise than its original holds it (its script set or took
 * something off since that was read: a width of its own, the focus it gave at its start), that is
 * kept as its rest here, the first window too. False when it holds no control: it stays walked, with nothing more kept. One that draws
 * nothing as its walk begins here (what it opened is gone, closed in the window before too) throws:
 * its walk failed.
 */
function beginExample({ key, selector }: { key: string; selector: string }): boolean {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  if (walk === undefined) return false;
  walk.rest = walk.run.read(key);
  if (walk.rest === '') throw new Error('the example draws nothing now');
  const kept = walk.states.get(key) ?? [];
  walk.states.set(key, kept);
  if (walk.rest !== walk.run.original(key))
    kept.push({ state: 'rest', control: -1, html: walk.rest, width: window.innerWidth });
  return document.querySelector(selector) !== null;
}

/**
 * Runs in the page: what stands under the pointer is kept for the press; true when it is the
 * example's own. The page may hold others, and what one of them opened may cover another: a
 * press there would be that one's.
 */
function reached({ within, point }: { within: string; point: [number, number] }): boolean {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  if (walk === undefined) return false;
  walk.pressed = document.elementFromPoint(point[0], point[1]);
  return walk.pressed !== null && walk.pressed.closest(within) !== null;
}

/**
 * Runs in the page: the example's markup now, with `mark` on the element of it that has focus, kept
 * as the state of `control` unless a page with no script would show the same: the markup of rest,
 * and focus where the browser alone leaves it (nowhere under a pointer, on what a press reaches, on
 * a control it is given to). What the action opened outside the example (`noteOutside`) is part of
 * its state, and kept beside its markup. The mark says `ring` where a pressed element shows a ring only focus
 * that came by script before the press gives it: a press alone shows one in a text field only. Focus
 * on an element of neither is focus nowhere. An example that
 * draws nothing now (the input closed it) is in a state like any other, kept with no markup. False
 * for that one: no control of it is left to walk. With the pointer at `point`, `under` marks what
 * stands there.
 */
function keepState({
  key,
  within,
  state,
  control,
  mark,
  point,
  under,
}: {
  key: string;
  within: string;
  state: ScriptedState['state'];
  control: number;
  mark: string;
  point: [number, number] | null;
  under: string;
}): boolean {
  const scope = window as unknown as WalkWindow;
  const walk = scope.__KITVAS_WALK__;
  const kept = walk?.states.get(key);
  if (walk === undefined || kept === undefined) return false;
  const takesFocus = (one: Element): boolean =>
    (one instanceof HTMLElement || one instanceof SVGElement) &&
    (one.tabIndex >= 0 || one.hasAttribute('tabindex')) &&
    !one.matches(':disabled');
  let alone: Element | null = null;
  if (state === 'focus') {
    const given = scope.__KITVAS_STATES__?.controls[control];
    if (given !== undefined && takesFocus(given)) alone = given;
  }
  const pressed = state === 'active' || state === 'click';
  if (pressed) {
    // A press gives focus to the nearest element around it that takes it.
    alone = walk.pressed;
    while (alone !== null && !takesFocus(alone)) alone = alone.parentElement;
    if (alone?.closest(within) === null) alone = null;
  }
  const read = (): Pick<ScriptedState, 'html' | 'outside'> => {
    const opened = scope.__KITVAS_OUTSIDE__?.opened() ?? [];
    const outside = opened.map((one) => walk.run.markup(one)).join('');
    scope.__KITVAS_OUTSIDE__?.unmark();
    const html = walk.run.read(key);
    return outside === '' ? { html } : { html, outside };
  };
  const active = document.activeElement;
  const typed = 'input:not([type="radio"], [type="checkbox"]), textarea, [contenteditable="true"]';
  const ring = pressed && active?.matches(`:focus-visible:not(${typed})`) === true;
  active?.setAttribute(mark, ring ? 'ring' : '');
  let now = read();
  const inside = active !== null && active.closest(within) !== null;
  const held = inside || now.outside?.includes(` ${mark}="`) === true ? active : null;
  const same = now.outside === undefined && now.html.replace(` ${mark}=""`, () => '') === walk.rest;
  if (held === alone && same) {
    active?.removeAttribute(mark);
    return true;
  }
  const over = point === null ? null : document.elementFromPoint(point[0], point[1]);
  if (point !== null && over !== null && over.closest(within) !== null) {
    const { left, top } = over.getBoundingClientRect();
    over.setAttribute(under, `${point[0] - left} ${point[1] - top}`);
    now = read();
    over.removeAttribute(under);
  }
  active?.removeAttribute(mark);
  const { on } = walk.heard.get(key)?.find((one) => one.control === control) ?? {};
  kept.push({ state, control, ...(on && { on }), ...now, width: window.innerWidth });
  return now.html !== '';
}

/** Runs in the page: the example was not walked to its end, so nothing is said of it. */
function dropExample(key: string): void {
  (window as unknown as WalkWindow).__KITVAS_WALK__?.states.delete(key);
}

/** Runs in the page: its next frame, by which its listeners heard of a new window size (`timersOver`: and answered). */
function nextFrame(): Promise<number> {
  return new Promise((done) => requestAnimationFrame(done));
}

/** Runs in the page: the example mounted anew is at rest as it stands: an id its code counts is another. */
function restAgain(key: string): void {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  if (walk !== undefined) walk.rest = walk.run.read(key);
}

/** Runs in the page: the started run mounts the example anew, as it stood at rest. */
function againIn(key: string): void | Promise<void> {
  return (window as unknown as WalkWindow).__KITVAS_WALK__?.run.again(key);
}

/**
 * Runs in the page: the started run opens its next example and answers it as one to walk; null once
 * none is left.
 */
async function openIn(): Promise<unknown> {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  return walk === undefined ? null : await walk.run.open();
}

/** Runs in the page: the started run's `end`, given the states the walk kept. */
export async function endIn(): Promise<Called> {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  if (walk === undefined) return { ok: false, error: null };
  try {
    return { ok: true, value: await walk.run.end(Object.fromEntries(walk.states)) };
  } catch (cause) {
    return { ok: false, error: cause instanceof Error ? cause.message : String(cause) };
  }
}

/** The example as it stands once the page has settled, kept as a state (`keepState`). */
async function keep(
  page: Page,
  { key, within }: Example,
  one: Pick<ScriptedState, 'state' | 'control'> & { point: [number, number] | null },
): Promise<boolean> {
  await page.evaluate(settle);
  return page.evaluate(keepState, { key, within, ...one, mark: FOCUS_MARK, under: POINT_MARK });
}

/**
 * One control as `measure` visits it: under the pointer, pressed (not clicked: the pointer leaves
 * before it is let go), then given focus after a key when it is a control by its markup (its number
 * is under `cap`). False when the example draws nothing by then.
 * One the pointer cannot reach here throws: the example's walk failed.
 */
async function walkControl(
  page: Page,
  example: Example,
  [at, cap]: [number, number],
): Promise<boolean> {
  const { within } = example;
  const point = await page.evaluate(aim, { at, middle: true });
  await page.evaluate(noteOutside, { own: HOSTS, ...OUTSIDE_MARKS });
  if (point !== null) {
    await page.mouse.move(point[0], point[1]);
    await page.evaluate(timersOver);
    await page.evaluate(settle);
    if (!(await page.evaluate(reached, { within, point })))
      throw new Error('the pointer cannot reach the control');
    if (await page.evaluate(hovered, at))
      await keep(page, example, { state: 'hover', control: at, point });
    await page.evaluate(holdTimers, true);
    await page.mouse.down();
    await page.evaluate(timersOver);
    await keep(page, example, { state: 'active', control: at, point });
    // Left and let go off the page, the press is no drag and no click: what its code moves stays in
    // its place, and what it closes on a click outside it stays open.
    await page.evaluate(holdPointer, true);
    await page.mouse.move(...AWAY);
    await page.mouse.up();
    await page.evaluate(holdPointer, false);
    await page.evaluate(holdTimers, false);
    await page.evaluate(blurAll);
    // What the blur closes finishes later: focus is given on what it ended in.
    await page.evaluate(timersOver);
    await page.evaluate(settle);
  }
  if (at >= cap) return true;
  await page.keyboard.press('Shift');
  await page.evaluate(focusControl, at);
  await page.evaluate(timersOver);
  const drawn = await keep(page, example, { state: 'focus', control: at, point: null });
  await page.evaluate(blurAll);
  await page.evaluate(timersOver);
  return drawn;
}

/** The elements an example's markup is read from, and what they hold, that are controls. */
const controlsOf = (within: string): string =>
  `:is(${within}):is(${CONTROLS}), :is(${within}) :is(${CONTROLS})`;

/**
 * The tools a control is visited by, over the page as the example stands in it now, each of `heard`
 * among them: their numbers.
 */
async function prepareControls(
  page: Page,
  { within }: Example,
  cap: number,
  heard: Heard[],
): Promise<number[]> {
  // What the walk of its nodes answers is not needed here.
  const walked = await page.evaluateHandle(walkNodes, {
    cap: Number.MAX_SAFE_INTEGER,
    root: 'page' as const,
  });
  await walked.dispose();
  return page.evaluate(prepareStates, {
    selector: controlsOf(within),
    cap,
    id: STYLE_ID,
    motion: MOTION_OFF,
    heard,
    within,
  });
}

/**
 * What examples mounted anew do as they enter, such as take focus or ask for their data, is over
 * before one is walked.
 */
async function entered(page: Page): Promise<void> {
  await page.evaluate(finishEntrances);
  await page.evaluate(timersOver, 1000);
  await page.evaluate(settle);
}

/** What an example's walk visited, for its clicks: its controls, and those heard of beside them. */
type Visited = { controls: number[]; heard: Heard[] };

/**
 * Each of the example's `controls` clicked with the real pointer, each time on the example
 * mounted anew, so what a click opened or changed is gone before the next: one its code leaves in
 * the page is none the next one opened (`noteOutside`). One the pointer cannot reach is not clicked.
 */
async function clickControls(
  page: Page,
  example: Example,
  { controls, heard }: Visited,
  cap: number,
): Promise<void> {
  const { key, within } = example;
  for (const at of controls) {
    await page.mouse.move(...AWAY);
    await page.evaluate(endStates);
    await page.evaluate(againIn, key);
    await entered(page);
    await page.evaluate(blurWithin, within);
    await page.evaluate(settle);
    await prepareControls(page, example, cap, heard);
    await page.evaluate(restAgain, key);
    const point = await page.evaluate(aim, { at, middle: true });
    if (point === null) continue;
    await page.evaluate(noteOutside, { own: HOSTS, ...OUTSIDE_MARKS });
    await page.evaluate(restartClock);
    await page.mouse.move(point[0], point[1]);
    await page.evaluate(timersOver);
    await page.evaluate(settle);
    if (!(await page.evaluate(reached, { within, point }))) continue;
    await page.mouse.down();
    await page.mouse.up();
    await page.evaluate(timersOver, 600);
    await keep(page, example, { state: 'click', control: at, point });
  }
  await page.mouse.move(...AWAY);
  await page.evaluate(endStates);
  await page.evaluate(againIn, key);
}

/**
 * `work` with the example alone in the page, as on the judge's page: what its code draws by where it
 * lies is drawn where it lies there, no other example, nor what one opened, covers it, and nothing
 * else of the page takes the pointer (what a code drew around what it opened, as a backdrop, stays
 * in place over the page's flow).
 */
async function alone<Result>(
  page: Page,
  { key, within }: Example,
  work: () => Promise<Result>,
): Promise<Result> {
  const others = (mark: string): string => `[${mark}]:not([${mark}="${key}"])`;
  const own = `[${EXAMPLE_MARK}="${key}"], [${OPENED_MARK}="${key}"]`;
  const rule = [
    `body > ${others(EXAMPLE_MARK)}, ${others(OPENED_MARK)} { display: none !important; }`,
    `body *:not(${own}, :is(${own}) *) { pointer-events: none !important; }`,
  ].join('\n');
  await page.evaluate(ruled, { id: ALONE_ID, rule });
  try {
    // What opening drew stands in the page's flow as the judge's page holds it, not in the pane its
    // code drew it in, at the pane's size.
    await page.evaluate(standOut, `[${OPENED_MARK}="${key}"]`);
    await page.evaluate(standFixed, { within, id: FLOW_ID });
    return await work();
  } finally {
    await page.mouse.move(...AWAY).catch(() => undefined);
    await page.evaluate(endStates).catch(() => undefined);
    await page.evaluate(standOut, null).catch(() => undefined);
    for (const id of [FLOW_ID, ALONE_ID])
      await page.evaluate(ruled, { id, rule: null }).catch(() => undefined);
  }
}

/**
 * One example, its controls kept as `measure` keeps a page's, and what it visited. Once an input
 * took it off the page its walk is at its end.
 */
function walkExample(page: Page, example: Example, cap: number, atRest: boolean): Promise<Visited> {
  const { key, within } = example;
  return alone(page, example, async () => {
    // What its code placed by the room it had among the others is placed anew where it stands alone.
    if (atRest && (await page.evaluate(placedIn, within))) {
      await page.evaluate(againIn, key);
      await entered(page);
    }
    // Moved, an element starts its entrance again: that is put at its end, as it stood before.
    await page.evaluate(finishEntrances);
    // Nothing of it has focus as its walk begins, as on the judge's page: focus that opening gave
    // it is no part of its states. Focus left on what opened it stays, as its code may need it
    // there to stay open. Its code has answered the window it is walked in.
    await page.evaluate(blurWithin, within);
    await page.evaluate(settle);
    const heard = await page.evaluate(heardIn, { key, within, selector: CONTROLS, from: cap });
    const holds = await page.evaluate(beginExample, { key, selector: controlsOf(within) });
    if (!holds && heard.length === 0) return { controls: [], heard };
    const controls = await prepareControls(page, example, cap, heard);
    for (const at of controls)
      if (!(await walkControl(page, example, [at, cap]))) return { controls: [], heard };
    return { controls, heard };
  });
}

/**
 * Walks each of `examples` (what the started run answered as its `walk`), in order, in each of
 * `windows`; then has the started run open its examples one at a time, and walks each right after
 * it is opened, in each window too, before the next is opened. Each window after the first walks
 * the examples that stand at rest mounted anew; one opened stays open. In the first window each
 * control of an example that stands at rest is also clicked, once all of them have been walked: a
 * package may hear a click anywhere on the page, and close what another example shows. All for at most `ms`: once it is
 * over the openings go on and nothing more is walked. The page's window is as it was at each
 * opening and at the end. An example the time did not reach, one whose control the pointer cannot
 * reach, and one whose walk failed in any window (one opened that an input closed in the window
 * before) are left unwalked: nothing is said of them. One an input closes is walked up to there.
 */
export async function walkStates(
  page: Page,
  examples: unknown,
  { controls, ms, windows }: NonNullable<PageRun['walk']>,
): Promise<void> {
  const until = Date.now() + ms;
  const before = page.viewportSize();
  const dropped = new Set<string>();
  const inWindows = async (some: Example[], atRest: boolean): Promise<void> => {
    for (const [at, size] of windows.entries()) {
      await page.setViewportSize(size);
      // Each window after the first walks the examples as they stood at rest, mounted anew in it, as
      // the judge's page of each window begins anew: what a press left in the one before is gone.
      if (atRest && at > 0) {
        await page.evaluate(nextFrame);
        await page.evaluate(timersOver);
        for (const { key } of some) await page.evaluate(againIn, key).catch(() => undefined);
        await entered(page);
      }
      const visited = new Map<Example, Visited>();
      for (const example of some) {
        if (dropped.has(example.key)) continue;
        // One the time does not reach here is dropped, as one whose walk failed: what an earlier
        // window kept of it would stand for every window.
        const done =
          Date.now() <= until
            ? await walkExample(page, example, controls, atRest).catch(() => undefined)
            : undefined;
        if (done !== undefined) {
          visited.set(example, done);
          continue;
        }
        dropped.add(example.key);
        await page.evaluate(dropExample, example.key).catch(() => undefined);
      }
      if (!atRest || at > 0) continue;
      for (const [example, held] of visited) {
        if (held.controls.length === 0 || Date.now() > until) continue;
        // A click that fails is no state, and the example keeps the ones it has.
        await alone(page, example, () => clickControls(page, example, held, controls)).catch(
          () => undefined,
        );
      }
    }
    if (before !== null) await page.setViewportSize(before);
  };
  await inWindows(Array.isArray(examples) ? examples.filter(isExample) : [], true);
  for (;;) {
    const opened: unknown = await page.evaluate(openIn);
    // Data from a page that runs a package's code: null, or anything else that names no example,
    // ends the openings.
    if (!isRecord(opened)) return;
    if (isExample(opened) && Date.now() <= until) await inWindows([opened], false);
  }
}
