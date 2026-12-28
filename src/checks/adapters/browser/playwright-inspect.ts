// `BrowserSession.inspect`: a catalog example's page opened for what `kit verify` and the trial of
// `kit compile` ask of it (its element ids, their tags and the tags inside them, React's contexts,
// classes, whether it shows anything and its text, variables, fonts and base). The
// pages are kept between examples of one build. A warm look (`Inspect.warm`) loads the build's page
// once per build name, under a key of its own, and draws each example in it through the page's
// `__KITVAS_DRAW__` instead of opening its address; the same read follows, without the base.

import {
  CLASS_PROBE,
  OPTION_PARAM,
  PAGE_ORIGIN,
  pageAddress,
  THEME_OPTION,
} from '../../../shared/index.ts';
import { sumCounts } from '../../domain/scan/style-counts.ts';
import type { Inspect, InspectReport } from '../../ports/browser.ts';
import { readLackingFonts } from '../facts/playwright-facts-fonts.ts';
import { readCounts } from '../scan/playwright-counts.ts';
import { consoleLine } from './console-line.ts';
import { answerFromDisk, buildOf, onFailed, onMissing, openPage } from './disk-pages.ts';
import { drawnFonts } from './font-draws.ts';
import type { KeptPages } from './kept-pages.ts';
import { watchBase } from './playwright-base.ts';
import { readLackingClasses, readNamedClasses } from './playwright-lacking.ts';
import { readPainted, readPaints } from './playwright-painted.ts';
import { readRootProperties, readVars } from './playwright-vars.ts';
import { prepare } from './prepare.ts';
import { settle } from './settle.ts';

type PlaywrightBrowser = import('playwright-core').Browser;

const PAGE_TIMEOUT_MS = 15_000;

/** The name of the build each warm page last loaded (`Inspect.warm`). */
const loaded = new WeakMap<import('playwright-core').Page, string>();

/** Runs in the page: each element id on it to the lower-case tag of its first element. */
function readTags(): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const element of document.querySelectorAll('[data-ks]')) {
    const mark = element.getAttribute('data-ks');
    if (mark !== null && !(mark in tags)) tags[mark] = element.tagName.toLowerCase();
  }
  return tags;
}

/** Runs in the page: each element id on it to the distinct tags inside its elements, sorted. */
function readInner(): Record<string, string[]> {
  const inner: Record<string, Set<string>> = {};
  for (const element of document.querySelectorAll('[data-ks]')) {
    const mark = element.getAttribute('data-ks');
    if (mark === null) continue;
    const tags = inner[mark] ?? new Set<string>();
    inner[mark] = tags;
    for (const child of element.querySelectorAll('*')) tags.add(child.tagName.toLowerCase());
  }
  return Object.fromEntries(Object.entries(inner).map(([mark, tags]) => [mark, [...tags].sort()]));
}

/** What the catalog's context reader says of React's tree (`client/frame/page/react/contexts.ts`). */
type ReactRead = InspectReport['contexts'] &
  Pick<InspectReport, 'hosts' | 'silent' | 'blank' | 'roles'>;

/** Runs in the page: what the catalog's context reader saw; nothing on a page without it. */
function readContexts(): ReactRead {
  const read = (globalThis as { __KITVAS_CONTEXTS__?: unknown }).__KITVAS_CONTEXTS__;
  return typeof read === 'function'
    ? (read as () => ReactRead)()
    : {
        missing: [],
        misses: {},
        provides: {},
        through: {},
        rendered: {},
        hosts: {},
        silent: [],
        blank: [],
        roles: {},
      };
}

/** Runs in the page: what the catalog's effects reader noted; nothing on a page without it. */
function readEffects(): InspectReport['effects'] {
  const read = (globalThis as { __KITVAS_EFFECTS__?: unknown }).__KITVAS_EFFECTS__;
  return typeof read === 'function' ? (read as () => InspectReport['effects'])() : {};
}

/** Runs in the page: whether the root holds a closed button that opens something. */
function readExpands(): boolean {
  return document.querySelector('#root button[aria-expanded="false"]') !== null;
}

/** Runs in the page: focuses the first text field of the root; false when it has none. */
function focusField(): boolean {
  const typed = ['text', 'search', 'email', 'url', 'tel', 'password'];
  const field = [
    ...document.querySelectorAll<HTMLElement>(
      '#root :is(input, textarea, [contenteditable="true"])',
    ),
  ].find((one) => !(one instanceof HTMLInputElement) || typed.includes(one.type));
  field?.focus();
  return field !== undefined;
}

