// The project's own calls of the provider functions a package exports, read from the text of its
// source files: each call with the imports and the constants of its file it uses, so a run of the
// package can make the same call. Read as text, by brackets and quotes, with no parser. Pure.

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
function scan(text: string, from: number, ends: (char: string, depth: number) => boolean): number {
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
    if (ends(char, depth)) return at;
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
    const end = scan(text, value, (char, depth) => char === ';' && depth === 0);
    const start = value - statement.length;
    return end < 0 ? [] : [{ name, text: text.slice(start, end + 1) }];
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

/** The calls one file makes of the provider functions it imports from `pkg` or a subpath of it. */
function callsIn(file: { path: string; text: string }, pkg: string): ProviderCall[] {
  const { text } = file;
  const imports = importsOf(text);
  const providers = imports
    .filter(({ from }) => from === pkg || from.startsWith(`${pkg}/`))
    .flatMap((one) => one.named)
    .filter(({ exported }) => PROVIDER_NAME.test(exported));
  if (providers.length === 0) return [];
  const consts = constsOf(text);
  const calls = Array.from(text.matchAll(CALLED));
  const dir = file.path.slice(0, file.path.lastIndexOf('/'));
  return providers.flatMap(({ exported, local }): ProviderCall[] => {
    const found = calls.find((match) => match[1] === local);
    if (found === undefined) return [];
    const open = found.index + found[0].length - 1;
    const close = scan(text, open, (_char, depth) => depth === 0);
    if (close < 0) return [];
    const call = text.slice(found.index, close + 1);
    // Each constant the call names, and each one such a constant names, however far.
    const names = namesIn(call);
    const used = new Set<Const>();
    const next = (): Const | undefined =>
      consts.find((one) => !used.has(one) && names.has(one.name));
    for (let one = next(); one !== undefined; one = next()) {
      used.add(one);
      for (const name of namesIn(one.text)) names.add(name);
    }
    return [
      {
        name: exported,
        imports: imports
          .filter((one) => one.locals.some((name) => names.has(name)))
          .map(({ clause, from }) => {
            const target = from.startsWith('.') ? pathFrom(dir, from) : from;
            return `import ${clause} from ${JSON.stringify(target)};`;
          }),
        consts: consts.filter((one) => used.has(one)).map((one) => one.text),
        call,
      },
    ];
  });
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
