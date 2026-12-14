// The passes of a visit after its screenshot, in the order of ADR 0044: `reflow` (the page resized
// to REFLOW_VIEWPORT and back), `focus` (`playwright-facts-focus.ts`), `states` (a control under the
// pointer and with focus, `playwright-states.ts`), `deep` (`playwright-deep.ts`), `spacing`
// (`playwright-spacing.ts`), because its override changes the layout of every text, `reveal`
// (`playwright-reveal.ts`) and `graphics` (`playwright-graphics.ts`), which leave the page as it was, and then the uses of the page, which change it for good: `press`
// (`playwright-press.ts`), `forms` (`playwright-forms.ts`) and `views` last (`playwright-views.ts`).
// Each pass names nodes by the indexes of the facts walk (`window.__KITVAS_NODES__`). A pass that
// throws leaves its field empty or null, and the next one still runs.
//
// The functions passed to `page.evaluate` use nothing from this module.

import { type PageFacts, REFLOW_VIEWPORT, SPACING_OVERRIDE } from '../../domain/page/facts.ts';
import type { PageReport } from '../../domain/page/page.ts';
import type { Pass } from '../../ports/browser.ts';
import { settle } from '../browser/settle.ts';
import { deepPasses } from './playwright-deep.ts';
import { focusWalk } from './playwright-facts-focus.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';
import { formsPass } from './playwright-forms.ts';
import { graphicsPass } from './playwright-graphics.ts';
import { pressPass } from './playwright-press.ts';
import { revealPass } from './playwright-reveal.ts';
import {
  newProblems,
  readSpacing,
  SLACK,
  type SpacingInput,
  textBlocks,
} from './playwright-spacing.ts';
import { statesPass } from './playwright-states.ts';
import { viewsPass } from './playwright-views.ts';

type Page = import('playwright-core').Page;

/** The style element of the spacing override, so it can be taken out again. */
const OVERRIDE_ID = 'kitvas-spacing-override';

export type PassVisit = { width: number; height: number; passes: readonly Pass[] };

/**
 * Runs in the page at the reflow size: the document's scroll width and the deepest nodes whose
 * right edge, or the text they hold, is past `edge`. A node inside something that keeps it in (a
 * scroller or a clipper below #root, or a fixed box) is exempt, and so is a fixed node.
 */
export function readReflow(edge: number): { scrollWidth: number; over: number[] } {
  const scope = window as unknown as FactsWindow;
  const nodes = scope.__KITVAS_NODES__ ?? [];
  const tools = scope.__KITVAS_TOOLS__;
  const root = document.getElementById('root');
  const held = new Map<Element, boolean>();
  const keepsIn = (element: Element): boolean => {
    const style = getComputedStyle(element);
    return style.position === 'fixed' || style.overflowX !== 'visible';
  };
  /** An ancestor below #root keeps the element in. */
  const heldIn = (element: Element): boolean => {
    const parent = element.parentElement;
    if (parent === null || root === null || parent === root || !root.contains(parent)) return false;
    const known = held.get(parent);
    if (known !== undefined) return known;
    const result = keepsIn(parent) || heldIn(parent);
    held.set(parent, result);
    return result;
  };
  const past = new Set<number>();
  const range = document.createRange();
  nodes.forEach((element, node) => {
    if (!element.isConnected) return;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) return;
    if (getComputedStyle(element).position === 'fixed' || heldIn(element)) return;
    let right = rect.right + window.scrollX;
    // A word that does not break runs out of its box without widening it.
    if (right <= edge && element.scrollWidth > element.clientWidth + 1) {
      for (const child of Array.from(element.childNodes)) {
        if (!(child instanceof Text) || child.data.trim() === '') continue;
        range.selectNodeContents(child);
        for (const line of Array.from(range.getClientRects())) {
          right = Math.max(right, line.right + window.scrollX);
        }
      }
    }
    // Visually hidden text (moved off screen or clipped to nothing) widens nothing a person sees.
    if (right > edge && tools?.hidden(element) !== true) past.add(node);
  });
  // The deepest: a node past the edge with another past the edge inside it is left out.
  const above = new Set<number>();
  for (const node of past) {
    for (
      let up = nodes[node]?.parentElement ?? null;
      up !== null && up !== root;
      up = up.parentElement
    ) {
      const at = tools === undefined ? nodes.indexOf(up) : tools.index(up);
      if (at !== -1) above.add(at);
    }
  }
  return {
    scrollWidth: document.documentElement.scrollWidth,
    over: Array.from(past)
      .filter((node) => !above.has(node))
      .sort((a, b) => a - b),
  };
}

