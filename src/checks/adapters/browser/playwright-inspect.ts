// `BrowserSession.inspect`: a catalog example's page opened for what `kit verify` and the trial of
// `kit compile` ask of it (its element ids and their tags, classes, variables, fonts and base). The
// pages are kept between examples of one build.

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

/** Runs in the page: each element id on it to the lower-case tag of its first element. */
function readTags(): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const element of document.querySelectorAll('[data-ks]')) {
    const mark = element.getAttribute('data-ks');
    if (mark !== null && !(mark in tags)) tags[mark] = element.tagName.toLowerCase();
  }
  return tags;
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

export async function inspectPage(
  browser: PlaywrightBrowser,
  kept: KeptPages,
  input: Inspect,
): Promise<InspectReport> {
  const { page: file, search, theme, width, height, vars, fonts, classes } = input;
  const root = buildOf(file);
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
    root,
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
        const readBase = await watchBase(page);

        // A theme of the kit, as a draft's address names it (ADR 0114).
        const themed =
          theme === undefined
            ? ''
            : `${search === '' ? '?' : '&'}${OPTION_PARAM}${THEME_OPTION}=${encodeURIComponent(theme)}`;
        // The class probe, when classes are asked about.
        const probed =
          classes === undefined ? '' : `${search + themed === '' ? '?' : '&'}${CLASS_PROBE}`;
        try {
          await openPage(page, `${pageAddress(file)}${search}${themed}${probed}`);
        } catch (cause) {
          report.errors.push(cause instanceof Error ? cause.message : String(cause));
          return report;
        }
        await page.evaluate(settle, true);
        report.example = await page.evaluate(readExampleMark);
        report.tags = await page.evaluate(readTags);
        report.marks = Object.keys(report.tags);
        report.drawn = await page.evaluate(readDrawn);
        if (classes !== undefined) report.classes = await page.evaluate(readClasses, classes);
        if (vars.length > 0) Object.assign(report, await page.evaluate(readVars, vars));
        report.base = await readBase();
        if (fonts.length > 0) report.fonts = await drawnFonts(page, fonts);
        return report;
      } finally {
        await written;
      }
    },
    (done) => done.example === 'shown',
  );
}
