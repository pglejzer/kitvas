// The browser: system Chrome or Edge through playwright-core, else a Chromium in kitvas's folder.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  CLASS_PROBE,
  KitvasError,
  loadDep,
  OPTION_PARAM,
  pageAddress,
  resolveDep,
  THEME_OPTION,
} from '../../../shared/index.ts';
import {
  AXE_TAGS,
  type AxeViolation,
  CARD_PICTURE,
  consoleText,
  formatConsole,
  type PageReport,
} from '../../domain/page/page.ts';
import type { UsageRecord } from '../../domain/page/usage.ts';
import type {
  Browser,
  BrowserSession,
  Inspect,
  InspectReport,
  Visit,
} from '../../ports/browser.ts';
import { boardSubject, craftPass } from '../craft/playwright-craft.ts';
import { followAnchors } from '../facts/playwright-anchors.ts';
import { measureFacts } from '../facts/playwright-facts.ts';
import { runPasses } from '../facts/playwright-passes.ts';
import { captureExample } from '../images/playwright-capture.ts';
import { cropImages } from '../images/playwright-images.ts';
import { matchRendered } from '../images/playwright-match.ts';
import { shootExamples } from '../images/playwright-shoot.ts';
import { walkLayers } from '../layers/playwright-layers.ts';
import { measurePage } from '../layers/playwright-measure.ts';
import { runScript } from '../reference/playwright-run.ts';
import { scanPage } from '../scan/playwright-scan.ts';
import { surveyPage } from '../scan/playwright-survey.ts';
import { answerFromDisk, buildOf, onMissing, openPage } from './disk-pages.ts';
import { drawnFonts } from './font-draws.ts';
import { BROWSER_ARGS } from './launch-args.ts';
import { watchBase } from './playwright-base.ts';
import { readVars } from './playwright-vars.ts';
import { finishEntrances, loadLazy, settle } from './settle.ts';
import { takeShot } from './tall-shot.ts';

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;
type ConsoleMessage = import('playwright-core').ConsoleMessage;

export type PlaywrightOptions = {
  roots: string[];
  /** Where `kitvas browser install` puts Chromium. */
  browsersDir: string;
  /** The studio's browser: connected to first; when it is gone, a browser of our own starts. */
  shared?: { name: string; endpoint: string };
};

/** Tried in this order. The last one is the Chromium playwright-core downloads. */
export const CANDIDATES: { name: string; channel?: string }[] = [
  { name: 'chrome', channel: 'chrome' },
  { name: 'msedge', channel: 'msedge' },
  { name: 'chromium' },
];
const PAGE_TIMEOUT_MS = 15_000;
const CONNECT_TIMEOUT_MS = 5_000;

type AxeRead = { violations: AxeViolation[]; unsure: PageReport['contrastUnsure'] };

/**
 * Runs in the page: axe, then the nearest element id around every node it reports. The
 * `color-contrast` results axe could not decide (text over images, gradients, overlays, symbols it
 * does not measure) are kept as nodes of the facts walk (`window.__KITVAS_NODES__`), with axe's own
 * reason; one outside the walk is left out. A node that is a focus guard by structure (empty,
 * `aria-hidden="true"`, a tabindex and no box, as a system's focus manager puts around its parts)
 * is marked.
 */
