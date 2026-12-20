// `BrowserSession.inspect`: a catalog example's page opened for what `kit verify` and the trial of
// `kit compile` ask of it (its element ids, their tags and the tags inside them, React's contexts,
// classes, variables, fonts and base). The
// pages are kept between examples of one build. A warm look (`Inspect.warm`) loads the build's page
// once per build name, under a key of its own, and draws each example in it through the page's
// `__KITVAS_DRAW__` instead of opening its address; the same read follows, without the base.

import { CLASS_PROBE, OPTION_PARAM, pageAddress, THEME_OPTION } from '../../../shared/index.ts';
import type { Inspect, InspectReport } from '../../ports/browser.ts';
import { consoleLine } from './console-line.ts';
import { answerFromDisk, buildOf, onMissing, openPage } from './disk-pages.ts';
import { drawnFonts } from './font-draws.ts';
import type { KeptPages } from './kept-pages.ts';
import { watchBase } from './playwright-base.ts';
import { readVars } from './playwright-vars.ts';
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

/** Runs in the page: what the catalog's context reader saw; nothing on a page without it. */
function readContexts(): InspectReport['contexts'] {
  const read = (globalThis as { __KITVAS_CONTEXTS__?: unknown }).__KITVAS_CONTEXTS__;
  return typeof read === 'function'
    ? (read as () => InspectReport['contexts'])()
    : { missing: [], provides: {} };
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

/** Runs in the page: the asked classes some element of the page has. */
function readClasses(names: string[]): string[] {
  return names.filter((name) => document.getElementsByClassName(name).length > 0);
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

/** What the one read in the page brings back. */
type ReadAll = Pick<
  InspectReport,
  'example' | 'tags' | 'inner' | 'contexts' | 'drawn' | 'classes'
> & {
  vars: ReturnType<typeof readVars> | null;
};

export async function inspectPage(
  browser: PlaywrightBrowser,
  kept: KeptPages,
  input: Inspect,
): Promise<InspectReport> {
  const { page: file, search, theme, width, height, vars, fonts, classes, warm } = input;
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
    contexts: { missing: [], provides: {} },
    classes: [],
    vars: Object.fromEntries(vars.map((name) => [name, ''])),
    colors: Object.fromEntries(vars.map((name) => [name, null])),
    lengths: Object.fromEntries(vars.map((name) => [name, null])),
    shadows: Object.fromEntries(vars.map((name) => [name, null])),
    easings: Object.fromEntries(vars.map((name) => [name, null])),
    base: { margin: true, font: true },
    fonts: {},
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
        page.on('requestfailed', (request) => {
          report.failed.push(`${request.url()} (${request.failure()?.errorText ?? ''})`);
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
          if (warm !== undefined) {
            await page.evaluate(drawInPlace, new URLSearchParams(search).get('example') ?? '');
          }
        } catch (cause) {
          report.errors.push(cause instanceof Error ? cause.message : String(cause));
          return report;
        }
        await page.evaluate(settle, true);
        // One round trip: an expression made of the readers' own sources, each using nothing outside.
        const read = await page.evaluate<ReadAll>(`({
          example: (${readExampleMark})(),
          tags: (${readTags})(),
          inner: (${readInner})(),
          contexts: (${readContexts})(),
          drawn: (${readDrawn})(),
          classes: ${classes === undefined ? '[]' : `(${readClasses})(${JSON.stringify(classes)})`},
          vars: ${vars.length > 0 ? `(${readVars})(${JSON.stringify(vars)})` : 'null'},
        })`);
        report.example = read.example;
        report.tags = read.tags;
        report.marks = Object.keys(read.tags);
        report.inner = read.inner;
        report.contexts = read.contexts;
        report.drawn = read.drawn;
        report.classes = read.classes;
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
