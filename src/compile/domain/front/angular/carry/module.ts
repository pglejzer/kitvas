// One module of a package's script read for what it declares at its top, what it takes from other
// modules and what it offers them (`script.ts`): what carrying a class needs to find each name it
// reads. Nothing of it runs.

import { ID, listed, masked, pieces, type Span } from './script.ts';

/** A name a module takes from another: that module's specifier and the name there ('*': all). */
export type Taken = { from: string; name: string };

/** A declaration at a module's top: a class, a function, or one name of a `const`, `let` or `var`. */
export type Declaration = {
  name: string;
  kind: 'class' | 'function' | 'value';
  /** Where it starts in the module: the order the copy keeps. */
  at: number;
  /** Its text as written; for a value, the text it starts at, '' for none. */
  text: string;
  /** The same masked (`masked`): its brackets and names are code's. */
  code: string;
  /** For a value: `const`, `let` or `var`. */
  keyword: string;
};

export type Module = {
  declared: Map<string, Declaration>;
  /** What each name it imports stands for, by that name. */
  imports: Map<string, Taken>;
  /** Each of its own names it exports, by the name it exports it under. */
  exports: Map<string, string>;
  /** Each name it exports from another module, by the name it exports it under. */
  passes: Map<string, Taken>;
  /** The modules all of whose exports it exports (`export * from`). */
  stars: string[];
};

const IMPORT = new RegExp(
  String.raw`^import\s*(?:(${ID})\s*,?\s*)?(?:\*\s*as\s+(${ID})|\{([^}]*)\})?\s*from\s*(['"])([^'"]+)\4`,
  'u',
);
const EXPORT_LIST = /^export\s*\{([^}]*)\}\s*(?:from\s*(['"])([^'"]+)\2)?/u;
const EXPORT_ALL = /^export\s*\*\s*from\s*(['"])([^'"]+)\1/u;
const EXPORTED = /^export\s+/u;
const FUNCTION = new RegExp(String.raw`^(?:async\s+)?function\s*\*?\s*(${ID})`, 'u');
const CLASS = new RegExp(String.raw`^class\s+(${ID})`, 'u');
/** A class with no name of its own, which takes that of the variable it is given to. */
const BARE_CLASS = /^\s*class(?:\s+extends\b|\s*\{)/u;
const VALUES = /^(const|let|var)\s/u;
const DECLARATOR = new RegExp(String.raw`^(${ID})\s*(?:=([\s\S]*))?$`, 'u');
const FILLS = new RegExp(
  String.raw`^\(function\s*\(\s*(${ID})\s*\)\s*\{[\s\S]*\}\)\(\s*\1\s*\|\|\s*\(\s*\1\s*=\s*\{\s*\}\s*\)\s*\);?$`,
  'u',
);

/** Each `a` or `a as b` of a list, as [what it names, the name it gives]. */
const pairs = (list: string): [string, string][] =>
  list.split(',').flatMap((item) => {
    const [name = '', given = name] = item.trim().split(/\s+as\s+/);
    return name === '' ? [] : [[name, given]];
  });

/** One module's text read for its top: its declarations, imports and exports. */
export function readModule(text: string): Module {
  const code = masked(text);
  const read: Module = {
    declared: new Map(),
    imports: new Map(),
    exports: new Map(),
    passes: new Map(),
    stars: [],
  };
  for (const { start, end } of pieces(code, 0, code.length)) {
    const own = text.slice(start, end);
    const imported = IMPORT.exec(own);
    if (imported !== null) {
      const [, first, all, list, , from = ''] = imported;
      if (first !== undefined) read.imports.set(first, { from, name: 'default' });
      if (all !== undefined) read.imports.set(all, { from, name: '*' });
      for (const [name, given] of pairs(list ?? '')) read.imports.set(given, { from, name });
      continue;
    }
    const all = EXPORT_ALL.exec(own);
    if (all !== null) {
      read.stars.push(all[2] ?? '');
      continue;
    }
    const exported = EXPORT_LIST.exec(own);
    if (exported !== null) {
      const [, list = '', , from] = exported;
      for (const [name, given] of pairs(list))
        if (from === undefined) read.exports.set(given, name);
        else read.passes.set(given, { from, name });
      continue;
    }
    // `(function (A) { … })(A || (A = {}));` fills the `var A;` before it, as an enum is written:
    // A holds what that call fills, and each later one, as a namespace in parts is written, adds to it.
    const name = FILLS.exec(own)?.[1] ?? '';
    const filled = read.declared.get(name);
    if (filled?.kind === 'value') {
      const call = (from: string, held: string): string => {
        const statement = from.slice(start, end).trimEnd();
        const expr = statement.endsWith(';') ? statement.slice(0, -1) : statement;
        return `((${name}) => (${expr}, ${name}))(${held})`;
      };
      read.declared.set(name, {
        ...filled,
        text: call(text, filled.text),
        code: call(code, filled.code),
      });
      continue;
    }
    // `export class A`, `export const a = …`: the declaration, offered under its own name.
    const prefix = EXPORTED.exec(own)?.[0].length ?? 0;
    const offered = prefix > 0;
    const body = { start: start + prefix, end };
    for (const one of declarationsIn(text, code, body)) {
      read.declared.set(one.name, one);
      if (offered) read.exports.set(one.name, one.name);
    }
  }
  return read;
}

/** The declarations of one statement at the top: none for any other statement. */
function declarationsIn(text: string, code: string, { start, end }: Span): Declaration[] {
  const own = text.slice(start, end);
  const whole = (name: string, kind: Declaration['kind']): Declaration => ({
    name,
    kind,
    at: start,
    text: own,
    code: code.slice(start, end),
    keyword: '',
  });
  const fn = FUNCTION.exec(own);
  if (fn !== null) return [whole(fn[1] ?? '', 'function')];
  const cls = CLASS.exec(own);
  if (cls !== null) return [whole(cls[1] ?? '', 'class')];
  const values = VALUES.exec(own);
  if (values === null) return [];
  const keyword = values[1] ?? 'const';
  // The declarators, with the closing `;` left out; one that destructures is no name of its own.
  const last = code.slice(start, end).trimEnd().endsWith(';') ? end - 1 : end;
  return listed(code, start + values[0].length, last).flatMap((part): Declaration[] => {
    const one = DECLARATOR.exec(text.slice(part.start, part.end));
    if (one === null) return [];
    const [, name = '', value = ''] = one;
    const from = part.end - value.length;
    // `var A = class A …` or `var A = class …`, as a build writes a class: the class A.
    const bare = BARE_CLASS.test(value);
    if (bare || CLASS.exec(value.trim())?.[1] === name) {
      const at = from + value.length - value.trimStart().length;
      const to = at + value.trim().length;
      const named = (own: string): string =>
        bare ? `class ${name}${own.slice(at + 'class'.length, to)}` : own.slice(at, to);
      return [{ name, kind: 'class', at, text: named(text), code: named(code), keyword: '' }];
    }
    return [
      {
        name,
        kind: 'value' as const,
        at: part.start,
        text: value.trim(),
        code: code.slice(from, part.end),
        keyword,
      },
    ];
  });
}
