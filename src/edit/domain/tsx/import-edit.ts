// An import statement as the TSX side reads it, and the splices that change one (spec 4b, decision
// 8; plan 31, FX4). `kit-imports.ts` finds the statements and keeps the kit import following use;
// a carry (`../carry/`) adds the imports a subtree brings along. Every change keeps the way the
// statement is written: one line or several, quotes, the order of the names that stay.

import type { OffsetMap } from '../types.ts';

/** One name of `import { … }`: `Card`, `Card as Box`, `type CardProps`. */
export type Spec = { start: number; end: number; imported: string; local: string; type: boolean };
export type Statement = {
  /** From `import` to the end of its `;`, or of the quote without one. */
  start: number;
  end: number;
  source: string;
  quote: string;
  semicolon: boolean;
  typeOnly: boolean;
  /** `import { … } from` with no default or namespace name beside the braces. */
  bracesOnly: boolean;
  /** The braces (offsets of `{` and `}`) and their names; `null` without braces. */
  named: { open: number; close: number; specs: Spec[] } | null;
  /** The braces hold something this file does not read (a comment): never edited. */
  unreadable: boolean;
  /** The default name (`import Card from`) and the namespace (`* as Kit`); `null` without. */
  defaultName: string | null;
  namespace: string | null;
  /** Every name the statement binds in the file. */
  locals: string[];
};
export type Splice = { start: number; end: number; text: string };

/** One name an import binds: `imported` is the module's own name for it, `default` or `*`. */
export type ImportName = { source: string; imported: string; local: string; type: boolean };

/** Case-blind first, so `Badge` comes before `button` and `ICON` beside `Icon`. */
export function compareNames(a: string, b: string): number {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  return x === y ? Number(a > b) - Number(a < b) : Number(x > y) - Number(x < y);
}

/**
 * `spec` comes after `name` in an import's names: where both stood (`stood`, the names in an
 * order they had), or by `compareNames` for a name that order does not hold.
 */
function comesAfter(spec: string, name: string, stood: readonly string[]): boolean {
  const at = stood.indexOf(name);
  return at < 0 ? compareNames(spec, name) > 0 : stood.indexOf(spec) > at;
}

/** What stands between two names: the file's own, else `, ` (`,` and the indent if multi-line). */
function separatorOf(text: string, named: NonNullable<Statement['named']>): string {
  const [first, second] = named.specs;
  if (first !== undefined && second !== undefined) return text.slice(first.end, second.start);
  const lead = text.slice(named.open + 1, first?.start ?? named.close);
  return lead.includes('\n') ? `,${lead}` : ', ';
}

/** The statement with its line, when it stands alone on the line; else the statement only. */
function lineRemoval(text: string, statement: Statement): Splice {
  const indent = /[ \t]*$/.exec(text.slice(0, statement.start))?.[0].length ?? 0;
  const start = statement.start - indent;
  const rest = /^[ \t]*(?:\r?\n|$)/.exec(text.slice(statement.end))?.[0].length;
  const alone = (start === 0 || text.charAt(start - 1) === '\n') && rest !== undefined;
  return alone
    ? { start, end: statement.end + (rest ?? 0), text: '' }
    : { start: statement.start, end: statement.end, text: '' };
}

/**
 * The splices of one `import { … } from '<entry>'`: unused kit names out with one separator each,
 * `additions` in before the first kept name that comes after them (`comesAfter`, with the order
 * `stood`), or after the last.
 */
