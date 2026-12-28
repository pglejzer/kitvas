// The project's own calls of the provider functions a package exports, read from the text of its
// source files. Each call comes with the imports and the constants of its file it uses, so it can be
// made again elsewhere. Read as text, by brackets and quotes, with no parser; `app-calls.ts` reads
// the application's calls with the same tools. Pure.

import type { ProviderCall } from '../../index.ts';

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

export const namesIn = (text: string): Set<string> => new Set(text.match(NAME));

/**
 * The place of the first character from `from` that `ends` at its depth in brackets, what stands in
 * quotes skipped; -1 when none does.
 */
export function scan(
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

export function importsOf(text: string): Import[] {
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

/**
 * Where the statement that goes on at `from` ends: at its `;`, or, written without one, before a
 * line that is not indented.
 */
export const statementEnd = (text: string, from: number): number =>
  scan(
    text,
    from,
    (char, depth, at) =>
      depth === 0 && (char === ';' || (char === '\n' && !/[ \t]/.test(text.charAt(at + 1)))),
  );

export function constsOf(text: string): Const[] {
  return Array.from(text.matchAll(CONST)).flatMap((match): Const[] => {
    const [whole, statement = '', name = ''] = match;
    const value = match.index + whole.length;
    const end = statementEnd(text, value);
    const start = value - statement.length;
    return end < 0 ? [] : [{ name, text: text.slice(start, end + 1).trimEnd() }];
  });
}

/** `relative` from the folder `dir`, both with forward slashes; `dir` may itself lead up. */
export function pathFrom(dir: string, relative: string): string {
  const parts = dir.split('/');
  for (const part of relative.split('/')) {
    if (part === '..' && parts.at(-1) !== '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return parts.join('/');
}

export const isOf = (from: string, pkg: string): boolean =>
  from === pkg || from.startsWith(`${pkg}/`);

/** Each constant `names` holds, and each one such a constant names, however far, in file order. */
export function constsUsed(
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

/** The imports that bind one of `names`, a relative one from where `path`, the file's own, starts. */
export function importLines(imports: Import[], names: Set<string>, path: string): string[] {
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
