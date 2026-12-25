// The walk of a reference run (ADR 0129): between a starter's two halves, each example that stands
// at rest, then each one the starter opens, right after it is opened, is given what `measure` gives
// a page (`layers/playwright-measure.ts`): the same controls in the same order, each under a real
// pointer, pressed, and given focus after a real key, with motion off and the same wait. After
// each, the example's markup is read through the starter, and a state is kept when the package's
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
} from '../../domain/kit/original-page.ts';
import type { PageRun, PageStarted, ScriptedState } from '../../ports/browser.ts';
import { finishEntrances, holdTimers, settle, timersOver } from '../browser/settle.ts';
import { walkNodes } from '../facts/playwright-facts-walk.ts';
import {
  aim,
  blurAll,
  CONTROLS,
  endStates,
  focusControl,
  hovered,
  MOTION_OFF,
  prepareStates,
  type StatesWindow,
} from '../facts/playwright-states.ts';

type Page = import('playwright-core').Page;

const STYLE_ID = 'kitvas-walk-style';
const ALONE_ID = 'kitvas-walk-alone';
const FLOW_ID = 'kitvas-walk-flow';
const AWAY: [number, number] = [-10, -10];

/** What a function of the page answered, or its own words; `null` when the page has none. */
export type Called = { ok: true; value: unknown } | { ok: false; error: string | null };

type WalkStore = {
  run: PageStarted;
  /** The states kept, by example key; an example the walk did not finish has no entry. */
  states: Map<string, ScriptedState[]>;
  /** The markup of the example being walked, as it stood before its walk. */
  rest: string;
  /** What stands under the pointer before a press. */
  pressed: Element | null;
  /** Stops a click the walk does not make (`holdClicks`). */
  hold: (event: Event) => void;
  /** What `standOut` moved, with where it stood. */
  moved: { node: Element; parent: ParentNode; next: ChildNode | null }[];
};

export type WalkWindow = StatesWindow & { __KITVAS_WALK__?: WalkStore | undefined };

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
 * example's own. The page holds every example, and what one of them opened may cover another: a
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
 * a control it is given to). The mark says `ring` where a pressed element shows a ring only focus
 * that came by script before the press gives it: a press alone shows one in a text field only. Focus on another example's element is focus nowhere. An example that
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
  if (state === 'active') {
    // A press gives focus to the nearest element around it that takes it.
    alone = walk.pressed;
    while (alone !== null && !takesFocus(alone)) alone = alone.parentElement;
    if (alone?.closest(within) === null) alone = null;
  }
  const active = document.activeElement;
  const held = active !== null && active.closest(within) !== null ? active : null;
  const ring =
    state === 'active' &&
    held?.matches(':focus-visible:not(input, textarea, [contenteditable="true"])') === true;
  held?.setAttribute(mark, ring ? 'ring' : '');
  let html = walk.run.read(key);
  if (held === alone && !ring && html.replace(` ${mark}=""`, () => '') === walk.rest) {
    held?.removeAttribute(mark);
    return true;
  }
  const over = point === null ? null : document.elementFromPoint(point[0], point[1]);
  if (point !== null && over !== null && over.closest(within) !== null) {
    const { left, top } = over.getBoundingClientRect();
    over.setAttribute(under, `${point[0] - left} ${point[1] - top}`);
    html = walk.run.read(key);
    over.removeAttribute(under);
  }
  held?.removeAttribute(mark);
  kept.push({ state, control, html, width: window.innerWidth });
  return html !== '';
}

/** Runs in the page: the example was not walked to its end, so nothing is said of it. */
function dropExample(key: string): void {
  (window as unknown as WalkWindow).__KITVAS_WALK__?.states.delete(key);
}

