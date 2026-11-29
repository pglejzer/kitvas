// Fast Refresh for a draft's own modules (ADR 0103), without Babel: what React Refresh must know of
// a module is read from esbuild's plain JavaScript of it and written as lines after the module's
// own text, so no JSX position, and so no element id, moves.
//
// A function or an arrow at the module's top level whose name starts with a capital is a
// component: it is registered as `<file> <name>`, and when it calls hooks its signature is the text
// of those calls. One named `use` and a capital is a custom hook: its signature is its whole body.
// React keeps a component's state across a refresh while its signature, and those of the custom
// hooks it calls, stay the same; every other component starts again. A module whose code cannot be
// read marks the script it is in, and the frame takes that script whole.

import { VENDOR_GLOBAL } from './parts.ts';

/** A component or a custom hook at the top level: its name and the place of its body. */
type Declared = { name: string; start: number; end: number };

const COMPONENT = /^[A-Z]/;
const HOOK = /^use[A-Z]/;

/** The name the lines give React Refresh's runtime, which the vendor part hands on. */
const API = '__kitvasRefresh__';

/** What a module that cannot be read says: the script it is in is never refreshed into a render. */
const WHOLE = 'globalThis.__KITVAS_SCRIPT__ && (globalThis.__KITVAS_SCRIPT__.whole = true);';

const OPENERS = new Set(['(', '[', '{']);
const CLOSERS = new Set([')', ']', '}']);
const NAME_CHAR = /[\w$]/;
/** Characters after which a `/` opens a regular expression, not a division. */
const BEFORE_PATTERN = new Set('(,=:[!&|?{};+-*%<>~^'.split(''));
/** Words after which a `/` opens a regular expression. */
const PATTERN_WORDS = new Set([
  'await',
  'case',
  'delete',
  'do',
  'else',
  'in',
  'instanceof',
  'new',
  'of',
  'return',
  'throw',
  'typeof',
  'void',
  'yield',
]);