/** Runs in the page: fires what the kit components listen to and observe. */
function fireEffects(): void {
  (globalThis as unknown as { __KITVAS_FIRE__: () => void }).__KITVAS_FIRE__();
}

/** Runs in the page: each element id some element of the page draws, one with a box. */
function readDrawn(): string[] {
  const drawn = new Set<string>();
  for (const element of document.querySelectorAll('[data-ks]')) {
    const mark = element.getAttribute('data-ks');
    if (mark !== null && element.getClientRects().length > 0) drawn.add(mark);
  }
  return [...drawn];
}

/**
 * Runs in the page: how many distinct custom properties the style rules whose selector matches the
 * first element carrying an element id read with `var()` and no fallback, that compute to nothing
 * on it. Grouping and nested rules are walked into; pseudo-elements are stripped from a selector
 * before it is matched, and a selector the browser refuses is skipped.
 */
function readUnresolved(): number {
  const first = document.querySelector('[data-ks]');
  if (first === null) return 0;
  const names = new Set<string>();
  const read = (rules: CSSRuleList): void => {
    for (let index = 0; index < rules.length; index += 1) {
      const rule = rules[index];
      if (rule === undefined) continue;
      if ('selectorText' in rule && 'style' in rule) {
        const { selectorText, style } = rule as CSSStyleRule;
        const element = selectorText.replace(
          /::[\w-]+(\([^)]*\))?|:(before|after|first-line|first-letter)\b/g,
          () => '',
        );
        let matches = false;
        try {
          matches = first.matches(element);
        } catch {
          // A selector the browser refuses matches nothing.
        }
        if (matches) {
          for (const found of style.cssText.matchAll(/var\(\s*(--[^\s,)]+)\s*\)/g)) {
            if (found[1] !== undefined) names.add(found[1]);
          }
        }
      }
      const inner = (rule as { cssRules?: CSSRuleList }).cssRules;
      if (inner !== undefined) read(inner);
    }
  };
  for (let index = 0; index < document.styleSheets.length; index += 1) {
    try {
      const sheet = document.styleSheets[index];
      if (sheet !== undefined) read(sheet.cssRules);
    } catch {
      // A sheet of another origin cannot be read.
    }
  }
  const style = getComputedStyle(first);
  return [...names].filter((name) => style.getPropertyValue(name).trim() === '').length;
}

/**
 * Runs in the page: the relative luminance (0 to 1) of the first opaque computed background met
 * from the first element carrying an element id up through its ancestors; 1 when none is opaque.
 */
function readLightness(): number {
  // A 1 x 1 canvas turns a colour in any space (oklch, lab, display-p3) into sRGB bytes.
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) return 1;
  let element = document.querySelector('[data-ks]');
  while (element !== null) {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = getComputedStyle(element).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
    if (alpha === 255) {
      const [r = 0, g = 0, b = 0] = [red, green, blue].map((channel) => {
        const unit = channel / 255;
        return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    element = element.parentElement;
  }
  return 1;
}

/** Runs in the page: the asked classes some element of the page has. */
function readClasses(names: string[]): string[] {
  return names.filter((name) => document.getElementsByClassName(name).length > 0);
}

/** Runs in the page: the asked selectors something under the body matches; a refused one matches nothing. */
function readMatched(selectors: string[]): string[] {
  return selectors.filter((selector) => {
    try {
      return document.body.querySelector(selector) !== null;
    } catch {
      return false;
    }
  });
}

/**
 * Runs in the page: whether an element or a text under the body has a box (a portal's words have no
 * element). The root the example is drawn in is none: an empty element in a line gives it a height.
 */
function readContent(): boolean {
  const boxed = (box: DOMRect): boolean => box.width > 0 && box.height > 0;
  for (const element of document.body.querySelectorAll(':not(#root)')) {
    if (boxed(element.getBoundingClientRect())) return true;
  }
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let text = texts.nextNode(); text !== null; text = texts.nextNode()) {
    range.selectNodeContents(text);
    if (boxed(range.getBoundingClientRect())) return true;
  }
  return false;
}

/**
 * Runs in the page: the text nodes under the body whose range has a box, each its own data (not as
 * styled), in document order, joined by a space, whitespace collapsed, at most 2000 characters.
 */
function readText(): string {
  const shown: string[] = [];
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let text = texts.nextNode(); text !== null; text = texts.nextNode()) {
    range.selectNodeContents(text);
    const box = range.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) shown.push(text.textContent ?? '');
  }
  return shown
    .join(' ')
    .replace(/\s+/g, () => ' ')
    .trim()
    .slice(0, 2000);
}