export function editStatement(
  text: string,
  statement: Statement,
  named: NonNullable<Statement['named']>,
  drop: (spec: Spec) => boolean,
  additions: readonly string[],
  stood: readonly string[] = [],
): Splice[] {
  const { specs } = named;
  const kept = specs.map((spec) => !drop(spec));
  const last = kept.lastIndexOf(true);
  const sep = separatorOf(text, named);
  if (last < 0) {
    if (additions.length === 0) return [lineRemoval(text, statement)];
    const [first, final] = [specs[0], specs.at(-1)];
    return first === undefined || final === undefined
      ? [{ start: named.open + 1, end: named.close, text: ` ${additions.join(', ')} ` }]
      : [{ start: first.start, end: final.end, text: additions.join(sep) }];
  }
  const splices: Splice[] = [];
  specs.forEach((spec, i) => {
    if (kept[i] === true) return;
    // A name before a kept one goes with the separator after it; one after the last kept name
    // with the separator before it, so the list keeps its trailing comma or its lack of one.
    const following = specs[i + 1];
    const preceding = specs[i - 1];
    if (i < last && following !== undefined) {
      splices.push({ start: spec.start, end: following.start, text: '' });
    } else if (preceding !== undefined) {
      splices.push({ start: preceding.end, end: spec.end, text: '' });
    }
  });
  const before = new Map<number, string[]>();
  const tail: string[] = [];
  for (const name of additions) {
    const index = specs.findIndex((spec, i) => kept[i] && comesAfter(spec.imported, name, stood));
    if (index < 0) tail.push(name);
    else before.set(index, [...(before.get(index) ?? []), name]);
  }
  for (const [index, names] of before) {
    const at = specs[index]?.start ?? named.close;
    splices.push({ start: at, end: at, text: names.map((name) => name + sep).join('') });
  }
  const end = specs[last]?.end ?? named.close;
  if (tail.length > 0) splices.push({ start: end, end, text: tail.map((n) => sep + n).join('') });
  return splices;
}

/** A module by its name (`react`, `@kit`), not a file of the project (`./x`, `../y`). */
const isPackage = (source: string): boolean => !source.startsWith('.') && !source.startsWith('/');

/** The statement that ends last; `null` for none. */
function lastOf(statements: readonly Statement[]): Statement | null {
  let last: Statement | null = null;
  for (const statement of statements) {
    if (last === null || statement.end > last.end) last = statement;
  }
  return last;
}

/** Where the line of `end` ends, before its `\r\n` or `\n`. */
function lineEndAt(text: string, end: number): number {
  const lineEnd = text.indexOf('\n', end);
  if (lineEnd < 0) return text.length;
  return lineEnd > 0 && text.charAt(lineEnd - 1) === '\r' ? lineEnd - 1 : lineEnd;
}

/**
 * New `import <clause> from '<entry>';` lines, in the quotes and with the semicolon of the last
 * import, or at the top without one. A package's import goes with the packages, after the last of
 * them, else above the first of the project's own files, as a file lists them, so an import a
 * carry took away comes back where it stood; a file's import goes after the last import.
 */
export function newImport(
  text: string,
  statements: readonly Statement[],
  imports: readonly { clause: string; entry: string }[],
): Splice[] {
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const last = lastOf(statements);
  const quote = last?.quote ?? "'";
  const semicolon = last === null || last.semicolon ? ';' : '';
  const line = ({ clause, entry }: { clause: string; entry: string }): string =>
    `import ${clause} from ${quote}${entry}${quote}${semicolon}`;
  if (last === null) {
    const blank = text === '' || text.startsWith('\n') || text.startsWith('\r\n');
    const lines = imports.map(line).join(newline);
    return [{ start: 0, end: 0, text: lines + newline + (blank ? '' : newline) }];
  }
  const packages = imports.filter((one) => isPackage(one.entry)).map(line);
  const files = imports.filter((one) => !isPackage(one.entry)).map(line);
  const after = lineEndAt(text, last.end);
  const lastPackage = lastOf(statements.filter((one) => isPackage(one.source)));
  const firstFile = statements
    .filter((one) => !isPackage(one.source))
    .reduce<Statement | null>(
      (first, one) => (first === null || one.start < first.start ? one : first),
      null,
    );
  const splices: Splice[] = [];
  if (packages.length > 0 && lastPackage === null && firstFile !== null) {
    const start = text.lastIndexOf('\n', firstFile.start - 1) + 1;
    splices.push({ start, end: start, text: packages.join(newline) + newline });
  } else if (packages.length > 0) {
    const at = lineEndAt(text, (lastPackage ?? last).end);
    // With the files' lines at the same place, the packages' go first.
    const rest = at === after ? files : [];
    splices.push({ start: at, end: at, text: newline + [...packages, ...rest].join(newline) });
    if (at === after) return splices;
  }
  if (files.length > 0)
    splices.push({ start: after, end: after, text: newline + files.join(newline) });
  return splices;
}

