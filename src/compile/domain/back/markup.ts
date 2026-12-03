// A serialized markup read as its elements, in its order: what the package drew and what the
// compiler drew of an example, read side by side by `measured.ts`.

import { VOID } from './original.ts';

/**
 * An element of a markup: how deep it stands, its classes, its other attributes, and its own text
 * (what stands in it outside its elements; comments left out, white space as one space).
 */
export type Part = {
  tag: string;
  depth: number;
  classes: string[];
  attributes: Map<string, string>;
  text: string;
};

/** A comment, another `<!…>` part, a closing tag, an opening tag with its attributes, or text. */
const TOKEN =
  /<!--[\s\S]*?-->|<![^>]*>|<\/([A-Za-z][^\s/>]*)\s*>|<([A-Za-z][^\s/>]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>|([^<]+)/g;
const ATTRIBUTE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
/** The entities a serialized markup writes. */
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  nbsp: String.fromCharCode(160),
};

const decoded = (text: string): string =>
  text.replace(/&(amp|lt|gt|quot|nbsp);/g, (_all, name: string) => ENTITIES[name] ?? '');

/** The elements of a serialized markup in its order; names are lower case. */
export function elementsOf(html: string): Part[] {
  const elements: Part[] = [];
  const open: Part[] = [];
  for (const [, closing, tag, text = '', words] of html.matchAll(TOKEN)) {
    if (words !== undefined) {
      const inner = open.at(-1);
      if (inner !== undefined) inner.text += words;
      continue;
    }
    if (closing !== undefined) {
      const at = open.findLastIndex((one) => one.tag === closing.toLowerCase());
      if (at >= 0) open.length = at;
    }
    if (tag === undefined) continue;
    const name = tag.toLowerCase();
    const attributes = new Map<string, string>();
    for (const [, key = '', double, single, bare] of text.matchAll(ATTRIBUTE))
      attributes.set(key.toLowerCase(), decoded(double ?? single ?? bare ?? ''));
    const classes = (attributes.get('class') ?? '').split(/\s+/).filter(Boolean);
    attributes.delete('class');
    const element: Part = { tag: name, depth: open.length, classes, attributes, text: '' };
    elements.push(element);
    if (!VOID.has(name)) open.push(element);
  }
  return elements.map((one) => ({ ...one, text: decoded(one.text).replace(/\s+/g, ' ').trim() }));
}

/** The index past the element at `index` and every element inside it. */
export function endOf(elements: Part[], index: number): number {
  const depth = elements[index]?.depth ?? 0;
  const end = elements.findIndex((one, at) => at > index && one.depth <= depth);
  return end < 0 ? elements.length : end;
}

/**
 * The first element of `html` whose `mark` is `value`, then every element inside it, each as deep
 * as it stands below it; [] for none.
 */
export function rootOf(html: string, mark: string, value: string): Part[] {
  const elements = elementsOf(html);
  const root = elements.findIndex((one) => one.attributes.get(mark) === value);
  const depth = elements[root]?.depth;
  if (depth === undefined) return [];
  return elements
    .slice(root, endOf(elements, root))
    .map((one) => ({ ...one, depth: one.depth - depth }));
}
