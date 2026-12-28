// The `press` pass of a visit (ADR 0085): uses the page's own controls and reads what that did.
// A button is pressed as a mouse presses it (pointer and mouse down and up, then the click: Radix
// triggers open on the pointer going down), as is one toggle of a group of toggles, tabs or
// radios, and a details' summary; a select outside
// a form gets another value, a search field gets text. Links, submit and reset buttons inside a form,
// selects inside a form and a control of the current page (`aria-current`) are never used. A
// `MutationObserver` on the body tells where the page changed: inside the control's own scope (the
// control, the group's parent, a summary's details) is `own`; anywhere else, a dialog, a new
// address, a scroll of the page or focus that moved out of the scope is `page`; nothing is `none`.
// A modal dialog, a menu or a listbox that a use opened is read at its middle for what is painted
// on top (`covered`), then closed with Escape, as a person closes it, before the next use: the page
// behind it takes no input. A use that starts to leave the page ends the pass (`pressLeft`): the
// visit owns its state, and loading the page again would double its time.
// After each use that changed something it reads where the text stands (`playwright-spacing.ts`,
// the text blocks of one layer as one group) and keeps the pairs that newly overlap (`overlapping`).
// At each read a layer is what scrolls together: a fixed or sticky element, a scroller, the page.
// Text a use creates has no node, so only text shown before the uses is measured.
// It runs last in a visit: using the controls changes the page for good.
//
// The functions passed to `page.evaluate` use nothing from this module: they share state through
// `window.__KITVAS_PRESS__` and the walk's `window.__KITVAS_TOOLS__`.

import { type PageFacts, PRESS_CONTROL_CAP, type PressRead } from '../../domain/page/facts.ts';
import { settle } from '../browser/settle.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';
import {
  newProblems,
  readSpacing,
  type SpacingInput,
  type SpacingRead,
  spacingInput,
} from './playwright-spacing.ts';
import { describeControl } from './playwright-states.ts';

type Page = import('playwright-core').Page;

/** What Playwright waits for a control to be ready before it gives up on it. */
const USE_TIMEOUT_MS = 2000;
/** The text typed into a search field. */
const TYPED = 'zz';

type Watch = {
  /** `leaving`: a navigation to another document started. */
  flags: { own: boolean; outside: boolean; leaving: boolean };
  before: Element | null;
  href: string;
  /** Where the page was scrolled to when the watch started. */
  scroll: { x: number; y: number };
  observer: MutationObserver;
  onLeave: (event: NavigateEvent) => void;
};
type PressStore = {
  targets: { element: Element; scope: Element }[];
  watch: Watch | null;
  /** The layers shown at the last look, so a look after a use finds the ones it opened. */
  layers: Element[];
};
type PressWindow = FactsWindow & { __KITVAS_PRESS__?: PressStore | undefined };
type Listed = { kind: PressRead['kind']; at: number };
type Seen = { own: boolean; outside: boolean; moved: boolean; address: boolean; scrolled: boolean };
/**
 * What the pass keeps across uses: the dialogs seen, the control of the use in progress, and where
 * the text stood at the last read (`last`), as the text blocks `input` name, by the layers then.
 */
type UseState = {
  dialogs: number;
  using: { node: number; name: string } | null;
  input: SpacingInput;
  last: SpacingRead | null;
};

/**
 * Runs in the page: the controls to use, in document order and at most `cap`, kept for the next
 * calls by their place in the list.
 */
