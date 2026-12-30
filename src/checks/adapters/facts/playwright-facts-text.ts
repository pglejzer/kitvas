// Runs in the page, after the facts walk: the text facts of its text blocks. A text block is a
// non-inline element whose children in the flow are all inline; it counts its whole inline
// content. Lines are those a person reads: its text's line boxes (`Range.getClientRects`) and the
// boxes of its atomic inline children (chips) on them, and the characters on the widest line are
// the characters of the text and of its chips times the widest line's share of the summed widths:
// spike 2 found that within one character of a per-character count, where characters ÷ lines was
// up to 12 off.
//
// Everything here is serialized into the page: it uses no name from outside the function, only
// the node list the walk left on `window` (`playwright-facts-walk.ts`).

import type { TextFacts } from '../../domain/page/facts.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';

export type TextRead = { node: number; text: TextFacts };

export function readTexts(): TextRead[] {
  const nodes = (window as unknown as FactsWindow).__KITVAS_NODES__ ?? [];
  // Elements whose content is no text of the page: never a text block, never counted in one.
  const ATOMIC = new Set([
    'svg',
    'math',
    'select',
    'textarea',
    'input',
    'img',
    'video',
    'audio',
    'canvas',
    'iframe',
    'object',
    'embed',
    'picture',
    'script',
    'style',
    'template',
    'noscript',
  ]);
  /**
   * The text nodes of an element's inline content, its words (a space for each `br`) and its chips;
   * null when a child in the flow is a block. A child out of the flow (absolute, fixed, display none)
   * is left out. An atomic inline child (inline-block, inline-flex) is an object on the line and a
   * text block of its own; it is a chip: the text's own lines count its box and its characters.
   */
  const inlineTexts = (
    element: Element,
  ): { texts: Text[]; words: string[]; chips: Element[] } | null => {
    const texts: Text[] = [];
    const words: string[] = [];
    const chips: Element[] = [];
    const visit = (parent: Element): boolean => {
      for (const child of Array.from(parent.childNodes)) {
        if (child instanceof Text) {
          texts.push(child);
          words.push(child.data);
          continue;
        }
        if (!(child instanceof Element)) continue;
        if (child.tagName === 'BR') {
          words.push(' ');
          continue;
        }
        const style = getComputedStyle(child);
        if (style.display === 'none') continue;
        if (style.position === 'absolute' || style.position === 'fixed') continue;
        if (style.display === 'inline' || style.display === 'contents') {
          if (!ATOMIC.has(child.tagName.toLowerCase()) && !visit(child)) return false;
          continue;
        }
        if (!style.display.startsWith('inline')) return false;
        if (!ATOMIC.has(child.tagName.toLowerCase())) chips.push(child);
      }
      return true;
    };
    return visit(element) ? { texts, words, chips } : null;
  };
  /** The first word of a text node that a line break cuts, with `|` at the cut; null when none. */
  const cutWord = (text: Text): string | null => {
    const part = document.createRange();
    for (const match of text.data.matchAll(/\S+/g)) {
      const word = match[0];
      const start = match.index ?? 0;
      part.setStart(text, start);
      part.setEnd(text, start + word.length);
      if (word.length < 2 || part.getClientRects().length < 2) continue;
      for (let at = 1; at < word.length; at += 1) {
        part.setStart(text, start + at - 1);
        part.setEnd(text, start + at);
        const before = part.getBoundingClientRect();
        part.setStart(text, start + at);
        part.setEnd(text, start + at + 1);
        const after = part.getBoundingClientRect();
        if (Math.abs(after.top - before.top) <= before.height / 2) continue;
        // A line that ends at a hyphen or a dash cuts no word.
        if (/[-‐‑‒–—­]/.test(word.charAt(at - 1))) continue;
        return `${word.slice(0, at)}|${word.slice(at)}`;
      }
    }
    return null;
  };
  const range = document.createRange();
  const measure = (element: Element): TextFacts | null => {
    const display = getComputedStyle(element).display;
    if (display === 'inline' || display === 'contents') return null;
    if (ATOMIC.has(element.tagName.toLowerCase())) return null;
    const inline = inlineTexts(element);
    if (inline === null) return null;
    const { texts, words, chips } = inline;
    const collapsed = words.join('').replace(/\s+/g, ' ').trim();
    if (collapsed === '') return null;
    // Each rect of the text joins the line whose band holds its middle; all make up its range.
    const lines: { top: number; bottom: number; width: number }[] = [];
    const edges = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    const addToLine = (rect: DOMRect): void => {
      const middle = rect.top + rect.height / 2;
      const line = lines.find((entry) => middle >= entry.top && middle <= entry.bottom);
      if (line === undefined) {
        lines.push({ top: rect.top, bottom: rect.bottom, width: rect.width });
      } else {
        line.width += rect.width;
        line.top = Math.min(line.top, rect.top);
        line.bottom = Math.max(line.bottom, rect.bottom);
      }
    };
    for (const text of texts) {
      if (text.data.trim() === '') continue;
      range.selectNodeContents(text);
      for (const rect of Array.from(range.getClientRects())) {
        if (rect.width <= 0 || rect.height <= 0) continue;
        edges.left = Math.min(edges.left, rect.left);
        edges.top = Math.min(edges.top, rect.top);
        edges.right = Math.max(edges.right, rect.right);
        edges.bottom = Math.max(edges.bottom, rect.bottom);
        addToLine(rect);
      }
    }
    // A chip sits on a line of the text: its box and its characters belong to that line.
    let chipChars = 0;
    for (const chip of chips) {
      const rect = chip.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      chipChars += (chip.textContent ?? '').replace(/\s+/g, ' ').trim().length;
      addToLine(rect);
    }
    const total = lines.reduce((sum, line) => sum + line.width, 0);
    const widest = lines.reduce((most, line) => Math.max(most, line.width), 0);
    const chars = collapsed.length;
    let broken: string | null = null;
    for (const text of texts) {
      broken = cutWord(text);
      if (broken !== null) break;
    }
    // Page coordinates, as a node's box; the element's own box when no line could be measured.
    const { left, top, right, bottom } = lines.length > 0 ? edges : element.getBoundingClientRect();
    const round = (value: number): number => Math.round(value * 100) / 100;
    return {
      chars,
      lines: Math.max(1, lines.length),
      longest: total > 0 ? Math.round(((chars + chipChars) * widest) / total) : chars,
      sample: collapsed.slice(0, 80),
      whole: collapsed,
      range: [
        round(left + window.scrollX),
        round(top + window.scrollY),
        round(right - left),
        round(bottom - top),
      ],
      broken,
    };
  };
  const reads: TextRead[] = [];
  nodes.forEach((element, node) => {
    try {
      const text = measure(element);
      if (text !== null) reads.push({ node, text });
    } catch {
      // A block that cannot be measured keeps no text facts.
    }
  });
  return reads;
}