async function runAxe(tags: string[]): Promise<AxeRead> {
  type AxeNode = { element?: Element; failureSummary?: string; any?: { data?: unknown }[] };
  type AxeResult = { id: string; impact?: string | null; help: string; nodes: AxeNode[] };
  type AxeResults = { violations: AxeResult[]; incomplete: AxeResult[] };
  type Axe = { run(context: Document, options: object): Promise<AxeResults> };
  const axe = (window as unknown as { axe: Axe }).axe;
  const results = await axe.run(document, {
    runOnly: { type: 'tag', values: tags },
    elementRef: true,
    preload: false,
    resultTypes: ['violations', 'incomplete'],
  });
  const idOf = (element: Element | undefined): string | null =>
    element?.closest('[data-ks]')?.getAttribute('data-ks') ?? null;
  const nodes = (window as unknown as { __KITVAS_NODES__?: Element[] }).__KITVAS_NODES__ ?? [];
  /** The message key of the check that could not decide; '' when it gives none. */
  const reasonOf = (node: AxeNode): string => {
    for (const { data } of node.any ?? []) {
      if (typeof data !== 'object' || data === null || !('messageKey' in data)) continue;
      if (typeof data.messageKey === 'string') return data.messageKey;
    }
    return '';
  };
  const isGuard = (element: Element | undefined): boolean => {
    if (element === undefined) return false;
    const box = element.getBoundingClientRect();
    return (
      element.getAttribute('aria-hidden') === 'true' &&
      element.hasAttribute('tabindex') &&
      element.childElementCount === 0 &&
      (element.textContent ?? '').trim() === '' &&
      (box.width <= 1 || box.height <= 1)
    );
  };
  const unsure: AxeRead['unsure'] = [];
  for (const result of results.incomplete) {
    if (result.id !== 'color-contrast') continue;
    for (const axeNode of result.nodes) {
      const { element } = axeNode;
      const node = element === undefined ? -1 : nodes.indexOf(element);
      if (node === -1 || unsure.some((entry) => entry.node === node)) continue;
      unsure.push({ node, element: idOf(element), reason: reasonOf(axeNode) });
    }
  }
  return {
    violations: results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? null,
      help: violation.help,
      nodes: violation.nodes.map((node) => ({
        element: idOf(node.element),
        summary: node.failureSummary ?? '',
        guard: isGuard(node.element),
      })),
    })),
    unsure,
  };
}

/**
 * Runs in the page: what the JSX runtime recorded, and whether this is still the page the facts
 * walk read (a use may have left it for another). A record whose element is on the page gets
 * `rest`: the record's props that element takes, by the browser's own property names (a component
 * that passes its rest props on puts its id on the element they reach).
 */
function readUsage(): { walked: boolean; records: unknown[] } {
  const scope = globalThis as {
    __KITVAS_USAGE__?: Map<string, { id: string; props: Record<string, unknown> }>;
    __KITVAS_TOOLS__?: unknown;
  };
  const store = scope.__KITVAS_USAGE__;
  const elements = new Map<string | null, Element>();
  for (const element of document.querySelectorAll('[data-ks]')) {
    elements.set(element.getAttribute('data-ks'), element);
  }
  const records = [...(store?.values() ?? [])].map((record) => {
    const element = elements.get(record.id);
    if (element === undefined) return record;
    const taken = new Set<string>();
    for (const key in element) taken.add(key.toLowerCase());
    // Children are the element's content, never a property a prop sets: a component must list them.
    return {
      ...record,
      rest: Object.keys(record.props).filter(
        (name) => name !== 'children' && taken.has(name.toLowerCase()),
      ),
    };
  });
  return { walked: scope.__KITVAS_TOOLS__ !== undefined, records };
}

/** Runs in the page. */
function hasContent(): boolean {
  return (document.getElementById('root')?.childElementCount ?? 0) > 0;
}

