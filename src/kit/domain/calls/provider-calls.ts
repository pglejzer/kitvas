// The project's own calls of a package, read from the text of its source files: the calls of the
// provider functions it exports, and what the application is given of it with `use`. Each call comes
// with the imports and the constants of its file it uses, so it can be made again elsewhere. Read as
// text, by brackets and quotes, with no parser. Pure.

import type { AppUse } from '../../compile/index.ts';
import type { ProviderCall } from '../index.ts';

/** The name of a provider function: what a package exports for an application to call at its start. */
export const PROVIDER_NAME = /^provide[A-Z]/;

/** An import statement with a clause: what it binds (a `type` before it kept) and where from. */
const IMPORT = /^import\s+([^'";]*?)\s+from\s+(['"])([^'"]+)\2;?/gm;
/** A constant that starts a line, so one of the file's top level, up to its `=`. */
const CONST = /^(?:export\s+)?(const\s+([A-Za-z_$][\w$]*)\b[^=;]*=)/gm;
const CALLED = /([A-Za-z_$][\w$]*)\s*\(/g;
const NAME = /[A-Za-z_$][\w$]*/g;

type Import = {
  clause: string;
  from: string;
  /** Each named import: the name it is exported under and the name the file calls it. */
  named: { exported: string; local: string }[];
  /** Every name the statement binds. */
  locals: string[];
};
type Const = { name: string; text: string };

const namesIn = (text: string): Set<string> => new Set(text.match(NAME));

/**
 * The place of the first character from `from` that `ends` at its depth in brackets, what stands in
 * quotes skipped; -1 when none does.
 */
function scan(
  text: string,
  from: number,
  ends: (char: string, depth: number, at: number) => boolean,
): number {
  let depth = 0;
  let quote = '';
  for (let at = from; at < text.length; at += 1) {
    const char = text.charAt(at);
    if (quote !== '') {
      if (char === '\\') at += 1;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      continue;
    }
    if ('([{'.includes(char)) depth += 1;
    else if (')]}'.includes(char)) depth -= 1;
    if (ends(char, depth, at)) return at;
  }
  return -1;
}

function importsOf(text: string): Import[] {
  return Array.from(text.matchAll(IMPORT), ([, clause = '', , from = '']) => {
    const bound = clause.replace(/^type\s+/, () => '');
    const named = (/\{([^}]*)\}/.exec(bound)?.[1] ?? '')
      .split(',')
      .map((item) => item.trim().replace(/^type\s+/, () => ''))
      .filter((item) => item !== '')
      .map((item) => {
        const [exported = '', local = exported] = item.split(/\s+as\s+/);
        return { exported, local };
      });
    // Beside the braces: a default import, and a namespace under its name.
    const others = bound
      .replace(/\{[^}]*\}/, () => '')
      .split(',')
      .map((item) => item.trim().replace(/^\*\s+as\s+/, () => ''))
      .filter((item) => item !== '');
    return { clause, from, named, locals: [...named.map((one) => one.local), ...others] };
  });
}

function constsOf(text: string): Const[] {
  return Array.from(text.matchAll(CONST)).flatMap((match): Const[] => {
    const [whole, statement = '', name = ''] = match;
    const value = match.index + whole.length;
    // A statement ends at its `;`, or, written without one, before a line that is not indented.
    const end = scan(
      text,
      value,
      (char, depth, at) =>
        depth === 0 && (char === ';' || (char === '\n' && !/[ \t]/.test(text.charAt(at + 1)))),
    );
    const start = value - statement.length;
    return end < 0 ? [] : [{ name, text: text.slice(start, end + 1).trimEnd() }];
  });
}

