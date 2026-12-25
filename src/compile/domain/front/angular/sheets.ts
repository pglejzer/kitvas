// Rule 11: a binding changes the look only when a sheet that styles the component can see it. The
// sheets are machine-written, so the reading of CSS is small: the selectors of every rule, with
// `@media`, `@supports`, `@layer` and `@container` blocks read through, and whether a rule sets a
// property other than a transition or an animation.

export type Sheets = {
  /** Classes a rule names while it sets a property that is no transition and no animation. */
  classes: ReadonlySet<string>;
  /** Attributes a selector names: `[name…]`, and `id` for a `#` selector. */
  attributes: ReadonlySet<string>;
};

type Seen = { classes: Set<string>; attributes: Set<string> };

const GROUPS = /^@(?:media|supports|layer|container|scope|document)\b/i;
const NAME = String.raw`(?:\\.|[\w-])+`;
/** The attributes a page names and wires parts by: rule 11 covers only these. */
const WIRING = /^(?:id|for|name|tabindex|role|aria-[a-z-]+|data-[a-z0-9-]+)$/;

/** `transition`, `animation` and their longhands, with or without a vendor prefix. */
const motion = (property: string): boolean =>
  /^(?:-[a-z]+-)?(?:transition|animation)(?:-|$)/i.test(property.trim());

/** The index of the quote that closes the one opened at `at`. */
function quoteEnd(css: string, at: number): number {
  const quote = css[at];
  let i = at + 1;
  while (i < css.length && css[i] !== quote) i += css[i] === '\\' ? 2 : 1;
  return i;
}

/** The index of the `}` that closes the `{` at `open`. */
function blockEnd(css: string, open: number): number {
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    const c = css[i];
    if (c === '"' || c === "'") i = quoteEnd(css, i);
    else if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return css.length;
}

/** What one rule's selector names. */
function named(selector: string, looks: boolean, into: Seen): void {
  const bare = selector.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  for (const [, attribute] of bare.matchAll(/\[\s*([\w-]+)/g))
    into.attributes.add((attribute ?? '').toLowerCase());
  const outside = bare.replace(/\[[^\]]*\]/g, '');
  if (/#[\w\\-]/.test(outside)) into.attributes.add('id');
  if (!looks) return;
  for (const [, name] of outside.matchAll(new RegExp(`\\.(${NAME})`, 'g')))
    into.classes.add((name ?? '').replace(/\\/g, ''));
}

/**
 * Reads a block's text: its own declarations, and the rules and groups inside it. `selector` is
 * null at the top of a sheet and inside a group, where a declaration belongs to no rule.
 */
function readBlock(css: string, selector: string | null, into: Seen): void {
  let looks = false;
  let start = 0;
  const declare = (text: string): void => {
    const colon = text.indexOf(':');
    if (selector !== null && colon > 0 && !motion(text.slice(0, colon))) looks = true;
  };
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (c === '"' || c === "'") i = quoteEnd(css, i);
    else if (c === ';') {
      declare(css.slice(start, i));
      start = i + 1;
    } else if (c === '{') {
      const end = blockEnd(css, i);
      const prelude = css.slice(start, i).trim();
      const inner = css.slice(i + 1, end);
      // A group is read through; a nested group of a rule keeps the rule's selector. Another
      // at-rule (`@keyframes`, `@font-face`, `@property`) names no element.
      if (prelude.startsWith('@')) {
        if (GROUPS.test(prelude)) readBlock(inner, selector, into);
      } else readBlock(inner, prelude, into);
      i = end;
      start = end + 1;
    }
  }
  declare(css.slice(start));
  if (selector !== null) named(selector, looks, into);
}

/** What the sheets that style one component name: its own `styles` and what the package's `shared` ones do. */
export function readSheets(styles: string[], shared?: Sheets): Sheets {
  const into: Seen = {
    classes: new Set(shared?.classes),
    attributes: new Set(shared?.attributes),
  };
  for (const style of styles) readBlock(style.replace(/\/\*[\s\S]*?\*\//g, ''), null, into);
  return into;
}

/** The attribute a bound property sets, for the properties a selector can name; null for others. */
function attributeOf(property: string): string | null {
  const known: Record<string, string> = {
    id: 'id',
    for: 'for',
    htmlFor: 'for',
    name: 'name',
    tabIndex: 'tabindex',
    tabindex: 'tabindex',
    role: 'role',
  };
  const found = known[property];
  if (found !== undefined) return found;
  return /^aria[A-Z]/.test(property) ? `aria-${property.slice(4).toLowerCase()}` : null;
}

/**
 * Whether a sheet of the component can see what a binding sets. `name` is the class or the
 * attribute the binding sets; with none (a whole `[class]`) or for any other kind of read, it is
 * seen.
 */
export function seenBy(sheets: Sheets, readBy: string, name: string | undefined): boolean {
  if (name === undefined || name === '') return true;
  if (readBy === 'class') return sheets.classes.has(name);
  if (readBy === 'attribute') {
    // Any attribute rule 11 does not cover (an SVG path's `d`, a `viewBox`) stays look.
    const attribute = name.toLowerCase();
    return !WIRING.test(attribute) || sheets.attributes.has(attribute);
  }
  if (readBy === 'property') {
    const attribute = attributeOf(name);
    return attribute === null || sheets.attributes.has(attribute);
  }
  return true;
}
