// One script in a blank page with the network off: where the reference run of a compiled kit
// starts a package. The page is handed style texts, the script and data, nothing of Node; its
// context is closed before the answer leaves, whatever happened in it.

import type { PageRun, PageRunReport } from '../../ports/browser.ts';
import { firstLine } from '../images/playwright-images.ts';

type PlaywrightBrowser = import('playwright-core').Browser;

const BLANK = '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>';
const NO_FUNCTION = 'the script left no function to call';

/** What the function answered, or its own words; `null` when the script left no such function. */
type Called = { ok: true; value: unknown } | { ok: false; error: string | null };

/** Runs in the page: the global function `call` with `input`. */
async function callIn({ call, input }: { call: string; input: unknown }): Promise<Called> {
  const made: unknown = Reflect.get(globalThis, call);
  if (typeof made !== 'function') return { ok: false, error: null };
  try {
    return { ok: true, value: await Reflect.apply(made, undefined, [input]) };
  } catch (cause) {
    return { ok: false, error: cause instanceof Error ? cause.message : String(cause) };
  }
}

/** The style texts, then the script, then the one call, in a context of its own. */
export async function runScript(
  browser: PlaywrightBrowser,
  input: PageRun,
): Promise<PageRunReport> {
  // Nothing of a package may reach the network.
  const context = await browser.newContext({ offline: true });
  // What the page threw by itself: a script that failed while it loaded leaves no function.
  const thrown: string[] = [];
  // Never rejects: a page that is late fails when its context closes, after the answer has left.
  const answered = (async (): Promise<PageRunReport> => {
    const page = await context.newPage();
    page.on('pageerror', (error) => thrown.push(error.message));
    await page.setContent(BLANK);
    for (const content of input.css) await page.addStyleTag({ content });
    await page.addScriptTag({ content: input.script });
    const called = await page.evaluate(callIn, { call: input.call, input: input.input });
    if (called.ok) return { state: 'returned', value: called.value };
    return { state: 'failed', error: called.error ?? thrown[0] ?? NO_FUNCTION };
  })().catch((cause): PageRunReport => ({ state: 'failed', error: firstLine(cause) }));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<PageRunReport>((resolve) => {
    timer = setTimeout(() => resolve({ state: 'late' }), input.timeoutMs);
  });
  try {
    return await Promise.race([answered, late]);
  } finally {
    clearTimeout(timer);
    await context.close().catch(() => undefined);
  }
}
