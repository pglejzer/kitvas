// One script in a blank page at its folder's page address with the network off: where the reference run of a
// compiled kit starts a package. The page is handed style texts, the script and data, nothing of Node; its
// context is closed before the answer leaves, whatever happened in it. A walked run (ADR 0129)
// keeps what the function answered in the page, walks its examples and each one it opens
// (`playwright-walk.ts`) and answers with what its `end` gives.

import { join, parse, sep } from 'node:path';
import { pageAddress } from '../../../shared/index.ts';
import type { PageRun, PageRunReport, PageStarted } from '../../ports/browser.ts';
import { onMissing, routeFromDisk } from '../browser/disk-pages.ts';
import { fixedClock, prepare, releaseOnBody, stayOnPage } from '../browser/prepare.ts';
import { firstLine } from '../images/playwright-images.ts';
import { noteHeard } from './playwright-heard.ts';
import { type Called, endIn, walkStates } from './playwright-walk.ts';
import type { WalkWindow } from './playwright-walk-page.ts';

type PlaywrightBrowser = import('playwright-core').Browser;

const BLANK = '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>';
const NO_FUNCTION = 'the script left no function to call';

/**
 * Runs in the page: the global function `call` with `input`. `walked`: what it answered stays in
 * the page for the walk, and the examples to walk are the answer.
 */
async function callIn({
  call,
  input,
  walked,
}: {
  call: string;
  input: unknown;
  walked: boolean;
}): Promise<Called> {
  const made: unknown = Reflect.get(globalThis, call);
  if (typeof made !== 'function') return { ok: false, error: null };
  try {
    const value: unknown = await Reflect.apply(made, undefined, [input]);
    if (!walked) return { ok: true, value };
    const run = value as PageStarted;
    (window as unknown as WalkWindow).__KITVAS_WALK__ = {
      run,
      states: new Map(),
      heard: new Map(),
      rest: '',
      pressed: null,
      hold: (event: Event) => event.stopImmediatePropagation(),
      moved: [],
    };
    return { ok: true, value: run.walk };
  } catch (cause) {
    return { ok: false, error: cause instanceof Error ? cause.message : String(cause) };
  }
}

/** The style texts, then the script, then the one call, in a context of its own. */
export async function runScript(
  browser: PlaywrightBrowser,
  input: PageRun,
): Promise<PageRunReport> {
  // Nothing of a package may reach the network. Motion is asked to be reduced, as on the judge's
  // page: a package whose code reads that draws there as it draws in the copy the judge holds it to.
  // A walked page opens in the first window of its walk, so an example that closes on a resize
  // still stands there.
  const { walk } = input;
  const context = await browser.newContext({
    offline: true,
    reducedMotion: 'reduce',
    ...(walk && { viewport: walk.windows[0] }),
  });
  // What the page threw by itself: a script that failed while it loaded leaves no function.
  const thrown: string[] = [];
  const missing: string[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let within: (ms: number) => void = () => undefined;
  const late = new Promise<PageRunReport>((resolve) => {
    within = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(() => resolve({ state: 'late' }), ms);
    };
  });
  within(input.timeoutMs);
  // Never rejects: a page that is late fails when its context closes, after the answer has left.
  const answered = (async (): Promise<PageRunReport> => {
    // Offline, so the page may be answered from the whole disk, as the judge's pages are.
    await prepare(context);
    await context.addInitScript(fixedClock);
    await routeFromDisk(context, parse(input.dir).root);
    const page = await context.newPage();
    page.on('pageerror', (error) => thrown.push(error.message));
    // Heard here, a file field that is clicked opens no window of the system.
    page.on('filechooser', () => undefined);
    // At its folder's page address (a folder answers 404) the page loads the files the styles
    // name and reads the sheets it links, as the judge's pages do.
    const address = pageAddress(join(input.dir, sep));
    await page.goto(address);
    onMissing(page, (url, reason) => missing.push(`${url.slice(address.length)} (${reason})`));
    await page.setContent(BLANK);
    // Written anew, the page keeps no listener it was given before.
    await page.evaluate(releaseOnBody);
    await page.evaluate(stayOnPage);
    await page.evaluate(noteHeard);
    for (const content of input.css) await page.addStyleTag({ content });
    await page.addScriptTag({ content: input.script });
    const failed = (called: Extract<Called, { ok: false }>): PageRunReport => ({
      state: 'failed',
      error: called.error ?? thrown[0] ?? NO_FUNCTION,
    });
    const called = await page.evaluate(callIn, {
      call: input.call,
      input: input.input,
      walked: walk !== undefined,
    });
    if (!called.ok) return failed(called);
    const returned = (value: unknown): PageRunReport => ({
      state: 'returned',
      value,
      errors: [...new Set([...thrown, ...missing])],
    });
    if (walk === undefined) return returned(called.value);
    // The start had its time; the walk has its own, and the openings and the end the start's again.
    within(walk.ms + input.timeoutMs);
    await walkStates(page, called.value, walk);
    const ended = await page.evaluate(endIn);
    return ended.ok ? returned(ended.value) : failed(ended);
  })().catch((cause): PageRunReport => ({ state: 'failed', error: firstLine(cause) }));
  try {
    return await Promise.race([answered, late]);
  } finally {
    clearTimeout(timer);
    await context.close().catch(() => undefined);
  }
}