/** Runs in the page: its next frame, by which its listeners heard of a new window size (`timersOver`: and answered). */
function nextFrame(): Promise<number> {
  return new Promise((done) => requestAnimationFrame(done));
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

/**
 * One control as `measure` visits it: under the pointer, pressed (never clicked: the pointer leaves
 * before it is let go), then given focus after a key. False when the example draws nothing by then.
 * One the pointer cannot reach here throws: the example's walk failed.
 */
async function walkControl(page: Page, { key, within }: Example, at: number): Promise<boolean> {
  const keep = async (
    state: ScriptedState['state'],
    point: [number, number] | null = null,
  ): Promise<boolean> => {
    await page.evaluate(settle);
    const marks = { mark: FOCUS_MARK, under: POINT_MARK };
    return page.evaluate(keepState, { key, within, state, control: at, point, ...marks });
  };
  const point = await page.evaluate(aim, { at, middle: true });
  if (point !== null) {
    await page.mouse.move(point[0], point[1]);
    await page.evaluate(timersOver);
    await page.evaluate(settle);
    if (!(await page.evaluate(reached, { within, point })))
      throw new Error('the pointer cannot reach the control');
    if (await page.evaluate(hovered, at)) await keep('hover', point);
    await page.evaluate(holdTimers, true);
    await page.mouse.down();
    await page.evaluate(timersOver);
    await keep('active', point);
    await page.mouse.move(...AWAY);
    // Let go off the page, the press is no click: what its code closes on a click outside it
    // stays open.
    await page.evaluate(holdClicks, true);
    await page.mouse.up();
    await page.evaluate(holdClicks, false);
    await page.evaluate(holdTimers, false);
    await page.evaluate(blurAll);
    // What the blur closes finishes later: focus is given on what it ended in.
    await page.evaluate(timersOver);
    await page.evaluate(settle);
  }
  await page.keyboard.press('Shift');
  await page.evaluate(focusControl, at);
  await page.evaluate(timersOver);
  const drawn = await keep('focus');
  await page.evaluate(blurAll);
  await page.evaluate(timersOver);
  return drawn;
}

/** Runs in the page: no click reaches the page's code while `on`. */
function holdClicks(on: boolean): void {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  if (walk === undefined) return;
  for (const name of ['click', 'auxclick']) {
    if (on) window.addEventListener(name, walk.hold, true);
    else window.removeEventListener(name, walk.hold, true);
  }
}

/**
 * Runs in the page: the elements `opened` names stand at the end of the page, in its flow, out of
 * what their code drew them in (a pane, or a layer above the page that no style takes them out of).
 */
function standOut(opened: string): void {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  if (walk === undefined) return;
  for (const node of document.querySelectorAll(opened)) {
    const { parentNode: parent, nextSibling: next } = node;
    if (parent === null) continue;
    walk.moved.push({ node, parent, next });
    document.body.append(node);
  }
}

/** Runs in the page: what `standOut` moved stands back where it stood. */
function standBack(): void {
  const walk = (window as unknown as WalkWindow).__KITVAS_WALK__;
  for (const { node, parent, next } of walk?.moved.splice(0) ?? []) {
    parent.insertBefore(node, next?.parentNode === parent ? next : null);
  }
}

/**
 * Runs in the page: where the one root of the example (`standRoots` of the judge's page) is fixed to
 * the window, it stands in the page's flow, as the judge's page stands it, by a rule under `id`: its
 * markup says nothing of it. One the flow gives no area keeps its fixed place.
 */
function standFixed({ within, id }: { within: string; id: string }): void {
  const sized = (one: Element): boolean => {
    const box = one.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  const rootsIn = (some: Element[]): Element[] =>
    some.flatMap((one) =>
      getComputedStyle(one).display === 'contents' || !sized(one)
        ? rootsIn([...one.children])
        : [one],
    );
  const [own, ...others] = rootsIn([...document.querySelectorAll(within)]);
  if (own === undefined || others.length > 0) return;
  if (getComputedStyle(own).position !== 'fixed') return;
  let path = '';
  for (let at = own; at.parentElement !== null && !at.matches(within); at = at.parentElement)
    path = ` > :nth-child(${[...at.parentElement.children].indexOf(at) + 1})${path}`;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = `:is(${within})${path} { position: relative !important; inset: auto !important; }`;
  document.head.append(style);
  if (!sized(own)) style.remove();
}

/** Runs in the page: no element of the example `within` names has focus. */
function blurWithin(within: string): void {
  const active = document.activeElement;
  if (
    (active instanceof HTMLElement || active instanceof SVGElement) &&
    active.closest(within) !== null
  )
    active.blur();
}

/** Runs in the page: the rule `rule` holds in the page under `id`, or none when it is null. */
function ruled({ id, rule }: { id: string; rule: string | null }): void {
  document.getElementById(id)?.remove();
  if (rule === null) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = rule;
  document.head.append(style);
}

/**
 * One example, its controls kept as `measure` keeps a page's. Once an input took it off the page
 * its walk is at its end.
 */
async function walkExample(page: Page, example: Example, cap: number): Promise<void> {
  const { key, within } = example;
  // The elements the example's markup is read from, and what they hold.
  const selector = `:is(${within}):is(${CONTROLS}), :is(${within}) :is(${CONTROLS})`;
  // Alone in the page while it is walked, as on the judge's page: what its code draws by where it
  // lies is drawn where it lies there, no other example, nor what one opened, covers it, and
  // nothing else of the page takes the pointer (what a code drew around what it opened, as a
  // backdrop, stays in place over the page's flow).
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
    // Moved, an element starts its entrance again: that is put at its end, as it stood before.
    await page.evaluate(finishEntrances);
    // Nothing of it has focus as its walk begins, as on the judge's page: focus that opening gave
    // it is no part of its states. Focus left on what opened it stays, as its code may need it
    // there to stay open. Its code has answered the window it is walked in.
    await page.evaluate(blurWithin, within);
    await page.evaluate(settle);
    if (!(await page.evaluate(beginExample, { key, selector }))) return;
    // The tools `prepareStates` keeps a control by, over the page as the example stands in it now;
    // what the walk of its nodes answers is not needed here.
    const walked = await page.evaluateHandle(walkNodes, {
      cap: Number.MAX_SAFE_INTEGER,
      root: 'page' as const,
    });
    await walked.dispose();
    const count = await page.evaluate(prepareStates, {
      selector,
      cap,
      id: STYLE_ID,
      motion: MOTION_OFF,
    });
    for (let at = 0; at < count; at += 1) {
      if (!(await walkControl(page, example, at))) return;
    }
  } finally {
    await page.mouse.move(...AWAY).catch(() => undefined);
    await page.evaluate(endStates).catch(() => undefined);
    await page.evaluate(standBack).catch(() => undefined);
    for (const id of [FLOW_ID, ALONE_ID])
      await page.evaluate(ruled, { id, rule: null }).catch(() => undefined);
  }
}

/**
 * Walks each of `examples` (what the started run answered as its `walk`), in order, in each of
 * `windows`; then has the started run open its examples one at a time, and walks each right after
 * it is opened, in each window too, before the next is opened. Each window after the first walks
 * the examples that stand at rest mounted anew; one opened stays open. All for at most `ms`: once it is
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
        // What they do as they enter, such as take focus or ask for their data, is over before the
        // first is walked.
        await page.evaluate(finishEntrances);
        await page.evaluate(timersOver, 1000);
        await page.evaluate(settle);
      }
      for (const example of some) {
        if (dropped.has(example.key)) continue;
        // One the time does not reach here is dropped, as one whose walk failed: what an earlier
        // window kept of it would stand for every window.
        const done =
          Date.now() <= until &&
          (await walkExample(page, example, controls).then(
            () => true,
            () => false,
          ));
        if (done) continue;
        dropped.add(example.key);
        await page.evaluate(dropExample, example.key).catch(() => undefined);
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
