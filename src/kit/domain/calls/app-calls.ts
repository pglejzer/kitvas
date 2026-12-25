// What the project's own application is given, read from the text of its source files: with `use`
// from one package, and, for a kit that runs the project's own components, all of it. Each thing
// comes as something `use` takes, with the imports and the constants of its file it reads. Pure.

import type { AppUse } from '../../../compile/index.ts';
import {
  constsOf,
  constsUsed,
  importLines,
  importsOf,
  isOf,
  namesIn,
  pathFrom,
  scan,
  statementEnd,
} from './provider-calls.ts';

type SourceFile = { path: string; text: string };

/** A call of `use`, chained or not, up to its bracket. */
const USE = /\.use\s*\(/g;
const CREATE_APP = /\bcreateApp\s*\(/g;
/** The name of the component an application starts from. */
const ROOT_NAME = /\bcreateApp\s*\(\s*([A-Za-z_$][\w$]*)\s*[,)]/;
/** The name a file gives its application. */
const APP_NAME = /([A-Za-z_$][\w$]*)(?:\s*:\s*[\w$.]+)?\s*=\s*createApp\s*\(/;
/** A name a member is read of. */
const OBJECT = /(?<![\w$.])([A-Za-z_$][\w$]*)(?=\s*\.)/g;
/** The next call of a chain, up to its bracket. */
const CHAINED = /\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/y;
/** A call with one argument that is a bare name. */
const WITH_ONE = /(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(\s*([A-Za-z_$][\w$]*)\s*,?\s*\)/g;
/** The calls that give an application something. */
const GIVING = new Set(['use', 'component', 'directive', 'provide']);
const GLOBAL_PROPERTY =
  /(?<![\w$.])([A-Za-z_$][\w$]*)\.config\.globalProperties\.([A-Za-z_$][\w$]*)\s*=(?![=>])/g;
/** A string or a comment, whichever starts first. */
const STRING_OR_COMMENT = /(['"`])(?:\\.|(?!\1)[^\\])*\1|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const STRING = /(['"])(?:\\.|(?!\1)[^\\])*\1|`(?:\\.|[^`\\])*`/g;
/** A name that is no property read of something else; a spread's name is one. */
const FREE_NAME = /(?<![\w$]|(?<!\.\.)\.)[A-Za-z_$][\w$]*/g;
/**
 * What binds names in a piece of code: the brackets before a body or an arrow, with the word before
 * them (a method's or a function's own name) and the type after them, an arrow's one bare
 * parameter, and a declaration.
 */
const PARAMS =
  /(?:([A-Za-z_$][\w$]*)\s*)?\(([^()]*)\)(\s*:[^(){}=;,]+)?\s*(?:=>|\{)|([A-Za-z_$][\w$]*)\s*=>/g;
const DECLARED = /\b(?:const|let|var)\s+(\{[^{}]*\}|\[[^\]]*\]|[A-Za-z_$][\w$]*)/g;
/** The statements whose brackets before a body hold no parameters. */
const STATEMENTS = new Set(['if', 'for', 'while', 'switch']);
/** Words of the language, and what a page has that Node does not. */
const BUILT_IN = new Set(
  'const let var new delete void this true false null undefined typeof instanceof in of async await return function if else for while break continue switch case default try catch finally throw as satisfies import window document localStorage matchMedia'.split(
    ' ',
  ),
);

const withoutComments = (text: string): string =>
  text.replace(STRING_OR_COMMENT, (one) => (one.startsWith('/') ? '' : one));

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

/** The names a piece of code binds itself. */
function boundNames(code: string): string[] {
  const params = Array.from(
    code.matchAll(PARAMS),
    ([, head = '', list = '', type = '', bare = '']) =>
      STATEMENTS.has(head) ? '' : `${head} ${list} ${type} ${bare}`,
  );
  const declared = Array.from(code.matchAll(DECLARED), (match) => match[1]);
  return [...namesIn([...params, ...declared].join(' '))];
}

/**
 * What `code` takes of its file to be made elsewhere; undefined when it reads anything but the
 * file's imports and constants, and so cannot be.
 */
function takenBy(
  code: string,
  path: string,
  imports: ReturnType<typeof importsOf>,
  consts: ReturnType<typeof constsOf>,
): { names: Set<string>; imports: string[]; consts: string[] } | undefined {
  const names = freeNames(code);
  const used = constsUsed(consts, names, freeNames);
  const all = [code, ...used.map((one) => one.text)].join('\n');
  const known = new Set([
    ...imports.flatMap((one) => one.locals),
    ...used.map((one) => one.name),
    ...boundNames(all),
  ]);
  const read = [...names];
  if (!read.every((name) => known.has(name) || BUILT_IN.has(name) || name in globalThis)) {
    return undefined;
  }
  return {
    names,
    imports: importLines(imports, names, path),
    consts: used.map((one) => one.text),
  };
}

/** What one file gives the application from `pkg`, each use under what it takes of the package. */
function usesIn(file: SourceFile, pkg: string): { key: string; use: AppUse }[] {
  const text = withoutComments(file.text);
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
    const taken = takenBy(given, file.path, imports, consts);
    if (taken === undefined) return [];
    const ofPackage = own.flatMap(({ from, named, locals }) =>
      locals
        .filter((local) => taken.names.has(local))
        .map((local) => `${from} ${named.find((one) => one.local === local)?.exported ?? ''}`),
    );
    if (ofPackage.length === 0) return [];
    const use: AppUse = { imports: taken.imports, consts: taken.consts, given };
    return [{ key: ofPackage.sort().join(), use }];
  });
}

/**
 * What the project gives its application from `pkg` with `use`: each thing once, as the first of
 * `files` gives it. Each file comes as `providerCalls` takes it.
 */
export function appUses(files: SourceFile[], pkg: string): AppUse[] {
  const found = new Map<string, AppUse>();
  for (const file of files) {
    for (const { key, use } of usesIn(file, pkg)) {
      if (!found.has(key)) found.set(key, use);
    }
  }
  return [...found.values()];
}

/** A thing given to the application: where it stands, what it reads and what `use` takes. */
type Giving = { at: number; code: string; given: string };

/** The calls chained from `from` that give the application something. */
function chained(text: string, from: number): Giving[] {
  const found: Giving[] = [];
  for (let at = from; ; ) {
    CHAINED.lastIndex = at;
    const match = CHAINED.exec(text);
    if (match === null) return found;
    const [whole, method = ''] = match;
    const open = at + whole.length - 1;
    const close = scan(text, open, (_char, depth) => depth === 0);
    if (close < 0) return found;
    const code = text
      .slice(open + 1, close)
      .trim()
      .replace(/,$/, () => '');
    const given = method === 'use' ? code : `(app) => app.${method}(${code})`;
    if (GIVING.has(method)) found.push({ at: open, code, given });
    at = close + 1;
  }
}

/** All one file gives the application it creates, in the order of the file. */
function givenBy(path: string, text: string, blanked: string): AppUse[] {
  const app = APP_NAME.exec(blanked)?.[1];
  const chains = [
    ...Array.from(blanked.matchAll(CREATE_APP), (match) => {
      const open = match.index + match[0].length - 1;
      return scan(text, open, (_char, depth) => depth === 0) + 1;
    }),
    ...Array.from(blanked.matchAll(OBJECT))
      .filter((match) => match[1] === app)
      .map((match) => match.index + match[0].length),
  ].flatMap((from) => chained(text, from));
  const properties = Array.from(blanked.matchAll(GLOBAL_PROPERTY))
    .filter((match) => match[1] === app)
    .map((match): Giving => {
      const [whole, , property = ''] = match;
      const from = match.index + whole.length;
      const end = statementEnd(text, from);
      const code = text.slice(from, end < 0 ? text.length : end).trim();
      const given = `(app) => { app.config.globalProperties.${property} = ${code}; }`;
      return { at: match.index, code, given };
    });
  const imports = importsOf(text);
  const imported = new Set(imports.flatMap((one) => one.locals));
  // An imported function that takes the application: `use` calls it with the application.
  const setups = Array.from(blanked.matchAll(WITH_ONE))
    .filter(([, callee = '', argument]) => argument === app && imported.has(callee))
    .map((match): Giving => {
      const [, callee = ''] = match;
      return { at: match.index, code: callee, given: callee };
    });
  // The application itself is made anew where these are given, so no constant that creates it goes.
  const consts = constsOf(text).filter((one) => one.text.search(CREATE_APP) < 0);
  return [...chains, ...properties, ...setups]
    .sort((a, b) => a.at - b.at)
    .flatMap(({ code, given }): AppUse[] => {
      const taken = takenBy(code, path, imports, consts);
      return taken === undefined ? [] : [{ imports: taken.imports, consts: taken.consts, given }];
    });
}

/** The `.vue` files the component an application starts from may stand in. */
function rootsOf(
  path: string,
  text: string,
  blanked: string,
  aliased: (specifier: string) => string[],
): string[] {
  const name = ROOT_NAME.exec(blanked)?.[1] ?? '';
  const from = importsOf(text).find((one) => one.locals.includes(name))?.from ?? '';
  if (!from.endsWith('.vue')) return [];
  return from.startsWith('.')
    ? [pathFrom(path.slice(0, path.lastIndexOf('/')), from)]
    : aliased(from);
}

/**
 * All the application of the first of `files` that calls `createApp` is given, and the `.vue` files
 * its root component may stand in. `aliased`: where an import without `./` may lead, each path as
 * those of `files`.
 */
export function applicationOf(
  files: SourceFile[],
  aliased: (specifier: string) => string[],
): { uses: AppUse[]; roots: string[] } {
  for (const file of files) {
    const text = withoutComments(file.text);
    // Place for place the same text, its strings blanked: a call inside one is no call.
    const blanked = text.replace(STRING_OR_COMMENT, (one) => ' '.repeat(one.length));
    if (blanked.search(CREATE_APP) < 0) continue;
    return {
      uses: givenBy(file.path, text, blanked),
      roots: rootsOf(file.path, text, blanked, aliased),
    };
  }
  return { uses: [], roots: [] };
}