export function spliced(
  text: string,
  splices: readonly Splice[],
): { text: string; moved: OffsetMap } {
  // An insert sorts before a removal that starts at the same offset.
  const sorted = [...splices].sort((x, y) => x.start - y.start || x.end - y.end);
  let out = '';
  let cursor = 0;
  for (const splice of sorted) {
    out += text.slice(cursor, splice.start) + splice.text;
    cursor = splice.end;
  }
  out += text.slice(cursor);
  const moved: OffsetMap = (old) => {
    if (old < 0 || old > text.length) return null;
    let shift = 0;
    for (const splice of sorted) {
      if (old < splice.start) break;
      if (old < splice.end) return null;
      shift += splice.text.length - (splice.end - splice.start);
    }
    return old + shift;
  };
  return { text: out, moved };
}

/** Every name the statements bind, with the module and the name it has there. */
export function importNames(statements: readonly Statement[]): ImportName[] {
  return statements.flatMap((statement) => {
    const { source, typeOnly } = statement;
    const names: ImportName[] = [];
    if (statement.defaultName !== null) {
      names.push({ source, imported: 'default', local: statement.defaultName, type: typeOnly });
    }
    if (statement.namespace !== null) {
      names.push({ source, imported: '*', local: statement.namespace, type: typeOnly });
    }
    for (const spec of statement.named?.specs ?? []) {
      const { imported, local } = spec;
      names.push({ source, imported, local, type: typeOnly || spec.type });
    }
    return names;
  });
}

const specText = ({ imported, local }: ImportName): string =>
  imported === local ? local : `${imported} as ${local}`;

/**
 * The text importing `names` as well (the caller has made sure none is bound there yet): a named
 * one into the file's own `import { … }` of its module (an `import type { … }` for a type) when
 * the file has one it can read, else on a new line after the last import, as a default or a
 * namespace one always is.
 */
export function withImports(
  text: string,
  statements: readonly Statement[],
  names: readonly ImportName[],
): { text: string; moved: OffsetMap } {
  const lines: { clause: string; entry: string }[] = [];
  const groups = new Map<string, { source: string; type: boolean; specs: string[] }>();
  for (const name of names) {
    const kind = name.type ? 'type ' : '';
    if (name.imported === 'default' || name.imported === '*') {
      const local = name.imported === '*' ? `* as ${name.local}` : name.local;
      lines.push({ clause: `${kind}${local}`, entry: name.source });
      continue;
    }
    const key = `${kind}${name.source}`;
    const group = groups.get(key) ?? { source: name.source, type: name.type, specs: [] };
    group.specs.push(specText(name));
    groups.set(key, group);
  }
  const splices: Splice[] = [];
  for (const { source, type, specs } of groups.values()) {
    specs.sort(compareNames);
    const into = statements.find(
      (one) => one.source === source && one.typeOnly === type && one.bracesOnly && !one.unreadable,
    );
    if (into?.named) splices.push(...editStatement(text, into, into.named, () => false, specs));
    else lines.push({ clause: `${type ? 'type ' : ''}{ ${specs.join(', ')} }`, entry: source });
  }
  if (lines.length > 0) splices.push(...newImport(text, statements, lines));
  return spliced(text, splices);
}
