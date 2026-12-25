// The browser half of the carry sweep (`scripts/carry-sweep.ts`): a built draft's page and one
// thing of its board opened from disk in a headless browser, in one state of the draft, as the
// checks open a page, and read: the tags and text of what they draw, the text of each element by
// its id, and the errors.

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MAX_REACH } from '../../client/channel/protocol.ts';
import { copyReads } from '../../client/channel/read-guards.ts';
import { around, chainOf, idAt, MARKED } from '../../client/frame/drag/page-read.ts';
import {
  addRead,
  fiberOf,
  outermost,
  propsOf,
  readAround,
  readCopy,
  readValue,
} from '../../client/frame/edit/copy-reads.ts';
import { READ_BOUNDS } from '../../client/frame/edit/items.ts';
import { outermostOf, roomOf } from '../../client/frame/page/canvas.ts';
import { drawnBy, HELD_MARK } from '../../client/frame/page/thing.ts';
import { CANDIDATES } from '../../src/checks/adapters/browser/playwright-browser.ts';
import { type CopyRead, defaultDepRoots, loadDep, readText } from '../../src/shared/index.ts';

type Playwright = typeof import('playwright-core');
export type Browser = import('playwright-core').Browser;
type Page = import('playwright-core').Page;

const TIMEOUT_MS = 15_000;
/** The width the studio's cards show a page at, as `CARD` of the sweep's steps. */
const VIEWPORT = { width: 1280, height: 900 };

/** What a page draws in `#root`, and what went wrong while it loaded. */
export type Drawn = {
  /** The tag of each element, in document order: a multiset of what is drawn. */
  tags: string[];
  text: string;
  /** The text of the first element that carries each element id (`data-ks`). */
  texts: Record<string, string>;
  /** How many elements carry each element id: a helper drawn three times carries its ids thrice. */
  counts: Record<string, number>;
  /** How wide the first element of each id has the ancestors its thing stands it in (`roomOf`). */
  rooms: Record<string, number>;
  /** The ids whose first element takes no room on the page: a closed panel, a hidden step. */
  hidden: string[];
  errors: string[];
};

/** A thing drawn alone, as a frame of the board draws it. */
export type DrawnThing = Drawn & {
  /** `<html data-thing>`: `shown`, `missing`, `threw` once its render threw, or null when the page never said. */
  mark: string | null;
  /** The thing root's box; null when it is not on the page. */
  box: { width: number; height: number } | null;
  /** The carried element's own box (the root's first child): a hidden text has one, a root may not. */
  own: { width: number; height: number } | null;
  /** The tags inside the root, without the root. */
  held: string[];
  /** The screenshot of the root, when it has a box. */
  shot: string | null;
};

/** A headless system Chrome or Edge, else the Chromium of playwright-core; undefined for none. */
export async function openBrowser(): Promise<Browser | undefined> {
  const { chromium } = await loadDep<Playwright>('playwright-core', defaultDepRoots());
  for (const { channel } of CANDIDATES) {
    try {
      return await chromium.launch(channel ? { channel, headless: true } : { headless: true });
    } catch {
      // Not on this machine: try the next one.
    }
  }
  return undefined;
}

type Root = Omit<Drawn, 'errors'>;

/** Runs in the page (`ROOT_READ`): what `#root` draws, and each element id's first text. */
function readRoot(): Root {
  const root = document.getElementById('root');
  const texts: Record<string, string> = {};
  const counts: Record<string, number> = {};
  const rooms: Record<string, number> = {};
  const hidden: string[] = [];
  for (const element of document.querySelectorAll('[data-ks]')) {
    const id = element.getAttribute('data-ks') ?? '';
    if (!(id in texts)) texts[id] = element.textContent ?? '';
    counts[id] = (counts[id] ?? 0) + 1;
    if (id in rooms) continue;
    rooms[id] = roomOf(element);
    const { width, height } = element.getBoundingClientRect();
    if (width <= 0 || height <= 0) hidden.push(id);
  }
  if (root === null) return { tags: [], text: '', texts, counts, rooms, hidden };
  const tags = [...root.querySelectorAll('*')].map((element) => element.localName);
  return { tags, text: root.textContent ?? '', texts, counts, rooms, hidden };
}