/** Runs in the page: the mark `client/frame/page/example.ts` leaves after rendering an example. */
function readExampleMark(): 'shown' | 'failed' | null {
  const mark = document.documentElement.dataset.example;
  return mark === 'shown' || mark === 'failed' ? mark : null;
}

/**
 * Runs in the page: draws example `key` in place (`client/frame/page/example.ts`). A page without
 * the function throws, and the look has no mark.
 */
function drawInPlace(key: string): void {
  (globalThis as unknown as { __KITVAS_DRAW__: (key: string) => unknown }).__KITVAS_DRAW__(key);
}

/**
 * `work` in the page, where an example's own code runs. Code that never ends holds the page, or
 * ends its process with the memory it takes, and Playwright waits for the answer for good: after
 * PAGE_TIMEOUT_MS the page is closed, and what was asked of it fails.
 */
async function withinTime(
  page: import('playwright-core').Page,
  work: () => Promise<void>,
): Promise<void> {
  const late = setTimeout(() => {
    page
      .context()
      .close()
      .catch(() => undefined);
  }, PAGE_TIMEOUT_MS);
  try {
    await work();
  } finally {
    clearTimeout(late);
  }
}

/** What the one read in the page brings back. */
type ReadAll = Pick<
  InspectReport,
  | 'example'
  | 'tags'
  | 'inner'
  | 'effects'
  | 'expands'
  | 'drawn'
  | 'classes'
  | 'matched'
  | 'content'
  | 'text'
  | 'unresolved'
  | 'lightness'
  | 'root'
  | 'paints'
> & {
  react: ReactRead;
  lackingClasses: string[];
  vars: ReturnType<typeof readVars> | null;
};