export function listPress(cap: number): Listed[] {
  const scope = window as unknown as PressWindow;
  const tools = scope.__KITVAS_TOOLS__;
  if (tools === undefined) throw new Error('the press pass needs the facts walk');
  // A control of the page the person is on changes nothing by design.
  const current = (element: Element): boolean => {
    const value = element.getAttribute('aria-current');
    return value !== null && value !== 'false';
  };
  const usable = (element: Element): boolean =>
    tools.index(element) !== -1 &&
    !tools.hidden(element) &&
    !element.matches(':disabled, [aria-disabled="true"]') &&
    !current(element);
  const isOn = (element: Element): boolean =>
    ['aria-pressed', 'aria-selected', 'aria-checked'].some(
      (key) => element.getAttribute(key) === 'true',
    );
  type Candidate = { kind: PressRead['kind']; element: Element; scope: Element };
  const found: Candidate[] = [];

  // Choices: two or more toggles, tabs, radios or switches of one kind with one parent.
  const groups = new Map<Element, Map<string, Element[]>>();
  const members = Array.from(
    document.querySelectorAll(
      'button[aria-pressed], [role="button"][aria-pressed], [role="tab"], [role="radio"], [role="switch"]',
    ),
  ).filter(usable);
  for (const member of members) {
    const parent = member.parentElement;
    if (parent === null) continue;
    const role = member.getAttribute('role');
    const kind = role === 'tab' || role === 'radio' || role === 'switch' ? role : 'pressed';
    const byKind = groups.get(parent) ?? new Map<string, Element[]>();
    byKind.set(kind, [...(byKind.get(kind) ?? []), member]);
    groups.set(parent, byKind);
  }
  const inChoice = new Set<Element>();
  for (const [parent, byKind] of groups) {
    for (const list of byKind.values()) {
      if (list.length < 2) continue;
      for (const member of list) inChoice.add(member);
      const off = list.find((member) => !isOn(member));
      if (off !== undefined) found.push({ kind: 'choice', element: off, scope: parent });
    }
  }

  const buttons = 'button, [role="button"], details > summary:first-of-type';
  for (const element of Array.from(document.querySelectorAll(buttons))) {
    if (inChoice.has(element) || !usable(element)) continue;
    const submits =
      element instanceof HTMLButtonElement &&
      element.form !== null &&
      (element.type === 'submit' || element.type === 'reset');
    // A summary opens its own details: the `open` it sets is the details'.
    const own = element.matches('summary') ? (element.parentElement ?? element) : element;
    if (!submits) found.push({ kind: 'button', element, scope: own });
  }
  for (const element of Array.from(document.querySelectorAll('select'))) {
    if (!(element instanceof HTMLSelectElement) || element.form !== null || !usable(element))
      continue;
    if (Array.from(element.options).filter((option) => !option.disabled).length >= 2) {
      found.push({ kind: 'select', element, scope: element });
    }
  }
  const typed = [
    'input[type="search"]',
    '[role="searchbox"]',
    '[role="search"] input[type="text"]',
    '[role="search"] input:not([type])',
    'search input[type="text"]',
    'search input:not([type])',
  ].join(', ');
  for (const element of Array.from(document.querySelectorAll(typed))) {
    if (!usable(element) || (element instanceof HTMLInputElement && element.readOnly)) continue;
    found.push({ kind: 'search', element, scope: element });
  }

  const once = new Set<Element>();
  const ordered = found
    .filter((one) => !once.has(one.element) && once.add(one.element))
    .sort((a, b) =>
      a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    .slice(0, cap);
  scope.__KITVAS_PRESS__ = {
    targets: ordered.map((one) => ({ element: one.element, scope: one.scope })),
    watch: null,
    layers: [],
  };
  return ordered.map((one, at) => ({ kind: one.kind, at }));
}

/** Runs in the page: the control at this place in the list, unless a use took or disabled it. */
export function pressTarget(at: number): Element | undefined {
  const element = (window as unknown as PressWindow).__KITVAS_PRESS__?.targets[at]?.element;
  if (!element?.isConnected || element.matches(':disabled, [aria-disabled="true"]')) return;
  return element;
}

/** Runs in the page: a list is kept, so the page is still the one the controls were listed on. */
export function hasPressList(): boolean {
  return (window as unknown as PressWindow).__KITVAS_PRESS__ !== undefined;
}

/** Runs in the page: the first enabled option of the select that is not the chosen one; -1 for none. */
export function otherOption(at: number): number {
  const element = (window as unknown as PressWindow).__KITVAS_PRESS__?.targets[at]?.element;
  if (!(element instanceof HTMLSelectElement)) return -1;
  return Array.from(element.options).findIndex(
    (option, place) => !option.disabled && place !== element.selectedIndex,
  );
}

/**
 * Runs in the page: the layers that take the page's input (dialogs, native modal or by role, menus
 * and listboxes: a menu or select keeps the page behind it from the pointer while it is open) shown
 * now and not at the last look, and whether one of them is painted under something else at its
 * middle, which is brought into the window first. One that lets the pointer through is never hit.
 */
export function openLayers(): { opened: number; covered: boolean } {
  const store = (window as unknown as PressWindow).__KITVAS_PRESS__;
  const layers = document.querySelectorAll(
    'dialog:modal, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
  );
  const shown = [...layers].filter((layer) => layer.getClientRects().length > 0);
  const known = store?.layers ?? [];
  const opened = shown.filter((layer) => !known.includes(layer));
  if (store !== undefined) store.layers = shown;
  const middle = (layer: Element): [number, number] => {
    const box = layer.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  };
  const inWindow = ([x, y]: [number, number]): boolean =>
    x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight;
  const covered = opened.some((layer) => {
    if (!inWindow(middle(layer))) {
      layer.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }
    const [x, y] = middle(layer);
    const top = document.elementFromPoint(x, y);
    return top !== null && !layer.contains(top) && getComputedStyle(layer).pointerEvents !== 'none';
  });
  return { opened: opened.length, covered };
}

/**
 * Runs in the page: the control scrolled into view when it is not, at once. A smooth scroll would
 * still move when the watch starts, and waiting for the control to hold still is slow on a busy
 * machine.
 */
export function bringIntoView(element: Element): void {
  element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
}

/**
 * Runs in the page: presses the control as a mouse does, the pointer and the mouse going down and
 * up at its middle, then the click. Radix menu and select triggers open on the pointer going down
 * and never on a bare click event. The `reveal` pass presses its openers with it too.
 */
export function pressAsMouse(element: Element): void {
  const box = element.getBoundingClientRect();
  const middle = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
  const base = { bubbles: true, cancelable: true, composed: true, button: 0, ...middle };
  const pointer = { ...base, pointerId: 1, pointerType: 'mouse', isPrimary: true };
  element.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, buttons: 1 }));
  element.dispatchEvent(new MouseEvent('mousedown', { ...base, buttons: 1 }));
  if (element instanceof HTMLElement) element.focus({ preventScroll: true });
  element.dispatchEvent(new PointerEvent('pointerup', { ...pointer, buttons: 0 }));
  element.dispatchEvent(new MouseEvent('mouseup', { ...base, buttons: 0 }));
  if (element instanceof HTMLElement) element.click();
  else element.dispatchEvent(new MouseEvent('click', { ...base, buttons: 0 }));
}

