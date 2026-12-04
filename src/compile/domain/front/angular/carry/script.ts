// The text of a package's script read for its shape: where its strings, comments and regular
// expressions stand, its statements and a class's members, and the names a piece of it reads.
// Nothing of it runs.

/** A part of a text: from `start` up to `end`. */
export type Span = { start: number; end: number };

/** A name as a script writes one. */
export const ID = String.raw`[\p{ID_Start}$_][\p{ID_Continue}$]*`;

/**
 * A name a piece reads: none after `.`, `?.` or `#` (a member, or a private one); one after `...`
 * is spread, so it is read.
 */
const READ = new RegExp(String.raw`(?<![\p{ID_Continue}$#]|(?<!\.\.)\.)${ID}`, 'gu');
const PART_OF_NAME = /[\p{ID_Continue}$]/u;
const SPACE = /\s/;

/** After these a `/` starts a regular expression: an operator, or a word that takes a value. */
const OPERATORS = '(,=:[!&|?{};+-*%<>~^';
const TAKES_VALUE = new Set([
  'return',
  'typeof',
  'case',
  'do',
  'else',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'throw',
  'yield',
  'await',
  'instanceof',
]);

/**
 * `text` with the inside of each string, template text, comment and regular expression blanked,
 * each character in its place: what is left is code, so its brackets and names are the code's own.
 * The code in a template's `${…}` stays, its `${` and `}` blanked; a line break stays a line break.
 */
export function masked(text: string): string {
  const out = text.split('');
  const blank = (from: number, to: number): void => {
    for (let at = from; at < Math.min(to, out.length); at += 1) if (out[at] !== '\n') out[at] = ' ';
  };
  // For each `${` a template holds open, the braces opened inside it.
  const braces: number[] = [];
  let last = '';
  let word = '';
  /** Template text from `from` to its end or its next `${`: the place after either. */
  const template = (from: number): number => {
    let to = from;
    while (to < text.length && text[to] !== '`' && !(text[to] === '$' && text[to + 1] === '{'))
      to += text[to] === '\\' ? 2 : 1;
    blank(from, to);
    word = '';
    if (text[to] === '`') {
      last = '`';
      return to + 1;
    }
    // The `${` and the `}` that closes it are the template's, not the code's brackets.
    blank(to, to + 2);
    braces.push(0);
    last = '{';
    return to + 2;
  };
  let at = 0;
  while (at < text.length) {
    const c = text[at] ?? '';
    const next = text[at + 1] ?? '';
    if (c === '"' || c === "'") {
      let to = at + 1;
      while (to < text.length && text[to] !== c && text[to] !== '\n')
        to += text[to] === '\\' ? 2 : 1;
      blank(at + 1, to);
      at = to + 1;
      last = c;
      word = '';
      continue;
    }
    if (c === '`') {
      at = template(at + 1);
      continue;
    }
    if (c === '/' && next === '/') {
      const end = text.indexOf('\n', at);
      const to = end < 0 ? text.length : end;
      blank(at, to);
      at = to;
      continue;
    }
    if (c === '/' && next === '*') {
      const end = text.indexOf('*/', at + 2);
      const to = end < 0 ? text.length : end + 2;
      blank(at, to);
      at = to;
      continue;
    }
    if (c === '/' && (last === '' || OPERATORS.includes(last) || TAKES_VALUE.has(word))) {
      let to = at + 1;
      let inClass = false;
      while (to < text.length && text[to] !== '\n' && (inClass || text[to] !== '/')) {
        if (text[to] === '\\') to += 1;
        else if (text[to] === '[') inClass = true;
        else if (text[to] === ']') inClass = false;
        to += 1;
      }
      if (text[to] === '/') {
        blank(at + 1, to);
        to += 1;
        while (PART_OF_NAME.test(text[to] ?? '')) to += 1;
        at = to;
        last = ')';
        word = '';
        continue;
      }
    }
    const top = braces.length - 1;
    if (c === '{' && top >= 0) braces[top] = (braces[top] ?? 0) + 1;
    if (c === '}' && top >= 0) {
      if (braces[top] === 0) {
        braces.pop();
        blank(at, at + 1);
        at = template(at + 1);
        continue;
      }
      braces[top] = (braces[top] ?? 1) - 1;
    }
    if (PART_OF_NAME.test(c)) {
      word = PART_OF_NAME.test(text[at - 1] ?? '') ? word + c : c;
      last = c;
    } else if (!SPACE.test(c)) {
      last = c;
      word = '';
    }
    at += 1;
  }
  return out.join('');
}

/** The place of the bracket that closes the one at `at` in masked code; -1 when none does. */
export function closing(code: string, at: number): number {
  let depth = 0;
  for (let place = at; place < code.length; place += 1) {
    const c = code[place];
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') {
      depth -= 1;
      if (depth === 0) return place;
    }
  }
  return -1;
}

/**
 * What after a closing brace makes the statement go on: an operator, `;`, or a word that does (an
 * import's or an export's `from` too).
 */
const GOES_ON =
  /\s*(?:[;),.?:\]=+*/%&|^<>!-]|(?:else|catch|finally|while|instanceof|in|as|from)(?![\p{ID_Continue}$]))/uy;
/** What after a semicolon makes the statement go on: the rest of an `if` or a `try`. */
const AFTER_SEMICOLON = /\s*(?:else|catch|finally)(?![\p{ID_Continue}$])/uy;

/** The end of `code` before `to` with the spaces before it left out. */
const trimmedEnd = (code: string, from: number, to: number): number => {
  let end = to;
  while (end > from && SPACE.test(code[end - 1] ?? '')) end -= 1;
  return end;
};

/**
 * The statements of masked code between `from` and `to` (a module's, a body's), or a class's
 * members: each ends at a `;` or a `}` that closes it at its own depth. Where it is unclear, two
 * statements stay one piece: never is one split in two.
 */
export function pieces(code: string, from: number, to: number): Span[] {
  const found: Span[] = [];
  let depth = 0;
  let start = -1;
  for (let at = from; at < to; at += 1) {
    const c = code[at] ?? '';
    if (start < 0) {
      if (SPACE.test(c) || c === ';') continue;
      start = at;
    }
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') depth -= 1;
    if (depth !== 0) continue;
    const after = c === ';' ? AFTER_SEMICOLON : c === '}' ? GOES_ON : null;
    if (after === null) continue;
    after.lastIndex = at + 1;
    if (after.test(code)) continue;
    found.push({ start, end: at + 1 });
    start = -1;
  }
  if (start >= 0) found.push({ start, end: trimmedEnd(code, start, to) });
  return found;
}

/** The parts of masked code between `from` and `to` that commas at its own depth part. */
export function listed(code: string, from: number, to: number): Span[] {
  const found: Span[] = [];
  let depth = 0;
  let start = from;
  for (let at = from; at <= to; at += 1) {
    const c = at === to ? ',' : (code[at] ?? '');
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') depth -= 1;
    if (c !== ',' || depth !== 0) continue;
    let first = start;
    while (first < at && SPACE.test(code[first] ?? '')) first += 1;
    const end = trimmedEnd(code, first, at);
    if (end > first) found.push({ start: first, end });
    start = at + 1;
  }
  return found;
}

/** Each name masked code reads (a member's name after `.` is none of them), once each. */
export const namesIn = (code: string): Set<string> =>
  new Set([...code.matchAll(READ)].map((match) => match[0]));