export async function inspectPage(
  browser: PlaywrightBrowser,
  kept: KeptPages,
  input: Inspect,
  axeSource: string,
): Promise<InspectReport> {
  const {
    page: file,
    search,
    theme,
    width,
    height,
    vars,
    fonts,
    classes,
    warm,
    act,
    counts,
    matches,
    painted,
  } = input;
  const root = buildOf(file);
  // A warm page opens the build's page with no example and draws the one `search` names.
  const query = warm === undefined ? search : '';
  const open = async (): Promise<import('playwright-core').Page> => {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    await prepare(context);
    await answerFromDisk(context, root);
    return context.newPage();
  };
  const report: InspectReport = {
    example: null,
    errors: [],
    failed: [],
    marks: [],
    drawn: [],
    tags: {},
    inner: {},
    contexts: { missing: [], misses: {}, provides: {}, through: {}, rendered: {} },
    hosts: {},
    silent: [],
    blank: [],
    roles: {},
    effects: {},
    expands: false,
    unresolved: 0,
    lightness: 1,
    classes: [],
    counts: sumCounts([]),
    matched: [],
    stays: [],
    images: 0,
    lowContrast: [],
    content: false,
    text: '',
    vars: Object.fromEntries(vars.map((name) => [name, ''])),
    colors: Object.fromEntries(vars.map((name) => [name, null])),
    lengths: Object.fromEntries(vars.map((name) => [name, null])),
    shadows: Object.fromEntries(vars.map((name) => [name, null])),
    easings: Object.fromEntries(vars.map((name) => [name, null])),
    base: { margin: true, font: true },
    fonts: {},
    root: [],
    paints: [],
    lacking: { classes: [], fonts: [] },
  };
  return kept.use(
    // Warm pages and fresh pages of one build never mix.
    warm === undefined ? root : `${root}\nwarm`,
    open,
    async (page) => {
      let written: Promise<void> = Promise.resolve();
      try {
        await page.setViewportSize({ width, height });
        page.setDefaultTimeout(PAGE_TIMEOUT_MS);
        page.on('console', (message) => {
          if (message.type() === 'error') {
            written = written.then(async () => {
              report.errors.push(await consoleLine(message));
            });
          }
        });
        page.on('pageerror', (error) => report.errors.push(error.message));
        onFailed(page, (request, reason) => {
          // The web is not reached from here: what lies on it is no failure of the page.
          if (new URL(request.url()).origin !== PAGE_ORIGIN) return;
          report.failed.push(`${request.url()} (${reason})`);
        });
        onMissing(page, (url, reason) => report.failed.push(`${url} (${reason})`));
        // A warm report's base keeps its default.
        const readBase = warm === undefined ? await watchBase(page) : undefined;

        // A theme of the kit, as a draft's address names it (ADR 0114).
        const themed =
          theme === undefined
            ? ''
            : `${query === '' ? '?' : '&'}${OPTION_PARAM}${THEME_OPTION}=${encodeURIComponent(theme)}`;
        // The class probe, when classes are asked about.
        const probed =
          classes === undefined ? '' : `${query + themed === '' ? '?' : '&'}${CLASS_PROBE}`;
        const address = `${pageAddress(file)}${query}${themed}${probed}`;
        try {
          if (warm === undefined || loaded.get(page) !== warm) {
            await openPage(page, address);
            // A warm page settles once after its load; a page kept loaded has nothing to wait for.
            if (warm !== undefined) {
              loaded.set(page, warm);
              await page.evaluate(settle, true);
            }
          }
          await withinTime(page, async () => {
            if (warm !== undefined) {
              await page.evaluate(drawInPlace, new URLSearchParams(search).get('example') ?? '');
            }
            await page.evaluate(settle, true);
            if (act === undefined) return;
            if (act.type !== undefined && (await page.evaluate(focusField))) {
              await page.keyboard.type(act.type);
            }
            if (act.fire) await page.evaluate(fireEffects);
            await page.evaluate(settle, true);
          });
        } catch (cause) {
          report.errors.push(cause instanceof Error ? cause.message : String(cause));
          return report;
        }
        // One round trip: an expression made of the readers' own sources, each using nothing outside.
        const read = await page.evaluate<ReadAll>(`({
          example: (${readExampleMark})(),
          tags: (${readTags})(),
          inner: (${readInner})(),
          react: (${readContexts})(),
          effects: (${readEffects})(),
          expands: (${readExpands})(),
          drawn: (${readDrawn})(),
          content: (${readContent})(),
          text: (${readText})(),
          unresolved: (${readUnresolved})(),
          lightness: (${readLightness})(),
          classes: ${classes === undefined ? '[]' : `(${readClasses})(${JSON.stringify(classes)})`},
          matched: ${matches === undefined ? '[]' : `(${readMatched})(${JSON.stringify(matches)})`},
          vars: ${vars.length > 0 ? `(${readVars})(${JSON.stringify(vars)})` : 'null'},
          root: ${input.root ? `(${readRootProperties})()` : '[]'},
          paints: ${input.root ? `(${readPaints})()` : '[]'},
          lackingClasses: ${input.root ? `(${readLackingClasses})((${readNamedClasses})())` : '[]'},
        })`);
        report.example = read.example;
        report.tags = read.tags;
        report.marks = Object.keys(read.tags);
        report.inner = read.inner;
        const { hosts, silent, blank, roles, ...contexts } = read.react;
        report.contexts = contexts;
        report.hosts = hosts;
        report.silent = silent;
        report.blank = blank;
        report.roles = roles;
        report.effects = read.effects;
        report.expands = read.expands;
        report.drawn = read.drawn;
        report.content = read.content;
        report.text = read.text;
        report.unresolved = read.unresolved;
        report.lightness = read.lightness;
        report.root = read.root;
        report.paints = read.paints;
        report.lacking.classes = read.lackingClasses;
        if (input.root) report.lacking.fonts = await readLackingFonts(page);
        report.classes = read.classes;
        report.matched = read.matched;
        if (counts) report.counts = await readCounts(page, '#root');
        if (painted !== undefined) {
          await page.addScriptTag({ content: axeSource });
          Object.assign(report, await page.evaluate(readPainted, painted));
        }
        if (read.vars !== null) Object.assign(report, read.vars);
        if (readBase) report.base = await readBase();
        if (fonts.length > 0) report.fonts = await drawnFonts(page, fonts);
        return report;
      } finally {
        await written;
      }
    },
    (done) => done.example !== null,
  );
}