/**
 * Runs in the page: waits until the page stops scrolling, at most about four seconds. A smooth
 * scroll that the last use started still moves when the next use begins, and its watch would take
 * it for that use's doing. A page at rest costs three frames. A page seen moving is followed to
 * its end: a long smooth scroll lasts more than a second, and its last frames move a pixel every
 * few frames, so it must hold still for longer before it counts as stopped.
 */
export async function scrollRest(): Promise<void> {
  let last = `${window.scrollX},${window.scrollY}`;
  let still = 0;
  let needed = 3;
  for (let frames = 0; frames < 240 && still < needed; frames += 1) {
    await new Promise((done) => requestAnimationFrame(done));
    const now = `${window.scrollX},${window.scrollY}`;
    if (now === last) {
      still += 1;
    } else {
      still = 0;
      needed = 8;
    }
    last = now;
  }
}

/** Runs in the page: starts to watch the body for changes made from now on. */
export function startWatch(at: number): void {
  const store = (window as unknown as PressWindow).__KITVAS_PRESS__;
  const target = store?.targets[at];
  if (store === undefined || target === undefined) return;
  const flags = { own: false, outside: false, leaving: false };
  // A navigation to another document, also one a visit stops, which `beforeunload` never hears.
  const onLeave = (event: NavigateEvent): void => {
    if (!event.destination.sameDocument) flags.leaving = true;
  };
  navigation.addEventListener('navigate', onLeave);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (target.scope.contains(record.target)) flags.own = true;
      else flags.outside = true;
    }
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  store.watch = {
    flags,
    before: document.activeElement,
    href: location.href,
    scroll: { x: window.scrollX, y: window.scrollY },
    observer,
    onLeave,
  };
}