/** `readRoot` with the frame's own functions it calls, as written. */
const ROOT_READ = [
  '(() => {',
  `const MARKED = ${JSON.stringify(MARKED)};`,
  `const around = ${String(around)};`,
  `const idAt = ${String(idAt)};`,
  ...[chainOf, outermostOf, roomOf, readRoot].map(String),
  'return readRoot();',
  '})()',
].join('\n');

/** Runs in the page: the body as a frame of the board sets it (`client/frame/page/thing.ts`). */
function styleBody(input: { box: number; reach: number }): void {
  document.documentElement.style.setProperty('overflow', 'hidden');
  const body = document.body.style;
  body.setProperty('box-sizing', 'content-box');
  body.setProperty('margin', '0');
  body.setProperty('padding', `${input.reach}px`);
  body.setProperty('width', `${input.box}px`);
}

/**
 * Runs in the page: the thing's mark, its root's box, the box of the element it holds (the node
 * the frame marked, `held` its selector, else the root's first child), and the tags of what it
 * holds (that node and what is inside it, else everything inside the root).
 */
function readHeld(input: {
  root: string;
  held: string | undefined;
}): Pick<DrawnThing, 'mark' | 'box' | 'own' | 'held'> {
  const mark = document.documentElement.dataset.thing ?? null;
  const found = document.querySelector(`[data-ks="${input.root}"]`);
  if (found === null) return { mark, box: null, own: null, held: [] };
  const rect = found.getBoundingClientRect();
  const kept = input.held === undefined ? null : document.querySelector(input.held);
  const first = (
    input.held === undefined ? found.firstElementChild : kept
  )?.getBoundingClientRect();
  const own = first ? { width: first.width, height: first.height } : null;
  const tags =
    input.held === undefined
      ? [...found.querySelectorAll('*')]
      : kept === null
        ? []
        : [kept, ...kept.querySelectorAll('*')];
  const held = tags.map((one) => one.localName);
  return { mark, box: { width: rect.width, height: rect.height }, own, held };
}

/** Runs in the page: the draft has rendered, or the thing's page has said what it drew. */
function rendered(): boolean {
  return (
    document.documentElement.dataset.thing !== undefined ||
    (document.getElementById('root')?.childElementCount ?? 0) > 0
  );
}

/** The first line of an error, for one line of the report. */
const firstLine = (cause: unknown): string =>
  (cause instanceof Error ? cause.message : String(cause)).split('\n')[0] ?? '';

/** A page of its own at the cards' width, the address opened, and its errors kept in `errors`. */
async function visit<T>(
  browser: Browser,
  address: string,
  errors: string[],
  read: (page: Page) => Promise<T>,
): Promise<T | undefined> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(TIMEOUT_MS);
    page.on('pageerror', (error) => errors.push(`page error: ${firstLine(error)}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console error: ${firstLine(message.text())}`);
    });
    await page.goto(address, { waitUntil: 'load' });
    await page.waitForFunction(rendered, undefined, { timeout: TIMEOUT_MS });
    return await read(page);
  } catch (cause) {
    errors.push(firstLine(cause));
    return undefined;
  } finally {
    await context.close().catch(() => undefined);
  }
}

/** The built page (`BuildReport.path`) as the draft draws it in `state`. */
export async function readPage(browser: Browser, html: string, state: string): Promise<Drawn> {
  const errors: string[] = [];
  const address = `${pathToFileURL(html).href}?state=${encodeURIComponent(state)}`;
  const read = await visit(browser, address, errors, (page) => page.evaluate<Root>(ROOT_READ));
  return { tags: [], text: '', texts: {}, counts: {}, rooms: {}, hidden: [], ...read, errors };
}

