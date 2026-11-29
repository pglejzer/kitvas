// What a file's component returns (ADR 0104): the root of a section or of a thing. A file's first
// element with no JSX parent is not it whenever a statement above the `return` holds JSX
// (`const cells = ITEMS.map((item) => <div … />)`), so the root is read from the code: the element
// stands where a `return` of the component gives it. Pure, over the tokens of the 4a scanner.

import { componentOf, type Fn, statementsIn } from '../carry/statements.ts';
import { charAt, closes, isArrow, openOf, opens, type Reader, wordAt } from '../list/path.ts';
import { jsTokens } from '../tsx/tsx-reader.ts';
import { contextOf, functionBodyOf, parentOf } from './subtree.ts';

/** Where the body of `fn` starts: its `{`, or what an arrow without braces gives. */
function bodyStart(file: Reader, fn: Fn, last: number): number {
  if (fn.body !== null) return file.tokens[fn.body.open]?.start ?? -1;
  let depth = 0;
  for (let k = isArrow(file, fn.params.to) ? fn.params.to : fn.params.to + 1; k <= last; k += 1) {
    if (depth === 0 && isArrow(file, k)) return file.tokens[k + 2]?.start ?? -1;
    const char = charAt(file, k);
    if (opens(char)) depth += 1;
    else if (closes(char)) depth -= 1;
  }
  return -1;
}

/** The punctuation at `k` when it stands right against the token at `beside`; else `''`. */
function touching(file: Reader, k: number, beside: number): string {
  const [first, second] = k < beside ? [k, beside] : [beside, k];
  return file.tokens[first]?.end === file.tokens[second]?.start ? charAt(file, k) : '';
}

/** A `=` at `k` that gives a value to a name: none of `==`, `!=`, `<=`, `>=` and `=>`. */
function assigns(file: Reader, k: number): boolean {
  const before = touching(file, k - 1, k);
  const after = touching(file, k + 1, k);
  if (after === '=' || after === '>') return false;
  return before !== '=' && before !== '!' && before !== '<' && before !== '>';
}

/**
 * Whether the value at token `index` is what its function gives: walking back over the
 * expression, a `return` (or the `=>` of an arrow without braces) comes before anything that
 * holds the value instead: a name it is given to, a list, an object, another argument.
 */
function given(file: Reader, index: number): boolean {
  for (let k = index - 1; k >= 0; k -= 1) {
    if (wordAt(file, k) === 'return') return true;
    const char = charAt(file, k);
    if (closes(char)) {
      // A whole group before the value: over it in one step.
      k = openOf(file, k);
      if (k < 0) return false;
    } else if (char === '{' || char === '[' || char === ';' || char === ',') {
      return false;
    } else if (char === '>' && isArrow(file, k - 1)) {
      return true;
    } else if (char === '=' && assigns(file, k)) {
      return false;
    }
  }
  return false;
}

/**
 * Whether the element whose `<` is at `at` is one the component `name` of the file returns: it
 * has no element around it (the children of a returned fragment count, what an expression inside
 * the fragment gives does not), the innermost function it is written in is the one the module's
 * statement declaring `name` makes, and it stands where that function's `return` gives it. A
 * section may return one for each state. `false` for a component the reader cannot find (a call
 * around it, as `memo(…)` is).
 */
export function returnedAt(text: string, at: number, name: string): boolean {
  let top = at;
  for (let parent = parentOf(text, top); parent !== null; parent = parentOf(text, top)) {
    if (text.charAt(parent + 1) !== '>' || contextOf(text, top) !== 'plain') return false;
    top = parent;
  }
  const file: Reader = { text, tokens: jsTokens(text, 0, true) };
  const index = file.tokens.findIndex((token) => token.kind === 'jsx' && token.start === top);
  const holder = statementsIn(file, 0, file.tokens.length).find((one) =>
    one.declares.includes(name),
  );
  if (holder === undefined || index < holder.first || index > holder.last) return false;
  const fn = componentOf(file, holder);
  if (fn === null) return false;
  if (functionBodyOf(text, top)?.start !== bodyStart(file, fn, holder.last)) return false;
  return given(file, index);
}