/** Runs in the page: the element ids on it, each once. */
function readMarks(): string[] {
  const marks = Array.from(document.querySelectorAll('[data-ks]'), (element) =>
    element.getAttribute('data-ks'),
  );
  return [...new Set(marks.filter((mark) => mark !== null))];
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

/** Runs in the page: one console argument as text. */
function argumentText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return String(value);
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/**
 * A console message as a person reads it. One written as a format string (`%s`, `%d`, `%i`, `%f`,
 * `%o`, `%O`, `%c`) is filled in from its arguments, because the browser's text keeps the format
 * string whole.
 */
async function consoleLine(message: ConsoleMessage): Promise<string> {
  const text = message.text();
  if (!/%[sdifoOc]/.test(text)) return consoleText(text);
  try {
    const values = await Promise.all(message.args().map((arg) => arg.evaluate(argumentText)));
    const [first, ...rest] = values;
    return first === undefined ? consoleText(text) : consoleText(formatConsole(first, rest));
  } catch {
    return consoleText(text);
  }
}

/**
 * The start page's picture: the top of the page at half size as WebP, through the protocol because
 * `page.screenshot` writes only PNG or JPEG at full size. A failure writes nothing.
 */
async function writeCard(page: import('playwright-core').Page, file: string): Promise<void> {
  try {
    const cdp = await page.context().newCDPSession(page);
    try {
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'webp',
        quality: 80,
        clip: {
          x: 0,
          y: 0,
          width: CARD_PICTURE.width,
          height: CARD_PICTURE.height,
          scale: CARD_PICTURE.scale,
        },
        captureBeyondViewport: true,
      });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, 'base64'));
    } finally {
      await cdp.detach();
    }
  } catch {
    // The picture is optional: the start page shows a placeholder without it.
  }
}