/** `relative` from the folder `dir`, both with forward slashes. */
function pathFrom(dir: string, relative: string): string {
  const parts = dir.split('/');
  for (const part of relative.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return parts.join('/');
}

const isOf = (from: string, pkg: string): boolean => from === pkg || from.startsWith(`${pkg}/`);

/** Each constant `names` holds, and each one such a constant names, however far, in file order. */
function constsUsed(
  consts: Const[],
  names: Set<string>,
  read: (text: string) => Set<string>,
): Const[] {
  const used = new Set<Const>();
  const next = (): Const | undefined => consts.find((one) => !used.has(one) && names.has(one.name));
  for (let one = next(); one !== undefined; one = next()) {
    used.add(one);
    for (const name of read(one.text)) names.add(name);
  }
  return consts.filter((one) => used.has(one));
}

/** The imports that bind one of `names`, a file of the project by its absolute path. */
function importLines(imports: Import[], names: Set<string>, path: string): string[] {
  const dir = path.slice(0, path.lastIndexOf('/'));
  return imports
    .filter((one) => one.locals.some((name) => names.has(name)))
    .map(({ clause, from }) => {
      const target = from.startsWith('.') ? pathFrom(dir, from) : from;
      return `import ${clause} from ${JSON.stringify(target)};`;
    });
}

/** The calls one file makes of the provider functions it imports from `pkg` or a subpath of it. */
function callsIn(file: { path: string; text: string }, pkg: string): ProviderCall[] {
  const { text } = file;
  const imports = importsOf(text);
  const providers = imports
    .filter(({ from }) => isOf(from, pkg))
    .flatMap((one) => one.named)
    .filter(({ exported }) => PROVIDER_NAME.test(exported));
  if (providers.length === 0) return [];
  const consts = constsOf(text);
  const calls = Array.from(text.matchAll(CALLED));
  return providers.flatMap(({ exported, local }): ProviderCall[] => {
    const found = calls.find((match) => match[1] === local);
    if (found === undefined) return [];
    const open = found.index + found[0].length - 1;
    const close = scan(text, open, (_char, depth) => depth === 0);
    if (close < 0) return [];
    const call = text.slice(found.index, close + 1);
    const names = namesIn(call);
    const used = constsUsed(consts, names, namesIn);
    return [
      {
        name: exported,
        imports: importLines(imports, names, file.path),
        consts: used.map((one) => one.text),
        call,
      },
    ];
  });
}

/** A call of `use`, chained or not, up to its bracket. */
const USE = /\.use\s*\(/g;
/** A string or a comment, whichever starts first. */
const STRING_OR_COMMENT = /(['"`])(?:\\.|(?!\1)[^\\])*\1|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const STRING = /(['"])(?:\\.|(?!\1)[^\\])*\1|`(?:\\.|[^`\\])*`/g;
/** A name that is no property read of something else; a spread's name is one. */
const FREE_NAME = /(?<![\w$]|(?<!\.\.)\.)[A-Za-z_$][\w$]*/g;
const ARROW_PARAMS = /\(([^()]*)\)\s*=>|([A-Za-z_$][\w$]*)\s*=>/g;
/** Words of the language, and what a page has that Node does not. */
const BUILT_IN = new Set(
  'const new true false null undefined typeof instanceof in async await return function if else as satisfies import window document localStorage matchMedia'.split(
    ' ',
  ),
);

/** The names a piece of code reads that it has to get from somewhere: no key, property or text. */
function freeNames(code: string): Set<string> {
  const read = code
    // A constant's type.
    .replace(/^(const\s+[\w$]+)\s*:[^=]*=/, (_whole, head: string) => `${head} =`)
    // Of a template string only what it puts in.
    .replace(STRING, (text) =>
      text.startsWith('`')
        ? Array.from(text.matchAll(/\$\{([^}]*)\}/g), (match) => match[1]).join(' ')
        : ' ',
    )
    .replace(/([{,]\s*)[A-Za-z_$][\w$]*\s*:/g, (_whole, before: string) => before);
  return new Set(read.match(FREE_NAME));
}

/**
 * What one file gives the application from `pkg`, each use under what it takes of the package. A use
 * that reads anything but the file's imports and constants cannot be made elsewhere and is left out.
 */
function usesIn(file: { path: string; text: string }, pkg: string): { key: string; use: AppUse }[] {
  const text = file.text.replace(STRING_OR_COMMENT, (one) => (one.startsWith('/') ? '' : one));
  const imports = importsOf(text);
  const own = imports.filter(({ from }) => isOf(from, pkg));
  if (own.length === 0) return [];
  const consts = constsOf(text);
  return Array.from(text.matchAll(USE)).flatMap((match) => {
    const open = match.index + match[0].length - 1;
    const close = scan(text, open, (_char, depth) => depth === 0);
    if (close < 0) return [];
    const given = text
      .slice(open + 1, close)
      .trim()
      .replace(/,$/, () => '');
    const names = freeNames(given);
    const used = constsUsed(consts, names, freeNames);
    const taken = own.flatMap(({ from, named, locals }) =>
      locals
        .filter((local) => names.has(local))
        .map((local) => `${from} ${named.find((one) => one.local === local)?.exported ?? ''}`),
    );
    if (taken.length === 0) return [];
    const code = [given, ...used.map((one) => one.text)].join('\n');
    const known = new Set([
      ...imports.flatMap((one) => one.locals),
      ...used.map((one) => one.name),
      ...Array.from(code.matchAll(ARROW_PARAMS), (one) => one[1] ?? one[2] ?? '').flatMap(
        (list) => [...namesIn(list)],
      ),
    ]);
    const read = [...names];
    if (!read.every((name) => known.has(name) || BUILT_IN.has(name) || name in globalThis)) {
      return [];
    }
    const use: AppUse = {
      imports: importLines(imports, names, file.path),
      consts: used.map((one) => one.text),
      given,
    };
    return [{ key: taken.sort().join(), use }];
  });
}

/**
 * What the project gives its application from `pkg` with `use`: each thing once, as the first of
 * `files` gives it. Each file comes as `providerCalls` takes it.
 */
export function appUses(files: { path: string; text: string }[], pkg: string): AppUse[] {
  const found = new Map<string, AppUse>();
  for (const file of files) {
    for (const { key, use } of usesIn(file, pkg)) {
      if (!found.has(key)) found.set(key, use);
    }
  }
  return [...found.values()];
}

/**
 * The project's calls of the provider functions of `pkg`, one for each function: the first call of
 * the first of `files` that makes one, in the order given. Each file comes with its absolute path,
 * forward slashes, so an import of a file beside it is written by the absolute path of that file.
 */
export function providerCalls(
  files: { path: string; text: string }[],
  pkg: string,
): ProviderCall[] {
  const found = new Map<string, ProviderCall>();
  for (const file of files) {
    for (const call of callsIn(file, pkg)) {
      if (!found.has(call.name)) found.set(call.name, call);
    }
  }
  return [...found.values()];
}
