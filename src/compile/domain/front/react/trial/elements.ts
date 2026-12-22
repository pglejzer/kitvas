// Where a tag of an example's JSX ends, and the elements its code writes side by side.

/** The index right after the tag that starts at `at` (`<Name …>`, `</Name>`, `<Name … />`): a `>` in a quoted or a braced value ends no tag. */
export function tagEnd(code: string, at: number): number {
  let depth = 0;
  let quoted = false;
  let i = at;
  for (; i < code.length && (quoted || depth > 0 || code[i] !== '>'); i++) {
    if (code[i] === '"') quoted = !quoted;
    else if (!quoted && code[i] === '{') depth++;
    else if (!quoted && code[i] === '}') depth--;
  }
  return i + 1;
}

/** The elements that stand side by side at the top of `code`, each whole, in order: words and `{…}` between them are left out. */
export function elementsOf(code: string): string[] {
  const found: string[] = [];
  let braces = 0;
  let open = 0;
  let from = 0;
  for (let i = 0; i < code.length; i++) {
    if (code[i] === '{') braces++;
    else if (code[i] === '}') braces--;
    else if (code[i] === '<' && braces === 0) {
      const end = tagEnd(code, i);
      if (open === 0) from = i;
      if (code[i + 1] === '/') open--;
      else if (code[end - 2] !== '/') open++;
      if (open === 0) found.push(code.slice(from, end));
      i = end - 1;
    }
  }
  return found;
}

/** Where the first element named `name` starts, never one whose longer name starts with it. */
const startOf = (name: string, code: string): number =>
  code.search(new RegExp(`<${name}(?=[\\s>/])`));

/** The opening tag of the first element named `name` in `code`. */
export function tagOf(name: string, code: string): string {
  const at = startOf(name, code);
  return code.slice(at, tagEnd(code, at));
}

/** The first element named `name` in `code`, whole: '' when the code writes none. */
export function elementOf(name: string, code: string): string {
  const [own = ''] = elementsOf(code.slice(startOf(name, code)));
  return own;
}

/** What the first element named `name` in `code` holds: '' for one that closes itself. */
export function heldIn(name: string, code: string): string {
  const own = elementOf(name, code);
  return own.slice(tagEnd(own, 0), own.lastIndexOf('</'));
}
