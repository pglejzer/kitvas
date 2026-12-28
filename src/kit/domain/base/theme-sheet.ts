// A theme sheet: a stylesheet whose every rule is for the page's root and sets only custom
// properties. Pure.

/**
 * A custom property of a theme. `valueOnly`: a `var()` of its name on the page's root does not give
 * `value`: the property holds only a colour's channels (`24, 103, 192`), which the sheets read as
 * `rgb(var(--x))`, and `value` is that whole colour, or it stands on a class and not on the root.
 */
export type ThemeProperty = { name: string; value: string; valueOnly?: true };

export const COMMENT = /\/\*[\s\S]*?\*\//g;
/** A rule with no block inside it: its selectors and its body. */
export const RULE = /([^{}]*)\{([^{}]*)\}/g;
/** `:host` is the root of a shadow tree: a sheet written for both names it beside the page's root. */
const ROOTS = new Set(['html', ':root', 'body', ':host']);
const PROPERTY = /^--[A-Za-z0-9_-]+$/;

/**
 * `text` cut at each character `at` matches that stands outside parentheses and quotes, each part
 * trimmed, the empty ones dropped.
 */
export function splitTop(text: string, at: RegExp): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (quote !== '') {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth -= 1;
    } else if (depth === 0 && at.test(char)) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim()).filter((part) => part !== '');
}

/**
 * The custom properties of a theme sheet in the order it sets them, a property set twice with its
 * last value; `undefined` for a sheet that is not one: any rule for something other than `html`,
 * `:root`, `body` or `:host`, any declaration that is no custom property, any at-rule, or no
 * property at all.
 */
export function themeProperties(css: string): ThemeProperty[] | undefined {
  const text = css.replace(COMMENT, () => '');
  // What no rule accounts for (an at-rule, a block that never closes) is no theme sheet.
  if (text.replace(RULE, () => '').trim() !== '') return undefined;
  const found = new Map<string, string>();
  for (const [, selectors = '', body = ''] of text.matchAll(RULE)) {
    const list = splitTop(selectors, /,/);
    if (list.length === 0 || !list.every((selector) => ROOTS.has(selector))) return undefined;
    for (const declaration of splitTop(body, /;/)) {
      const colon = declaration.indexOf(':');
      const name = declaration.slice(0, colon).trim();
      if (colon < 0 || !PROPERTY.test(name)) return undefined;
      found.set(name, declaration.slice(colon + 1).trim());
    }
  }
  return found.size === 0 ? undefined : [...found].map(([name, value]) => ({ name, value }));
}
