// The measure of text blocks that are cut off or overlap, shared by the `spacing` pass
// (`playwright-passes.ts`) and the `press` pass (`playwright-press.ts`).
//
// The functions passed to `page.evaluate` use nothing from this module.

import type { PageFacts } from '../../domain/page/facts.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';

/** A box or a scroll size past its edge by this much or less is rounding, not overflow. */
export const SLACK = 1;

export type SpacingInput = {
  /**
   * Text blocks: only blocks with one `parent` are compared for overlap. It is the parent node, or
   * in the `press` pass the layer the block scrolls with.
   */
  blocks: { node: number; parent: number }[];
  /** What no one sees, such as words for a screen reader alone: its text is no part of a block. */
  hidden: number[];
  slack: number;
};
export type SpacingRead = { clipped: number[]; pairs: [number, number][] };

/** The visible text blocks of the facts, each with its parent node, and the hidden nodes. */
export function spacingInput({ nodes }: PageFacts): SpacingInput {
  return {
    blocks: nodes.flatMap((node, at) =>
      node.text === null || node.hidden ? [] : [{ node: at, parent: node.parent }],
    ),
    hidden: nodes.flatMap((node, at) => (node.hidden ? [at] : [])),
    slack: SLACK,
  };
}

/**
 * Runs in the page: text blocks whose text is cut off, and pairs of text blocks of one `parent` that
 * overlap. Cut off: some of its text lies past the padding box of the block, or of an ancestor,
 * that cuts its overflow (hidden or clip) on that axis; or its text runs out of its own box on an
 * axis it does not cut. The block is named, never the box that cuts it. A text block's extent is
 * its box and its text. A block that is hidden now takes no part in an overlap.
 */
export function readSpacing({ blocks, hidden, slack }: SpacingInput): SpacingRead {
  const scope = window as unknown as FactsWindow;
  const nodes = scope.__KITVAS_NODES__ ?? [];
  const tools = scope.__KITVAS_TOOLS__;
  const cuts = (value: string): boolean => value === 'hidden' || value === 'clip';
  const range = document.createRange();
  const unseen = new Set<Node | undefined>(hidden.map((at) => nodes[at]));
  const textRects = (element: Element): DOMRect[] => {
    const walker = document.createTreeWalker(
      element,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      (node) => (unseen.has(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    );
    const rects: DOMRect[] = [];
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (!(text instanceof Text)) continue;
      // Run by run: only what is drawn counts, and white space can hang past a wrapped line's end.
      for (const match of text.data.matchAll(/\S+/g)) {
        range.setStart(text, match.index);
        range.setEnd(text, match.index + match[0].length);
        rects.push(...Array.from(range.getClientRects()));
      }
    }
    return rects.filter((rect) => rect.width > 0 && rect.height > 0);
  };
  type Edges = { left: number; top: number; right: number; bottom: number };
  type Cutter = Edges & { x: boolean; y: boolean };
  const cutters = new Map<Element, Cutter | null>();
  /** The padding box an element cuts its overflow to, and on which axes; null when on neither. */
  const cutterOf = (element: Element): Cutter | null => {
    const known = cutters.get(element);
    if (known !== undefined) return known;
    const style = getComputedStyle(element);
    const x = cuts(style.overflowX);
    const y = cuts(style.overflowY);
    let cutter: Cutter | null = null;
    if (x || y) {
      const rect = element.getBoundingClientRect();
      const side = (value: string): number => Number.parseFloat(value) || 0;
      cutter = {
        x,
        y,
        left: rect.left + side(style.borderLeftWidth),
        top: rect.top + side(style.borderTopWidth),
        right: rect.right - side(style.borderRightWidth),
        bottom: rect.bottom - side(style.borderBottomWidth),
      };
    }
    cutters.set(element, cutter);
    return cutter;
  };
  const scrolls = (value: string): boolean => value === 'auto' || value === 'scroll';
  /**
   * Some of the text lies past what the element, or an ancestor, cuts its overflow to. Above a
   * scroll box, an axis it scrolls is no longer cut: text out of its view is scrolled to.
   */
  const cutOff = (element: Element, rects: DOMRect[]): boolean => {
    let acrossCut = true;
    let downCut = true;
    for (let up: Element | null = element; up !== null; up = up.parentElement) {
      if (up === document.body) return false;
      const cutter = cutterOf(up);
      if (cutter !== null) {
        const past = rects.some(
          (rect) =>
            (acrossCut &&
              cutter.x &&
              (rect.right > cutter.right + slack || rect.left < cutter.left - slack)) ||
            (downCut &&
              cutter.y &&
              (rect.bottom > cutter.bottom + slack || rect.top < cutter.top - slack)),
        );
        if (past) return true;
      }
      const style = getComputedStyle(up);
      if (scrolls(style.overflowX)) acrossCut = false;
      if (scrolls(style.overflowY)) downCut = false;
      if (!acrossCut && !downCut) return false;
    }
    return false;
  };
  const clipped = new Set<number>();
  type Extent = Edges & { node: number };
  const groups = new Map<number, Extent[]>();
  for (const { node, parent } of blocks) {
    const element = nodes[node];
    if (element === undefined || !element.isConnected) continue;
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    // On an axis the block cuts, its text never shows past its box.
    const acrossOpen = !cuts(style.overflowX);
    const downOpen = !cuts(style.overflowY);
    // An SVG text's box is its glyphs; a Range also counts spacing `textLength` never draws.
    const rects = element instanceof SVGTextElement ? [box] : textRects(element);
    const spills = rects.some(
      (rect) =>
        (acrossOpen && (rect.right > box.right + slack || rect.left < box.left - slack)) ||
        (downOpen && (rect.bottom > box.bottom + slack || rect.top < box.top - slack)),
    );
    if (spills || cutOff(element, rects)) clipped.add(node);
    // Text that is cut away or hidden is seen by no one, so it overlaps nothing.
    if (tools?.hidden(element) === true) continue;
    const extent: Extent = {
      node,
      left: box.left,
      top: box.top,
      right: box.right,
      bottom: box.bottom,
    };
    for (const rect of rects) {
      if (acrossOpen) {
        extent.left = Math.min(extent.left, rect.left);
        extent.right = Math.max(extent.right, rect.right);
      }
      if (downOpen) {
        extent.top = Math.min(extent.top, rect.top);
        extent.bottom = Math.max(extent.bottom, rect.bottom);
      }
    }
    const group = groups.get(parent) ?? [];
    group.push(extent);
    groups.set(parent, group);
  }
  const pairs: [number, number][] = [];
  for (const group of groups.values()) {
    group.forEach((one, at) => {
      for (const other of group.slice(at + 1)) {
        const wide = Math.min(one.right, other.right) - Math.max(one.left, other.left);
        const tall = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
        if (wide > slack && tall > slack) {
          pairs.push([Math.min(one.node, other.node), Math.max(one.node, other.node)]);
        }
      }
    });
  }
  return { clipped: Array.from(clipped).sort((a, b) => a - b), pairs };
}

/** What a change made new: clipped text blocks, and the overlapping pairs. */
export function newProblems(
  before: SpacingRead,
  after: SpacingRead,
): NonNullable<PageFacts['spacing']> {
  const wasClipped = new Set(before.clipped);
  const pairKey = ([one, other]: [number, number]): string => `${one}:${other}`;
  const wasPaired = new Set(before.pairs.map(pairKey));
  return {
    clipped: [...new Set(after.clipped)]
      .filter((node) => !wasClipped.has(node))
      .sort((a, b) => a - b),
    overlapping: after.pairs
      .filter((pair) => !wasPaired.has(pairKey(pair)))
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
  };
}