function createSession(
  name: string,
  browser: PlaywrightBrowser,
  axeSource: string,
): BrowserSession {
  return {
    name,
    async visit({
      page: file,
      state,
      width,
      height,
      screenshot,
      card,
      passes,
      options,
    }: Visit): Promise<PageReport> {
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
      });
      const report: PageReport = {
        rendered: false,
        console: [],
        pageErrors: [],
        failedRequests: [],
        violations: [],
        usage: [],
        shot: false,
        facts: null,
        deep: null,
        contrastUnsure: [],
        craft: null,
        views: [],
        leftOut: { forms: 0, views: 0 },
      };
      let listening = true;
      // Messages are written one after another, in the order they came, once their text is read.
      let written: Promise<void> = Promise.resolve();
      try {
        await answerFromDisk(context, buildOf(file));
        const page = await context.newPage();
        page.setDefaultTimeout(PAGE_TIMEOUT_MS);
        page.on('console', (message) => {
          const type = message.type();
          if (listening && (type === 'error' || type === 'warning')) {
            written = written.then(async () => {
              report.console.push({ type, text: await consoleLine(message) });
            });
          }
        });
        page.on('pageerror', (error) => report.pageErrors.push(error.message));
        page.on('requestfailed', (request) => {
          report.failedRequests.push({
            url: request.url(),
            reason: request.failure()?.errorText ?? '',
          });
        });
        onMissing(page, (url, reason) => report.failedRequests.push({ url, reason }));

        const asked = Object.entries(options).map(
          ([id, value]) => `&${OPTION_PARAM}${id}=${encodeURIComponent(value)}`,
        );
        const url = `${pageAddress(file)}?state=${encodeURIComponent(state)}${asked.join('')}`;
        try {
          await openPage(page, url);
        } catch (cause) {
          report.pageErrors.push(cause instanceof Error ? cause.message : String(cause));
          return report;
        }
        await page.evaluate(loadLazy);
        await page.evaluate(settle);
        // An entrance (a fade, a rise) is over before anything is read or shot.
        await page.evaluate(finishEntrances);
        await page.evaluate(settle);
        report.rendered = await page.evaluate(hasContent);
        report.usage = (await page.evaluate(readUsage)).records as UsageRecord[];
        // The facts come first: axe and every pass name nodes by the walk's indexes. A walk that
        // fails leaves no facts, and the rules stay silent on this visit.
        report.facts = await measureFacts(page).catch(() => null);
        // axe's own messages are not the draft's.
        listening = false;
        await page.addScriptTag({ content: axeSource });
        const axe = await page.evaluate(runAxe, AXE_TAGS);
        report.violations = axe.violations;
        report.contrastUnsure = axe.unsure;
        if (screenshot !== null) {
          mkdirSync(dirname(screenshot), { recursive: true });
          await takeShot(page, screenshot);
          report.shot = true;
        }
        if (card !== null) await writeCard(page, card);
        // Reflow, focus, deep and spacing change the page, so they come after the screenshot.
        await runPasses(page, { width, height, passes }, report, () => measureFacts(page));
        // The uses draw what only a control shows (a drawer, a view), so the usage is read again
        // after them; a use that left the page leaves the first read, the draft's.
        const used = await page.evaluate(readUsage).catch(() => null);
        if (used?.walked === true) {
          // A record whose element a press took away keeps the `rest` of the first read.
          const before = new Map(report.usage.map((record) => [record.id, record.rest]));
          report.usage = (used.records as UsageRecord[]).map((record) => {
            const rest = record.rest ?? before.get(record.id);
            return rest === undefined ? record : { ...record, rest };
          });
        }
        // After deep: the craft pass draws clones over the page and takes them away again.
        if (passes.includes('craft')) {
          const subject = await boardSubject(page);
          report.craft = await craftPass(page, { subject }).catch(() => null);
        }
        if (report.facts !== null) {
          const facts = report.facts;
          facts.followed = await followAnchors(context, url, facts).catch((): string[] => []);
        }
        return report;
      } finally {
        await written;
        await context.close();
      }
    },
    async inspect(input: Inspect): Promise<InspectReport> {
      const { page: file, search, theme, width, height, vars, fonts, classes } = input;
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
      });
      const report: InspectReport = {
        example: null,
        errors: [],
        failed: [],
        marks: [],
        classes: [],
        vars: Object.fromEntries(vars.map((name) => [name, ''])),
        colors: Object.fromEntries(vars.map((name) => [name, null])),
        lengths: Object.fromEntries(vars.map((name) => [name, null])),
        shadows: Object.fromEntries(vars.map((name) => [name, null])),
        easings: Object.fromEntries(vars.map((name) => [name, null])),
        base: { margin: true, font: true },
        fonts: {},
      };
      let written: Promise<void> = Promise.resolve();
      try {
        await answerFromDisk(context, buildOf(file));
        const page = await context.newPage();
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
        await page.evaluate(settle);
        report.example = await page.evaluate(readExampleMark);
        report.marks = await page.evaluate(readMarks);
        if (classes !== undefined) report.classes = await page.evaluate(readClasses, classes);
        if (vars.length > 0) Object.assign(report, await page.evaluate(readVars, vars));
        report.base = await readBase();
        if (fonts.length > 0) report.fonts = await drawnFonts(page, fonts);
        return report;
      } finally {
        await written;
        await context.close();
      }
    },
    scan: (input) => scanPage(browser, input),
    survey: (input) => surveyPage(browser, input),
    crop: (inputs) => cropImages(browser, inputs),
    capture: (input) => captureExample(browser, input),
    layers: (visit) => walkLayers(browser, visit),
    measure: (input) => measurePage(browser, input),
    match: (input) => matchRendered(browser, input),
    shoot: (input) => shootExamples(browser, input),
    run: (input) => runScript(browser, input),
    async close() {
      await browser.close();
    },
  };
}

export function createPlaywrightBrowser({
  roots,
  browsersDir,
  shared,
}: PlaywrightOptions): Browser {
  return {
    async open() {
      // playwright-core reads this once, when it is loaded.
      process.env.PLAYWRIGHT_BROWSERS_PATH = browsersDir;
      const { chromium } = await loadDep<Playwright>('playwright-core', roots);
      const axeSource = readFileSync(resolveDep('axe-core/axe.min.js', roots), 'utf8');
      if (shared) {
        try {
          // Closing a connected browser only disconnects; the studio's browser keeps running.
          const browser = await chromium.connect(shared.endpoint, { timeout: CONNECT_TIMEOUT_MS });
          return createSession(shared.name, browser, axeSource);
        } catch {
          // The studio's browser is gone: start one of our own.
        }
      }
      for (const { name, channel } of CANDIDATES) {
        try {
          const options = { headless: true, args: [...BROWSER_ARGS] };
          const browser = await chromium.launch(channel ? { ...options, channel } : options);
          return createSession(name, browser, axeSource);
        } catch {
          // Not installed here: try the next one.
        }
      }
      throw new KitvasError('BROWSER_MISSING', { dir: browsersDir });
    },
  };
}
