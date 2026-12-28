// What a project's build configuration says about its imports and its Sass, read from the text. The
// configuration is a program of the project, so it is never run: what cannot be read is left out.

import { existsSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';
import { isRecord } from '../values/guards.ts';
import type { ReadText } from './tsconfig.ts';

export type BuildConfig = {
  /** Names that stand for a folder or a file, each with its path from the project's root. */
  alias: [name: string, target: string][];
  /** The text the build puts before each Sass sheet; empty when none. */
  sassBefore: string;
};

/** What only a Nuxt project's configuration says. */
export type NuxtConfig = {
  /** The configuration, from the project's root. */
  file: string;
  /** The sheets of every page, as it names them. */
  css: string[];
  /** The part of its runtime configuration that a page may read, without what is not written out. */
  publicConfig: Record<string, unknown>;
};

/** A piece of the configuration without its comments; `blank` is the same with its strings blanked. */
type Code = { text: string; blank: string };

/**
 * The build configurations a project may have; the first one found is read. They are named, since
 * the configuration of a test runner has names that stand for its doubles.
 */
const CONFIGS = [
  'vite',
  'vue',
  'nuxt',
  'electron.vite',
  'webpack',
  'rspack',
  'rsbuild',
  'craco',
].flatMap((tool) => ['ts', 'mts', 'js', 'mjs', 'cjs'].map((end) => `${tool}.config.${end}`));
const NUXT_CONFIGS = CONFIGS.filter((name) => name.startsWith('nuxt.'));

const STRING = /(['"`])(?:\\.|(?!\1)[^\\])*\1/g;
/** A string, a comment or a regular expression, whichever starts first. */
const TOKEN = new RegExp(
  `${STRING.source}|//[^\\n]*|/\\*[\\s\\S]*?\\*/|` +
    String.raw`(?<=[(,=:[!&|?]\s*)/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+/[a-z]*`,
  'g',
);

/** An object or a list under `alias`, up to its bracket. */
const ALIAS = /(?<![\w$])alias\s*:\s*[[{]/g;
/** What a chain of `set` calls is made on, and the next call of it, up to its bracket. */
const ALIAS_CHAIN = /\balias(?=\s*\.\s*set\s*\()/g;
const SET = /\s*\.\s*set\s*\(/y;
const SASS = /(?<![\w$])s[ac]ss\s*:\s*\{/g;
/** The object a Nuxt configuration is, up to its bracket. */
const NUXT_OBJECT = /\b(?:defineNuxtConfig\s*\(|export\s+default)\s*\{/;
/** What a value may be besides a string, a list and an object. */
const PLAIN = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?)$/;

const ENTRY = /^\s*(?:(['"`])(.*?)\1|([\w$]+))\s*:([\s\S]*)$/;
const WHOLE_STRING = /^\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1\s*$/;
const PUT_IN = /\$\{([^}]*)\}/g;

/** The words of an expression that only says where its strings start: at the project's root. */
const PLACE_WORDS = new Set([
  'path',
  'resolve',
  'join',
  'dirname',
  '__dirname',
  'process',
  'cwd',
  'fileURLToPath',
  'new',
  'URL',
  'import',
  'meta',
  'url',
  'pathname',
]);

function codeOf(config: string): Code {
  // A regular expression becomes a number, which is neither a name nor a path.
  const text = config.replace(TOKEN, (one) => {
    if (!one.startsWith('/')) return one;
    return /^\/[/*]/.test(one) ? ' ' : '0';
  });
  return { text, blank: text.replace(STRING, (one) => ' '.repeat(one.length)) };
}

/** What stands between the bracket at `open` and its pair at `end`, split at the commas. */
function pieces({ text, blank }: Code, open: number): { parts: Code[]; end: number } {
  const parts: Code[] = [];
  let depth = 0;
  let from = open + 1;
  let end = open;
  for (; end < blank.length; end += 1) {
    const char = blank.charAt(end);
    if ('([{'.includes(char)) depth += 1;
    if (')]}'.includes(char)) depth -= 1;
    if (depth === 0 || (depth === 1 && char === ',')) {
      parts.push({ text: text.slice(from, end), blank: blank.slice(from, end) });
      from = end + 1;
    }
    if (depth === 0) break;
  }
  return { parts, end };
}

/** The keys of the object that opens at `open`, each with the text of its value. */
const entriesOf = (code: Code, open: number): [string, string][] =>
  pieces(code, open).parts.flatMap(({ text }): [string, string][] => {
    const [whole, , quoted, bare = '', value = ''] = ENTRY.exec(text) ?? [];
    return whole === undefined ? [] : [[quoted ?? bare, value]];
  });

/** The text of a value that is one string with nothing put in. */
function stringOf(value: string): string | undefined {
  const [, quote, text] = WHOLE_STRING.exec(value) ?? [];
  if (text === undefined || (quote === '`' && text.includes('${'))) return undefined;
  return text.replace(/\\([\s\S])/g, (_whole, char: string) => (char === 'n' ? '\n' : char));
}

/** A value that is written out, without the parts of it that are not; `undefined` for any other code. */
function literalOf(value: string): unknown {
  const text = value.trim();
  if (PLAIN.test(text)) return JSON.parse(text);
  const code = codeOf(text);
  const { parts, end } = pieces(code, 0);
  if (!/^[[{]/.test(text) || end !== code.text.length - 1) return stringOf(text);
  if (text.startsWith('[')) {
    return parts.map((part) => literalOf(part.text)).filter((one) => one !== undefined);
  }
  return Object.fromEntries(
    entriesOf(code, 0)
      .map(([key, one]) => [key, literalOf(one)] as const)
      .filter(([, one]) => one !== undefined),
  );
}

/** The path a value gives: its strings joined, when every other word of it only says where from. */
function targetOf(value: string): string | undefined {
  const parts: string[] = [];
  const words: string[] = [];
  const around = value.replace(STRING, (one) => {
    const part = one.slice(1, -1).replace(PUT_IN, (_whole, code: string) => {
      words.push(code);
      return '';
    });
    parts.push(part);
    return ' ';
  });
  const read = [around, ...words].join(' ').match(/[\w$]+/g) ?? [];
  if (!read.every((word) => PLACE_WORDS.has(word))) return undefined;
  return posix.join(...parts).replace(/\/$/, () => '');
}

/** The names of an object or a list under `alias`, each with the text of its value. */
function listed(code: Code): [string | undefined, string][] {
  return Array.from(code.blank.matchAll(ALIAS)).flatMap((match) => {
    const open = match.index + match[0].length - 1;
    if (code.blank.charAt(open) === '{') return entriesOf(code, open);
    return pieces(code, open).parts.flatMap((item): [string | undefined, string][] => {
      if (!item.blank.trimStart().startsWith('{')) return [];
      const fields = new Map(entriesOf(item, item.blank.indexOf('{')));
      return [[stringOf(fields.get('find') ?? ''), fields.get('replacement') ?? 'undefined']];
    });
  });
}

/** The names given by `alias.set(name, target)`, chained or not. */
function chained(code: Code): [string | undefined, string][] {
  return Array.from(code.blank.matchAll(ALIAS_CHAIN)).flatMap((match) => {
    const found: [string | undefined, string][] = [];
    SET.lastIndex = match.index + match[0].length;
    while (SET.test(code.blank)) {
      const { parts, end } = pieces(code, SET.lastIndex - 1);
      const [name, target] = parts;
      if (name && target) found.push([stringOf(name.text), target.text]);
      SET.lastIndex = end + 1;
    }
    return found;
  });
}

/** What the text of a build configuration says. */
export function buildConfigIn(config: string): BuildConfig {
  const code = codeOf(config);
  const alias = [...listed(code), ...chained(code)].flatMap(([name, value]): [string, string][] => {
    const target = targetOf(value);
    return name === undefined || target === undefined
      ? []
      : [[name.replace(/\/$/, () => ''), target]];
  });
  const [sassBefore = ''] = Array.from(code.blank.matchAll(SASS))
    .flatMap((match) => entriesOf(code, match.index + match[0].length - 1))
    .filter(([key]) => key === 'additionalData' || key === 'prependData')
    .flatMap(([, value]) => stringOf(value) ?? []);
  return { alias, sassBefore };
}

/**
 * What the build configuration of the project folder `project` says. A name counts only when its
 * target is there: any other stands for a package, as one that leads into `node_modules` does.
 */
export function readBuildConfig(project: string, read: ReadText): BuildConfig {
  const names = existsSync(project) ? readdirSync(project) : [];
  const file = CONFIGS.find((name) => names.includes(name));
  const { alias, sassBefore } = buildConfigIn(
    (file === undefined ? undefined : read(`${project}/${file}`)) ?? '',
  );
  return {
    alias: alias.filter(
      ([, target]) =>
        !target.split('/').includes('node_modules') && existsSync(posix.join(project, target)),
    ),
    sassBefore,
  };
}

/** What a project's Nuxt configuration says, `read` by its path from the root; undefined with none. */
export function readNuxtConfig(read: ReadText): NuxtConfig | undefined {
  const file = NUXT_CONFIGS.find((name) => read(name) !== undefined);
  if (file === undefined) return undefined;
  const code = codeOf(read(file) ?? '');
  const object = NUXT_OBJECT.exec(code.blank);
  const says = new Map(object ? entriesOf(code, object.index + object[0].length - 1) : []);
  const css = literalOf(says.get('css') ?? '');
  const sheets: unknown[] = Array.isArray(css) ? css : [];
  const runtime = literalOf(says.get('runtimeConfig') ?? '');
  return {
    file,
    css: sheets.filter((one) => typeof one === 'string'),
    publicConfig: isRecord(runtime) && isRecord(runtime.public) ? runtime.public : {},
  };
}

/** A Nuxt project that never wrote the files that say what its names are. */
export const isNuxtUnprepared = (project: string): boolean =>
  NUXT_CONFIGS.some((name) => existsSync(posix.join(project, name))) &&
  !existsSync(posix.join(project, '.nuxt/tsconfig.json'));