/**
 * By element id, the values its first copy and its ancestors had in `state`, as the frame reads
 * the pressed copy for a carry: its readers (`client/frame/edit/copy-reads.ts`) run in the page as
 * written, with the bounds the frame gives them, and each answer is checked as the page checks a
 * carry.
 */
export async function readCopies(
  browser: Browser,
  html: string,
  state: string,
): Promise<Map<string, CopyRead[]>> {
  const address = `${pathToFileURL(html).href}?state=${encodeURIComponent(state)}`;
  // A pattern's text is its literal: the bounds are written into the script as they are.
  const bounds = Object.entries(READ_BOUNDS).map(([name, value]) => `${name}: ${String(value)}`);
  const script = [
    '(() => {',
    ...[fiberOf, propsOf, outermost, readValue, addRead, readCopy, readAround, readText].map(
      String,
    ),
    `const bounds = { ${bounds.join(', ')} };`,
    'const read = new Map();',
    `for (const copy of document.querySelectorAll(${JSON.stringify(MARKED)})) {`,
    "  const id = copy.getAttribute('data-ks');",
    '  if (read.has(id)) continue;',
    // As `readsOf` sends them: the copy's own reads, then its ancestors' in what is left.
    '  const own = readCopy(copy, bounds);',
    '  const left = { ...bounds, reads: bounds.reads - own.length, text: bounds.text - readText(own) };',
    '  read.set(id, [...own, ...readAround(copy, left)]);',
    '}',
    'return [...read];',
    '})()',
  ].join('\n');
  const read = await visit(browser, address, [], (page) =>
    page.evaluate<[string, unknown][]>(script),
  );
  return new Map((read ?? []).map(([id, reads]) => [id, copyReads(reads) ?? []]));
}

/**
 * One thing of the board alone in `state`, `box` wide, the root its component returns (`root`, an
 * element id read from the structure) shot into `shot`.
 */
export async function readThing(
  browser: Browser,
  html: string,
  input: { name: string; box: number; root: string; held?: string; state: string; shot: string },
): Promise<DrawnThing> {
  const { name, box, root, held, state, shot } = input;
  // As the studio asks for it (`thingAddress`): with `held`, the frame shows that element alone.
  const stood = held === undefined ? '' : `&held=${encodeURIComponent(held)}`;
  const asked = `thing=${encodeURIComponent(name)}&box=${box}${stood}&state=${encodeURIComponent(state)}`;
  const address = `${pathToFileURL(html).href}?${asked}`;
  // Not framed, the page runs no frame: the node is marked as the frame marks it, by its own
  // lookup (`drawnBy`) handed to the page as written.
  const marked = `[${HELD_MARK}]`;
  const marks = [
    '(() => {',
    ...[fiberOf, propsOf, drawnBy].map(String),
    `drawnBy(${JSON.stringify(held)})?.setAttribute(${JSON.stringify(HELD_MARK)}, '');`,
    '})()',
  ].join('\n');
  const errors: string[] = [];
  const read = await visit(browser, address, errors, async (page) => {
    await page.evaluate(styleBody, { box, reach: MAX_REACH });
    if (held !== undefined) await page.evaluate(marks);
    const drawn = await page.evaluate<Root>(ROOT_READ);
    const kept = await page.evaluate(readHeld, {
      root,
      held: held === undefined ? undefined : marked,
    });
    let taken: string | null = null;
    const seen = held === undefined ? kept.box : kept.own;
    if (seen !== null && seen.width > 0 && seen.height > 0) {
      mkdirSync(dirname(shot), { recursive: true });
      const at = page.locator(held === undefined ? `[data-ks="${root}"]` : marked);
      await at.screenshot({ path: shot, animations: 'disabled' });
      taken = shot;
    }
    return { ...drawn, ...kept, shot: taken };
  });
  const none = {
    tags: [],
    text: '',
    texts: {},
    counts: {},
    rooms: {},
    hidden: [],
    mark: null,
    box: null,
    own: null,
    held: [],
    shot: null,
  };
  return { ...none, ...read, errors };
}