/**
 * Runs in the page: what changed since `startWatch`; the watch is over. A scroll that eases in
 * has barely moved the page after the two frames of `settle`, so a use that showed nothing else
 * gets a few frames more to move it. A use that started to leave the page changed its address,
 * and drops the list, which ends the pass.
 */
export async function readWatch(at: number): Promise<Seen> {
  const store = (window as unknown as PressWindow).__KITVAS_PRESS__;
  const watch = store?.watch;
  const target = store?.targets[at];
  if (store === undefined || watch === null || watch === undefined || target === undefined) {
    return { own: false, outside: false, moved: false, address: false, scrolled: false };
  }
  const take = (): void => {
    for (const record of watch.observer.takeRecords()) {
      if (target.scope.contains(record.target)) watch.flags.own = true;
      else watch.flags.outside = true;
    }
  };
  const scrolled = (): boolean =>
    window.scrollX !== watch.scroll.x || window.scrollY !== watch.scroll.y;
  const left = (): boolean => watch.flags.leaving || location.href !== watch.href;
  const quiet = (): boolean => !watch.flags.own && !watch.flags.outside && !left() && !scrolled();
  take();
  for (let frames = 6; frames > 0 && quiet(); frames -= 1) {
    await new Promise((done) => requestAnimationFrame(done));
    take();
  }
  watch.observer.disconnect();
  navigation.removeEventListener('navigate', watch.onLeave);
  store.watch = null;
  if (watch.flags.leaving) (window as unknown as PressWindow).__KITVAS_PRESS__ = undefined;
  const active = document.activeElement;
  return {
    own: watch.flags.own,
    outside: watch.flags.outside,
    moved:
      active !== null &&
      active !== watch.before &&
      active !== document.body &&
      !target.scope.contains(active),
    address: left(),
    scrolled: scrolled(),
  };
}

/** Runs in the page: the list and any watch dropped. */
export function endPress(): void {
  const scope = window as unknown as PressWindow;
  const watch = scope.__KITVAS_PRESS__?.watch;
  watch?.observer.disconnect();
  if (watch) navigation.removeEventListener('navigate', watch.onLeave);
  scope.__KITVAS_PRESS__ = undefined;
}

/** What one use did, from what the page saw and the dialogs that opened. */
export function effectOf(seen: Seen, dialogs: number): PressRead['effect'] {
  if (seen.outside || seen.moved || seen.address || seen.scrolled || dialogs > 0) return 'page';
  return seen.own ? 'own' : 'none';
}

/**
 * Uses one control and gives what it did; null when it could not be used. The control is named in
 * `state.using` before it is used, so a use that leaves the page with it is still told.
 */
