// The `reveal` pass of a visit (KB-318): what a person finds behind the page's openers. An opener
// is a button that says it opens something (`aria-haspopup`, or `aria-expanded="false"`) or the
// summary of a closed details. Each is pressed as the `press` pass presses a control, the lines of
// text the page draws then and did not draw before are kept (`PageFacts.revealed`), and Escape
// closes what opened; one still open is pressed once more. The page is left as it was, so the pass
// runs at both widths, before the uses of the page.
//
// The functions passed to `page.evaluate` use nothing from this module.

import { type PageFacts, REVEAL_CAP } from '../../domain/page/facts.ts';
import { settle } from '../browser/settle.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';
import { pressAsMouse } from './playwright-press.ts';

type Page = import('playwright-core').Page;
type RevealWindow = FactsWindow & { __KITVAS_REVEAL__?: Element[] | undefined };

/** Runs in the page: how many openers there are, in document order, kept for `openerAt`. */
export function listOpeners(cap: number): number {
  const scope = window as unknown as RevealWindow;
  const tools = scope.__KITVAS_TOOLS__;
  if (tools === undefined) throw new Error('the reveal pass needs the facts walk');
  const buttons = 'button, [role="button"]';
  const says = '[aria-haspopup]:not([aria-haspopup="false"]), [aria-expanded="false"]';
  const openers = Array.from(
    document.querySelectorAll('button, [role="button"], details:not([open]) > summary'),
  ).filter(
    (element) =>
      (element.matches('summary') || (element.matches(buttons) && element.matches(says))) &&
      !tools.hidden(element) &&
      !element.matches(':disabled, [aria-disabled="true"]'),
  );
  scope.__KITVAS_REVEAL__ = openers.slice(0, cap);
  return scope.__KITVAS_REVEAL__.length;
}

/** Runs in the page: the opener at this place in the list, undefined when it is gone. */
export function openerAt(at: number): Element | undefined {
  const element = (window as unknown as RevealWindow).__KITVAS_REVEAL__?.[at];
  return element?.isConnected === true ? element : undefined;
}

/**
 * Runs in the page: the text of each element the page draws whole, itself and everything in it, so
 * a link is its label, a sentence keeps its bold word, and text hidden elsewhere in the page is
 * never read through a container that holds it. A drawn control or image also gives the name it
 * has in an attribute. A closed details keeps its content's boxes (`content-visibility`), so
 * whether an element is drawn is `checkVisibility`, never its boxes. `actions` are the lines that
 * name a control: a block's sentence is not the name of the button inside it (KB-391).
 */
export function shownLines(): PageFacts['revealed'] {
  const lines = new Set<string>();
  const actions = new Set<string>();
  const add = (value: string, action: boolean): void => {
    const line = value.replace(/\s+/g, ' ').trim();
    if (line === '') return;
    lines.add(line);
    if (action) actions.add(line);
  };
  const named = 'a[href], button, summary, [role="button"], [role="link"], [role^="menuitem"]';
  const read = (element: Element, held: boolean): { whole: boolean; text: string } => {
    const drawn = element.checkVisibility({ visibilityProperty: true });
    const control = element.matches(named);
    let whole = drawn;
    let text = '';
    // Never `element.children`: on a form, a field named `children` answers in its place.
    for (const child of Array.from(element.childNodes)) {
      if (child instanceof Text) text += child.data;
      if (!(child instanceof Element)) continue;
      const inner = read(child, held || control);
      if (!inner.whole) whole = false;
      const display = getComputedStyle(child).display;
      const joins = display.startsWith('inline') || display === 'contents';
      // Words on two lines or in two blocks are two words.
      text += child.tagName === 'BR' || !joins ? ` ${inner.text} ` : inner.text;
    }
    // What a control hides inside itself is no part of its name.
    if (whole || (drawn && control)) add(text, control);
    if (drawn && element.matches('img')) add(element.getAttribute('alt') ?? '', held || control);
    if (drawn && control) add(element.getAttribute('aria-label') ?? '', true);
    return { whole, text: drawn ? text : '' };
  };
  read(document.body, false);
  return { lines: [...lines], actions: [...actions] };
}

/** Runs in the page: the opener still shows what it opened. */
export function stillOpen(opener: Element): boolean {
  if (opener.matches('summary')) return opener.parentElement?.hasAttribute('open') === true;
  return opener.getAttribute('aria-expanded') === 'true';
}

/** The lines the page's openers show, each once; the page is left closed again. */
export async function revealPass(page: Page): Promise<PageFacts['revealed']> {
  const lines = new Set<string>();
  const actions = new Set<string>();
  try {
    const count = await page.evaluate(listOpeners, REVEAL_CAP);
    // A line the page drew from the start was not behind an opener, whatever closes over it since.
    const atRest = (await page.evaluate(shownLines)).lines;
    for (let at = 0; at < count; at += 1) {
      const handle = await page.evaluateHandle(openerAt, at);
      const opener = handle.asElement();
      try {
        if (opener === null) continue;
        const before = new Set([...atRest, ...(await page.evaluate(shownLines)).lines]);
        await opener.evaluate(pressAsMouse);
        await page.evaluate(settle);
        const now = await page.evaluate(shownLines);
        for (const line of now.lines) if (!before.has(line)) lines.add(line);
        for (const name of now.actions) if (!before.has(name)) actions.add(name);
        await page.keyboard.press('Escape');
        await page.evaluate(settle);
        if (await opener.evaluate(stillOpen)) {
          await opener.evaluate(pressAsMouse);
          await page.evaluate(settle);
        }
      } catch {
        // An opener that cannot be used is skipped.
      } finally {
        await handle.dispose().catch(() => undefined);
      }
    }
  } finally {
    await page
      .evaluate(() => {
        (window as unknown as RevealWindow).__KITVAS_REVEAL__ = undefined;
      })
      .catch(() => undefined);
  }
  return { lines: [...lines], actions: [...actions] };
}
