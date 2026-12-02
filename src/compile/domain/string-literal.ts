// A string literal of the source's script read as its value: where its quote closes, and each
// escape read as the language reads it. Reading only: nothing of the text runs.

/** The quotes a string of the script opens with. */
export const QUOTES = '"\'`';

const ESCAPE = /\\(?:u\{([\da-f]+)\}|u([\da-f]{4})|x([\da-f]{2})|([\s\S]))/gi;
const SIMPLE: Record<string, string> = { n: '\n', r: '\r', t: '\t' };

/** The index of the quote that closes the one at `at`; -1 when none does. */
export function quoteEnd(text: string, at: number): number {
  const quote = text.charAt(at);
  for (let i = at + 1; i < text.length; i += 1) {
    const c = text.charAt(i);
    if (c === '\\') i += 1;
    else if (c === quote) return i;
  }
  return -1;
}

/** The value of a string literal that is the whole of `text`; null when it is no plain string. */
export function stringOf(text: string): string | null {
  const quote = text.charAt(0);
  if (text.length < 2 || !QUOTES.includes(quote)) return null;
  if (quoteEnd(text, 0) !== text.length - 1) return null;
  const body = text.slice(1, -1);
  // A backtick string with a substitution is code.
  if (quote === '`' && /\$\{/.test(body)) return null;
  const decoded = (
    _all: string,
    braced: string | undefined,
    four: string | undefined,
    two: string | undefined,
    one: string | undefined,
  ): string => {
    const code = braced ?? four ?? two;
    if (code !== undefined) return String.fromCodePoint(Number.parseInt(code, 16));
    return SIMPLE[one ?? ''] ?? one ?? '';
  };
  return body.replace(ESCAPE, decoded);
}
