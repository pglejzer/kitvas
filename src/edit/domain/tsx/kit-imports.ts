// The kit import follows use (spec 4b, decision 8; plan 14, task B1). After a structural op the
// file's import from the kit entry names exactly the kit components the file uses. No other import
// is ever touched, and the import keeps the way it is written (one line or several, quotes, order
// of the names that stay).
//
// What the file uses is read without a parser: the 4a reader's `openingTags` gives every JSX tag,
// and a small walk in the reader's manner collects the names written as code, never those in a
// string, a comment, a regular expression or JSX text.

import type { OffsetMap } from '../types.ts';
import {
  compareNames,
  editStatement,
  newImport,
  type Spec,
  type Splice,
  type Statement,
  spliced,
} from './import-edit.ts';
import { isSpace, openAt, openingTags, skipRegex, skipString } from './tsx-reader.ts';

/** A name written as code, and where. */
type Word = { name: string; at: number; end: number };
type Scanner = { text: string; tags: ReadonlySet<number>; words: Word[] };
/** `reads`: each name `uses` holds, where it is written (a tag root just after its `<`). */
type Facts = { statements: Statement[]; uses: Set<string>; declared: Set<string>; reads: Word[] };

const WORD = /[\w$\u0080-￿]+/y;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
/** Words after which a value starts, so a `/` there opens a regular expression. */
const BEFORE_VALUE = new Set(
  'return yield await case default typeof void delete throw new in of do else instanceof'.split(
    ' ',
  ),
);
const DECLARES = new Set(['const', 'let', 'var', 'function', 'class', 'interface', 'type', 'enum']);
const IMPORT =
  /import(\s+type)?\s+((?:[A-Za-z_$][\w$]*\s*,\s*)?(?:\{[^}]*\}|\*\s*as\s+[A-Za-z_$][\w$]*)|[A-Za-z_$][\w$]*)\s*from\s*(['"])([^'"\r\n]*)\3([ \t]*;)?/y;
const SPEC = /(type\s+)?([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?/y;

function matchAt(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

// The walk below follows `tsx-reader.ts`, whose helpers are its own. It does not decide what JSX
// is: a `<` is an element exactly when the reader's `openingTags` found one there.

function scanTemplate(scan: Scanner, at: number): number {
  const { text } = scan;
  let i = at + 1;
  while (i < text.length) {
    const char = text.charAt(i);
    if (char === '\\') i += 2;
    else if (char === '`') return i + 1;
    else if (char === '$' && text.charAt(i + 1) === '{') i = scanCode(scan, i + 2, false);
    else i += 1;
  }
  return text.length;
}

/** Code from `from` to just after the `}` that closes it, or to the end with `toEnd`. */
function scanCode(scan: Scanner, from: number, toEnd: boolean): number {
  const { text } = scan;
  let depth = 0;
  let value = false;
  let i = from;
  while (i < text.length) {
    const char = text.charAt(i);
    const next = text.charAt(i + 1);
    if (isSpace(char)) {
      i += 1;
    } else if (char === '"' || char === "'") {
      i = skipString(text, i);
      value = true;
    } else if (char === '`') {
      i = scanTemplate(scan, i);
      value = true;
    } else if (char === '/' && next === '/') {
      const end = text.indexOf('\n', i);
      i = end < 0 ? text.length : end;
    } else if (char === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 ? text.length : end + 2;
    } else if (char === '/') {
      const end: number = value ? -1 : skipRegex(text, i);
      value = end >= 0;
      i = end >= 0 ? end : i + 1;
    } else if (char === '{') {
      depth += 1;
      value = false;
      i += 1;
    } else if (char === '}') {
      if (depth === 0 && !toEnd) return i + 1;
      depth = Math.max(0, depth - 1);
      value = false;
      i += 1;
    } else if (char === '<' && scan.tags.has(i)) {
      i = scanElement(scan, i);
      value = true;
    } else if (char === '<' && !value && next === '>') {
      i = scanChildren(scan, i + 2);
      value = true;
    } else {
      const word = matchAt(WORD, text, i)?.[0] ?? null;
      if (word === null) {
        value = char === ')' || char === ']';
        i += 1;
      } else {
        if (IDENTIFIER.test(word)) scan.words.push({ name: word, at: i, end: i + word.length });
        value = !BEFORE_VALUE.has(word);
        i += word.length;
      }
    }
  }
  return text.length;
}

/**
 * The code in an element's prop values, spreads and children. Its tag names are counted from the
 * tags. A spread is no attribute: it stands in a gap between them, and `{...rest}` reads `rest`.
 */
function scanElement(scan: Scanner, at: number): number {
  const { text } = scan;
  const open = openAt(text, at);
  if (open === null) return at + 1;
  let i = open.nameEnd;
  for (const attr of [...open.attrs, null]) {
    const gapEnd = attr?.span.start ?? open.end;
    for (let k = text.indexOf('{', i); k >= 0 && k < gapEnd; k = text.indexOf('{', i)) {
      i = scanCode(scan, k + 1, false);
    }
    if (attr === null) break;
    const start = attr.value?.start;
    if (start !== undefined && text.charAt(start) === '{') scanCode(scan, start + 1, false);
    else if (start !== undefined && scan.tags.has(start)) scanElement(scan, start);
    i = attr.span.end;
  }
  return open.selfClosing ? open.end : scanChildren(scan, open.end);
}

/** JSX children up to the end of the closing tag; their text is passed over. */
function scanChildren(scan: Scanner, from: number): number {
  const { text } = scan;
  let i = from;
  while (i < text.length) {
    const char = text.charAt(i);
    if (char === '{') {
      i = scanCode(scan, i + 1, false);
    } else if (char !== '<') {
      i += 1;
    } else if (text.charAt(i + 1) === '/') {
      const end = text.indexOf('>', i);
      return end < 0 ? text.length : end + 1;
    } else if (scan.tags.has(i)) {
      i = scanElement(scan, i);
    } else if (text.charAt(i + 1) === '>') {
      i = scanChildren(scan, i + 2);
    } else {
      i += 1;
    }
  }
  return text.length;
}

function skipBlank(text: string, from: number, to: number): number {
  let i = from;
  while (i < to && isSpace(text.charAt(i))) i += 1;
  return i;
}

/** The names between `{` and `}`; `null` when anything else is there (a comment). */
function specsOf(text: string, open: number, close: number): Spec[] | null {
  const specs: Spec[] = [];
  let i = skipBlank(text, open + 1, close);
  while (i < close) {
    const match = matchAt(SPEC, text, i);
    const imported = match?.[2];
    if (match === null || imported === undefined || i + match[0].length > close) return null;
    const end = i + match[0].length;
    const local = match[3] ?? imported;
    specs.push({ start: i, end, imported, local, type: match[1] !== undefined });
    i = skipBlank(text, end, close);
    if (i < close) {
      if (text.charAt(i) !== ',') return null;
      i = skipBlank(text, i + 1, close);
    }
  }
  return specs;
}

/** The statement of the `import` word at `at`; `null` for `import(…)` or `import.meta`. */
function readImport(text: string, at: number): Statement | null {
  const match = matchAt(IMPORT, text, at);
  const clause = match?.[2];
  if (match === null || clause === undefined) return null;
  const clauseAt = skipBlank(text, at + 'import'.length + (match[1]?.length ?? 0), text.length);
  const statement: Statement = {
    start: at,
    end: at + match[0].length,
    source: match[4] ?? '',
    quote: match[3] ?? "'",
    semicolon: match[5] !== undefined,
    typeOnly: match[1] !== undefined,
    bracesOnly: clause.startsWith('{'),
    named: null,
    unreadable: false,
    defaultName: null,
    namespace: null,
    locals: [],
  };
  const first = /^[A-Za-z_$][\w$]*/.exec(clause)?.[0];
  if (first !== undefined) {
    statement.defaultName = first;
    statement.locals.push(first);
  }
  const namespace = /\*\s*as\s+([A-Za-z_$][\w$]*)/.exec(clause)?.[1];
  if (namespace !== undefined) {
    statement.namespace = namespace;
    statement.locals.push(namespace);
  }
  const open = clause.indexOf('{');
  if (open >= 0) {
    const close = clauseAt + clause.indexOf('}');
    const specs = specsOf(text, clauseAt + open, close);
    if (specs === null) statement.unreadable = true;
    else {
      statement.named = { open: clauseAt + open, close, specs };
      statement.locals.push(...specs.map((spec) => spec.local));
    }
  }
  return statement;
}

function previousChar(text: string, at: number): { char: string; at: number } {
  let i = at - 1;
  while (i >= 0 && isSpace(text.charAt(i))) i -= 1;
  return { char: text.charAt(i), at: i };
}

/** `a.Card`, `a?.Card`: a property, not the name. `...Card` is the name. */
function isProperty(text: string, word: Word): boolean {
  const before = previousChar(text, word.at);
  return before.char === '.' && text.charAt(before.at - 1) !== '.';
}

/** `{ Card: 1 }`, `{ Card?: string }`: an object or type key, not the name. */
function isKey(text: string, word: Word): boolean {
  const before = previousChar(text, word.at);
  if (before.at < 0 || !'{,;'.includes(before.char)) return false;
  let i = skipBlank(text, word.end, text.length);
  if (text.charAt(i) === '?') i = skipBlank(text, i + 1, text.length);
  return text.charAt(i) === ':' && text.charAt(i + 1) !== ':';
}

/** `Card` for `Card.Header`; tag roots that name a variable (capitalised, or before a `.`). */
function tagRoot(name: string): string | null {
  const root = name.split('.')[0] ?? '';
  return /^[A-Z]/.test(root) || name.includes('.') ? root : null;
}

function factsOf(text: string): Facts {
  const tags = openingTags(text);
  const scan: Scanner = { text, tags: new Set(tags), words: [] };
  scanCode(scan, 0, true);
  const statements: Statement[] = [];
  for (const word of scan.words) {
    const statement = word.name === 'import' ? readImport(text, word.at) : null;
    if (statement !== null) statements.push(statement);
  }
  const inImport = (at: number): boolean =>
    statements.some((statement) => at >= statement.start && at < statement.end);
  const uses = new Set<string>();
  const reads: Word[] = [];
  for (const at of tags) {
    const root = tagRoot(openAt(text, at)?.name ?? '');
    if (root === null) continue;
    uses.add(root);
    reads.push({ name: root, at: at + 1, end: at + 1 + root.length });
  }
  const declared = new Set<string>();
  scan.words.forEach((word, index) => {
    if (inImport(word.at) || isProperty(text, word) || isKey(text, word)) return;
    uses.add(word.name);
    reads.push(word);
    const next = scan.words[index + 1];
    if (DECLARES.has(word.name) && next !== undefined) {
      if (/^[\s*]*$/.test(text.slice(word.end, next.at))) declared.add(next.name);
    }
  });
  return { statements, uses, declared, reads };
}

/** The file's import statements, as `import-edit.ts` reads and changes them. */
export const importStatements = (text: string): Statement[] => factsOf(text).statements;

/**
 * Every name the file writes as code, each time and where: the words `usedKitComponents` counts
 * (outside strings, comments, JSX text and imports; never a property or a key) and the JSX tag
 * roots. Names in types count too.
 */
export const codeNames = (text: string): readonly Word[] => factsOf(text).reads;

/** Names the file defines itself: declarations, and imports from anywhere but the kit entry. */
function boundNames(facts: Facts, entry: string): Set<string> {
  const bound = new Set(facts.declared);
  for (const statement of facts.statements) {
    if (statement.source !== entry) for (const local of statement.locals) bound.add(local);
  }
  return bound;
}

/**
 * The kit components the file uses: JSX tag roots (`Card` for `Card.Header`) and names read as
 * values (`as={Card}`) that are in `kitNames`. Names the file binds itself (a `const Card =`, an
 * import from elsewhere) do not count; nor do words in strings, comments or JSX text.
 */
export function usedKitComponents(text: string, kitNames: ReadonlySet<string>): Set<string> {
  const facts = factsOf(text);
  const bound = boundNames(facts, '@kit');
  return new Set([...facts.uses].filter((name) => kitNames.has(name) && !bound.has(name)));
}

/**
 * The text with its `import { … } from '<entry>'` naming exactly the used kit components: missing
 * ones added in sorted place, unused ones removed (an aliased name is kept while its alias is used),
 * the line removed when it names nothing and added with the packages when there was none (`newImport`).
 * Names that are not kit components (`type CardProps`, constants) stay as written. A kit import
 * this file cannot read (a comment between the names) leaves the text unchanged.
 *
 * The answer's `stood`: the names the import held, in their order, when one was taken out. Given
 * back as `stood` (Put back keeps it in the thing's home), each of those names is added where it
 * stood among them, not in its sorted place, so an import in an order of its maker comes back as
 * it was.
 */
export function syncKitImports(
  text: string,
  kitNames: ReadonlySet<string>,
  stood: readonly string[] = [],
  entry = '@kit',
): { text: string; moved: OffsetMap; stood?: string[] } {
  const facts = factsOf(text);
  const fromEntry = facts.statements.filter((statement) => statement.source === entry);
  if (fromEntry.some((statement) => statement.unreadable)) return spliced(text, []);
  const bound = boundNames(facts, entry);
  const present = new Set(fromEntry.flatMap((statement) => statement.locals));
  const missing = [...facts.uses]
    .filter((name) => kitNames.has(name) && !bound.has(name) && !present.has(name))
    .sort(compareNames);
  const drop = (spec: Spec): boolean =>
    !spec.type && kitNames.has(spec.imported) && !facts.uses.has(spec.local);
  const splices: Splice[] = [];
  // The names that stood, in their order, then the others sorted.
  let additions: readonly string[] = [
    ...stood.filter((name) => missing.includes(name)),
    ...missing.filter((name) => !stood.includes(name)),
  ];
  const held: string[] = [];
  let took = false;
  for (const statement of fromEntry) {
    if (statement.typeOnly || !statement.bracesOnly || statement.named === null) continue;
    const { specs } = statement.named;
    held.push(...specs.map((spec) => spec.imported));
    took ||= specs.some(drop);
    splices.push(...editStatement(text, statement, statement.named, drop, additions, stood));
    additions = [];
  }
  if (additions.length > 0) {
    const clause = `{ ${additions.join(', ')} }`;
    splices.push(...newImport(text, facts.statements, [{ clause, entry }]));
  }
  const synced = spliced(text, splices);
  return took ? { ...synced, stood: held } : synced;
}
