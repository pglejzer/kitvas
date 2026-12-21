// The trial's variants of one component's example: its opening holding a button, its optional
// strings and booleans written, its required values sampled.

import type { DescribedComponent, DescribedExample, DescribedProp } from '../../described.ts';
import { SRC_SAMPLE } from './example.ts';
import { inWords } from './words.ts';

/** The element child: one focusable element holding the name in words, for a component that takes one element; the imports its opening needs. Null when it holds no element, or when its children are an array: one element child is never a list. */
export const withButton = (c: DescribedComponent): DescribedExample | null =>
  c.opening === null ||
  c.alone === null ||
  c.props.some((p) => p.name === 'children' && p.type === 'array')
    ? null
    : {
        title: 'Default',
        code: `${c.opening}<button type="button">${inWords(c.name)}</button></${c.name}>`,
        imports: c.alone.imports,
      };

/** `code` with `attrs` written right after the first element named `name`, never one whose longer name starts with it. */
export const withAttrs = (name: string, code: string, attrs: string): string =>
  code.replace(new RegExp(`<${name}(?=[\\s>/])`), (start) => `${start}${attrs}`);

/** The names of the optional props of a kind, in the order declared. */
const optionalOf = (c: DescribedComponent, type: DescribedProp['type']): string[] =>
  c.props.filter((p) => p.type === type && p.required !== true).map((p) => p.name);

/** Each name as an attribute: ` a b`. */
const attrsOf = (names: string[]): string => names.map((name) => ` ${name}`).join('');

/** `alone` with every optional string prop written by its name in words, a `src` the sample source (words would be a failed request). */
export const withStrings = (c: DescribedComponent, alone: DescribedExample): DescribedExample => ({
  ...alone,
  code: withAttrs(
    c.name,
    alone.code,
    attrsOf(optionalOf(c, 'string').map((n) => `${n}="${n === 'src' ? SRC_SAMPLE : inWords(n)}"`)),
  ),
});

/** HTML's global attributes that hide or block whatever carries them. */
const HIDES = new Set(['hidden', 'inert']);

/** Every optional boolean prop on, as its bare name, but those HTML hides with: code may require a prop its type leaves optional. */
export const flagsOf = (c: DescribedComponent): string =>
  attrsOf(optionalOf(c, 'boolean').filter((n) => !HIDES.has(n)));

/** `c` with its optional booleans on in its opening, when they are not yet. */
export const withOwnFlags = (c: DescribedComponent): DescribedComponent =>
  c.opening === null || c.opening.includes(flagsOf(c))
    ? c
    : { ...c, opening: withAttrs(c.name, c.opening, flagsOf(c)) };

/** `alone` with its flags on. */
export const withFlags = (c: DescribedComponent, alone: DescribedExample): DescribedExample => ({
  ...alone,
  code: withAttrs(c.name, alone.code, flagsOf(c)),
});

/**
 * `code` with each required number of `c` written 1, each required string the sample source and
 * each required boolean true: the last resort for a package that refuses 0, fetches what a string
 * names, or draws only once a required flag is on.
 */
function sampled(c: DescribedComponent, code: string): string {
  let out = code;
  for (const p of c.props) {
    if (p.required !== true) continue;
    const swap: [string, string] | undefined =
      p.type === 'number'
        ? ['{0}', '{1}']
        : p.type === 'string'
          ? [`"${inWords(p.name)}"`, `"${SRC_SAMPLE}"`]
          : p.type === 'boolean'
            ? ['{false}', '{true}']
            : undefined;
    if (swap === undefined) continue;
    const [from, to] = swap;
    out = out.replace(` ${p.name}=${from}`, () => ` ${p.name}=${to}`);
  }
  return out;
}

/** `alone` with its samples. */
export const withSamples = (c: DescribedComponent, alone: DescribedExample): DescribedExample => ({
  ...alone,
  code: sampled(c, alone.code),
});

/** `c` with its samples in its opening. */
export const withOwnSamples = (c: DescribedComponent): DescribedComponent =>
  c.opening === null ? c : { ...c, opening: sampled(c, c.opening) };

/**
 * `code` with the optional booleans of `c` named `default` and a capital (React's uncontrolled
 * initial state) on, each one `code` does not write yet. Other booleans stay off: one may keep
 * the component closed.
 */
export const withDefaults = (c: DescribedComponent, code: string): string =>
  withAttrs(
    c.name,
    code,
    attrsOf(
      optionalOf(c, 'boolean').filter(
        (n) => /^default[A-Z]/.test(n) && !new RegExp(` ${n}(?=[\\s>/=])`).test(code),
      ),
    ),
  );