/** Runs in the page. */
function addOverride({ id, css }: { id: string; css: string }): void {
  const style = document.createElement('style');
  style.id = id;
  style.textContent = css;
  document.head.append(style);
}

/** Runs in the page. */
function removeOverride(id: string): void {
  document.getElementById(id)?.remove();
}

/** The page at 320 × 568: its scroll width and the nodes past the edge. The size is put back. */
export async function reflowPass(
  page: Page,
  back: { width: number; height: number },
): Promise<PageFacts['reflow']> {
  await page.setViewportSize({ width: REFLOW_VIEWPORT.width, height: REFLOW_VIEWPORT.height });
  try {
    await page.evaluate(settle);
    return await page.evaluate(readReflow, REFLOW_VIEWPORT.width + SLACK);
  } finally {
    await page.setViewportSize(back);
    await page.evaluate(settle);
  }
}

/** WCAG 1.4.12: what is cut off or overlaps with SPACING_OVERRIDE and was not before it. */
export async function spacingPass(page: Page, facts: PageFacts): Promise<PageFacts['spacing']> {
  const input: SpacingInput = { blocks: textBlocks(facts), slack: SLACK };
  const before = await page.evaluate(readSpacing, input);
  await page.evaluate(addOverride, { id: OVERRIDE_ID, css: SPACING_OVERRIDE });
  try {
    await page.evaluate(settle);
    return newProblems(before, await page.evaluate(readSpacing, input));
  } finally {
    await page.evaluate(removeOverride, OVERRIDE_ID).catch(() => undefined);
  }
}

async function attempt<T>(run: () => Promise<T>, otherwise: T): Promise<T> {
  try {
    return await run();
  } catch {
    return otherwise;
  }
}

/**
 * The passes the visit asks for, in their fixed order; they need the facts' node list. `read` walks
 * the page again for each view the `views` pass opens (the walk's module reads SLACK from
 * `playwright-spacing.ts`).
 */
export async function runPasses(
  page: Page,
  visit: PassVisit,
  report: PageReport,
  read: () => Promise<PageFacts>,
): Promise<void> {
  const facts = report.facts;
  if (facts === null) return;
  const back = { width: visit.width, height: visit.height };
  if (visit.passes.includes('reflow')) {
    facts.reflow = await attempt(() => reflowPass(page, back), null);
  }
  if (visit.passes.includes('focus')) {
    facts.focus = await attempt(() => focusWalk(page), []);
  }
  if (visit.passes.includes('states')) {
    facts.states = await attempt(() => statesPass(page), []);
  }
  if (visit.passes.includes('deep')) {
    const unsure = report.contrastUnsure.map((entry) => entry.node);
    report.deep = await attempt(() => deepPasses(page, { ...back, unsure }), null);
  }
  if (visit.passes.includes('spacing')) {
    facts.spacing = await attempt(() => spacingPass(page, facts), null);
  }
  if (visit.passes.includes('reveal')) {
    facts.revealed = await attempt(() => revealPass(page), []);
  }
  if (visit.passes.includes('graphics')) {
    facts.graphics = await attempt(() => graphicsPass(page), []);
  }
  if (visit.passes.includes('press')) {
    const used = await attempt(() => pressPass(page, facts), { press: [], pressLeft: null });
    facts.press = used.press;
    facts.pressLeft = used.pressLeft;
  }
  if (visit.passes.includes('forms')) {
    const filled = await attempt(() => formsPass(page), { refused: [], left: 0 });
    facts.refused = filled.refused;
    report.leftOut.forms = filled.left;
  }
  if (visit.passes.includes('views')) {
    const opened = await attempt(() => viewsPass(page, read), { views: [], left: 0 });
    report.views = opened.views;
    report.leftOut.views = opened.left;
  }
}