const FUNCTION = /(?:export\s+(?:default\s+)?)?function\s+([A-Za-z_$][\w$]*)\s*\(/y;
const VARIABLE = /(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*/y;
const FUNCTION_VALUE = /function\b[^(]*\(/y;
const PARAMETER = /[A-Za-z_$][\w$]*\s*/y;
const SPACE = /\s*/y;
/** A call of a hook: `use`, or `use` and a capital, maybe on a namespace (`React.useState`). */
const HOOK_CALL = /(?<![\w$.])((?:[A-Za-z_$][\w$]*\.)*use(?:[A-Z][\w$]*)?)\s*\(/g;

/** The match of a sticky `pattern` at `at` of `text`, or `null`. */
function matchAt(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

function skipSpace(text: string, at: number): number {
  SPACE.lastIndex = at;
  SPACE.exec(text);
  return SPACE.lastIndex;
}

/** The index of the quote that ends the string opened at `from`; `undefined` when the line ends first. */
function quoteEnd(code: string, from: number): number | undefined {
  const quote = code[from];
  for (let at = from + 1; at < code.length; at += 1) {
    const char = code[at];
    if (char === '\\') at += 1;
    else if (char === quote) return at;
    else if (char === '\n') return undefined;
  }
  return undefined;
}

/** The index of the `/` that ends the regular expression opened at `from`; `undefined` for none. */
function patternEnd(code: string, from: number): number | undefined {
  let inClass = false;
  for (let at = from + 1; at < code.length; at += 1) {
    const char = code[at];
    if (char === '\\') at += 1;
    else if (char === '\n') return undefined;
    else if (char === '[') inClass = true;
    else if (char === ']') inClass = false;
    else if (char === '/' && !inClass) return at;
  }
  return undefined;
}

/** Where template text from `from` stops: at its closing backtick, or at the `$` of a `${`. */
function templateEnd(code: string, from: number): { at: number; opens: boolean } | undefined {
  for (let at = from; at < code.length; at += 1) {
    const char = code[at];
    if (char === '\\') at += 1;
    else if (char === '`') return { at, opens: false };
    else if (char === '$' && code[at + 1] === '{') return { at, opens: true };
  }
  return undefined;
}

/** Whether a `/` after `last`, and after the name `word` that ends there, opens a pattern. */
const opensPattern = (last: string, word: string): boolean =>
  last === '' || BEFORE_PATTERN.has(last) || (NAME_CHAR.test(last) && PATTERN_WORDS.has(word));

/**
 * `code` with what its strings, template texts, comments and regular expressions hold turned into
 * spaces, line breaks kept: brackets and names are then read from code alone. `undefined` when one
 * of them does not end.
 */
function blank(code: string): string | undefined {
  const out = code.split('');
  const hide = (from: number, to: number): void => {
    for (let at = from; at < to; at += 1) if (out[at] !== '\n') out[at] = ' ';
  };
  /** The depth of braces at which each template expression still open began. */
  const templates: number[] = [];
  let braces = 0;
  /** The last character of code read, spaces left out, and the name that ends there. */
  let last = '';
  let word = '';
  let at = 0;
  /** Reads template text from `at` to its end or its next `${`; `false` when it does not end. */
  const templateText = (): boolean => {
    const end = templateEnd(code, at);
    if (end === undefined) return false;
    hide(at, end.at);
    if (end.opens) {
      templates.push(braces);
      braces += 1;
      at = end.at + 2;
      last = '{';
    } else {
      at = end.at + 1;
      last = '`';
    }
    word = '';
    return true;
  };
  while (at < code.length) {
    const char = code[at] ?? '';
    const next = code[at + 1] ?? '';
    if (char === '"' || char === "'") {
      const end = quoteEnd(code, at);
      if (end === undefined) return undefined;
      hide(at + 1, end);
      at = end + 1;
      last = char;
      word = '';
    } else if (char === '`') {
      at += 1;
      if (!templateText()) return undefined;
    } else if (char === '}' && templates.at(-1) === braces - 1) {
      // The end of a template's `${…}`: its text goes on.
      templates.pop();
      braces -= 1;
      at += 1;
      if (!templateText()) return undefined;
    } else if (char === '/' && next === '/') {
      const end = code.indexOf('\n', at);
      const stop = end === -1 ? code.length : end;
      hide(at, stop);
      at = stop;
    } else if (char === '/' && next === '*') {
      const end = code.indexOf('*/', at + 2);
      if (end === -1) return undefined;
      hide(at, end + 2);
      at = end + 2;
    } else if (char === '/' && opensPattern(last, word)) {
      const end = patternEnd(code, at);
      if (end === undefined) return undefined;
      hide(at + 1, end);
      at = end + 1;
      last = '/';
      word = '';
    } else {
      if (char === '{') braces += 1;
      else if (char === '}') braces -= 1;
      if (NAME_CHAR.test(char)) word = NAME_CHAR.test(code[at - 1] ?? '') ? word + char : char;
      else if (char.trim() !== '') word = '';
      if (char.trim() !== '') last = char;
      at += 1;
    }
  }
  return templates.length === 0 ? out.join('') : undefined;
}

/** The index of the bracket that closes the one at `open`; `undefined` when none does. */
function closing(text: string, open: number): number | undefined {
  let depth = 0;
  for (let at = open; at < text.length; at += 1) {
    const char = text[at] ?? '';
    if (OPENERS.has(char)) depth += 1;
    else if (CLOSERS.has(char)) {
      depth -= 1;
      if (depth === 0) return at;
    }
  }
  return undefined;
}

/** Where an arrow's expression body from `from` ends: at a `;` or a `,` outside its brackets. */
function expressionEnd(text: string, from: number): number {
  let depth = 0;
  for (let at = from; at < text.length; at += 1) {
    const char = text[at] ?? '';
    if (OPENERS.has(char)) depth += 1;
    else if (CLOSERS.has(char)) {
      if (depth === 0) return at;
      depth -= 1;
    } else if (depth === 0 && (char === ';' || char === ',')) return at;
  }
  return text.length;
}

/** A function's body: the braces after its parameters, which open at `open`. */
function body(text: string, name: string, open: number): Declared | undefined {
  const close = closing(text, open);
  const start = close === undefined ? undefined : skipSpace(text, close + 1);
  if (start === undefined || text[start] !== '{') return undefined;
  const end = closing(text, start);
  return end === undefined ? undefined : { name, start, end: end + 1 };
}

/** An arrow function's body, when the value at `at` is one. */
function arrow(text: string, name: string, at: number): Declared | undefined {
  let arrowAt: number | undefined;
  if (text[at] === '(') {
    const close = closing(text, at);
    arrowAt = close === undefined ? undefined : skipSpace(text, close + 1);
  } else if (matchAt(PARAMETER, text, at)) arrowAt = PARAMETER.lastIndex;
  if (arrowAt === undefined || !text.startsWith('=>', arrowAt)) return undefined;
  const start = skipSpace(text, arrowAt + 2);
  if (text[start] !== '{') return { name, start, end: expressionEnd(text, start) };
  const end = closing(text, start);
  return end === undefined ? undefined : { name, start, end: end + 1 };
}

const named = (name: string): boolean => COMPONENT.test(name) || HOOK.test(name);

/** The component or custom hook a statement that starts at `at` declares. */
function declaration(text: string, at: number): Declared | undefined {
  const fn = matchAt(FUNCTION, text, at);
  if (fn) {
    const name = fn[1] ?? '';
    return named(name) ? body(text, name, fn.index + fn[0].length - 1) : undefined;
  }
  const variable = matchAt(VARIABLE, text, at);
  const name = variable?.[1] ?? '';
  if (!variable || !named(name)) return undefined;
  const init = variable.index + variable[0].length;
  const value = matchAt(FUNCTION_VALUE, text, init);
  return value ? body(text, name, value.index + value[0].length - 1) : arrow(text, name, init);
}

/** The components and custom hooks at the top level; `undefined` when the brackets do not pair. */
function declared(text: string): Declared[] | undefined {
  const found: Declared[] = [];
  let depth = 0;
  for (let at = 0; at < text.length; at += 1) {
    // esbuild starts each statement of the top level on a line of its own, at the line's start.
    if (depth === 0 && (at === 0 || text[at - 1] === '\n')) {
      const one = declaration(text, at);
      if (one) found.push(one);
    }
    const char = text[at] ?? '';
    if (OPENERS.has(char)) depth += 1;
    else if (CLOSERS.has(char)) depth -= 1;
    if (depth < 0) return undefined;
  }
  return depth === 0 ? found : undefined;
}

/** The hook calls in a body as written, and what they call, each once and never the body's own name. */
function hooks(
  text: string,
  code: string,
  { name, start, end }: Declared,
): { calls: string[]; callees: string[] } {
  const calls: string[] = [];
  const callees = new Set<string>();
  HOOK_CALL.lastIndex = start;
  for (
    let call = HOOK_CALL.exec(text);
    call !== null && call.index < end;
    call = HOOK_CALL.exec(text)
  ) {
    const close = closing(text, call.index + call[0].length - 1);
    calls.push(code.slice(call.index, close === undefined ? end : close + 1));
    callees.add(call[1] ?? '');
  }
  callees.delete(name);
  return { calls, callees: [...callees] };
}

/**
 * The lines that go after the text of one module of the draft part. `code` is esbuild's plain
 * JavaScript of the module, `undefined` when it has none; `file` is its path in the version. `''`
 * when the module declares no component and no custom hook.
 */
export function refreshFooter(code: string | undefined, file: string): string {
  const bare = code === undefined ? undefined : blank(code);
  const found = bare === undefined ? undefined : declared(bare);
  if (code === undefined || bare === undefined || found === undefined) return `;${WHOLE}`;
  const lines = found.flatMap((one) => {
    const { calls, callees } = hooks(bare, code, one);
    const custom = HOOK.test(one.name);
    const id = JSON.stringify(`${file} ${one.name}`);
    const key = JSON.stringify(custom ? code.slice(one.start, one.end) : calls.join('\n'));
    const nested = callees.length > 0 ? `, false, () => [${callees.join(', ')}]` : '';
    const signed = custom || calls.length > 0;
    return [
      ...(custom ? [] : [`${API}.register(${one.name}, ${id});`]),
      ...(signed ? [`${API}.setSignature(${one.name}, ${key}${nested});`] : []),
    ];
  });
  if (lines.length === 0) return '';
  const runtime = `const ${API} = globalThis.${VENDOR_GLOBAL}.refresh;`;
  return `;try { ${runtime} ${lines.join(' ')} } catch { ${WHOLE} }`;
}