async function pressOne(
  page: Page,
  { kind, at }: Listed,
  state: UseState,
): Promise<PressRead | null> {
  state.using = null;
  const handle = await page.evaluateHandle(pressTarget, at);
  const element = handle.asElement();
  if (element === null) return null;
  try {
    const node = await element.evaluate(
      (target) => (window as unknown as FactsWindow).__KITVAS_TOOLS__?.index(target) ?? -1,
    );
    const { name } = await element.evaluate(describeControl);
    state.using = { node, name };
    // What is shown before the use is no layer it opened; the look may scroll, so it comes first.
    await page.evaluate(openLayers);
    // The last use may have started a smooth scroll that still runs: the control is brought into view
    // only once the page stands where that scroll leads.
    await page.evaluate(scrollRest);
    await element.evaluate(bringIntoView);
    const opened = state.dialogs;
    await page.evaluate(scrollRest);
    await page.evaluate(startWatch, at);
    try {
      if (kind === 'select') {
        const index = await page.evaluate(otherOption, at);
        if (index === -1) return null;
        await element.selectOption({ index }, { timeout: USE_TIMEOUT_MS });
      } else if (kind === 'search') {
        await element.fill(TYPED, { timeout: USE_TIMEOUT_MS });
      } else {
        await element.evaluate(pressAsMouse);
      }
      await page.evaluate(settle);
    } catch (error) {
      await page.evaluate(readWatch, at).catch(() => undefined);
      throw error;
    }
    const seen = await page.evaluate(readWatch, at);
    const layers = await page.evaluate(openLayers);
    if (layers.opened > 0) {
      await page.keyboard.press('Escape');
      await page.evaluate(settle);
    }
    const effect = effectOf(seen, state.dialogs - opened);
    // Where text stands is read after the layers are closed, and a failed read costs this use's pairs only.
    let overlapping: PressRead['overlapping'] = [];
    if (effect !== 'none') {
      const now = await readByLayer(page, state.input).catch(() => null);
      if (now !== null && state.last !== null)
        overlapping = newProblems(state.last, now).overlapping;
      state.last = now;
    }
    return { node, kind, name, effect, covered: layers.covered, overlapping };
  } finally {
    await handle.dispose().catch(() => undefined);
  }
}

/**
 * Runs in the page: each block's `parent` set to its layer as the page stands now, itself or the
 * nearest ancestor that is fixed, sticky or scrolls; -1 for the page. A number holds for one read.
 */
function byLayer({ blocks, ...rest }: SpacingInput): SpacingInput {
  const nodes = (window as unknown as FactsWindow).__KITVAS_NODES__ ?? [];
  const layers = new Map<Element, number>();
  const layerOf = (element: Element | null | undefined): number => {
    if (!element) return -1;
    const { position, overflowX, overflowY } = getComputedStyle(element);
    if (!/fixed|sticky/.test(position) && !/auto|scroll/.test(overflowX + overflowY))
      return layerOf(element.parentElement);
    return layers.get(element) ?? layers.set(element, layers.size).size - 1;
  };
  return { blocks: blocks.map(({ node }) => ({ node, parent: layerOf(nodes[node]) })), ...rest };
}

// Reaching a control often scrolls, and text of two layers then moves apart with no use to blame:
// a block is compared with the blocks of its own layer, whatever their parent, as each stands now.
async function readByLayer(page: Page, input: SpacingInput): Promise<SpacingRead> {
  return page.evaluate(readSpacing, await page.evaluate(byLayer, input));
}

/**
 * What using each control did, last in a visit; the page stays as the uses left it. A use that
 * left the page ends the pass, with the control and how many after it were not used.
 */
export async function pressPass(
  page: Page,
  facts: PageFacts,
): Promise<Pick<PageFacts, 'press' | 'pressLeft'>> {
  const press: PressRead[] = [];
  let pressLeft: PageFacts['pressLeft'] = null;
  const input = spacingInput(facts);
  const state: UseState = {
    dialogs: 0,
    using: null,
    input,
    last: await readByLayer(page, input).catch(() => null),
  };
  const onDialog = (dialog: import('playwright-core').Dialog): void => {
    state.dialogs += 1;
    dialog.dismiss().catch(() => undefined);
  };
  page.on('dialog', onDialog);
  try {
    const listed = await page.evaluate(listPress, PRESS_CONTROL_CAP);
    for (const [place, item] of listed.entries()) {
      try {
        const read = await pressOne(page, item, state);
        if (read !== null) press.push(read);
      } catch {
        // A use that threw is skipped.
      }
      // A page that navigated away, or started to, has lost the list.
      if (!(await page.evaluate(hasPressList).catch(() => false))) {
        const unused = listed.length - place - 1;
        if (state.using !== null && unused > 0) pressLeft = { ...state.using, unused };
        break;
      }
    }
  } finally {
    page.off('dialog', onDialog);
    await page.evaluate(endPress).catch(() => undefined);
  }
  return { press, pressLeft };
}
