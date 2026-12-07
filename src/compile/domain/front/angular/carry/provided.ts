// What the root of every copy gives, read from the package's code (`carry.ts`): a class the root
// provides, and a provider function that takes no argument.

import type { Shaped } from './rewrite.ts';
import { closing, listed } from './script.ts';

/** Whether the function `code` takes no argument it must be given (`length` 0). */
export function takesNone(code: string): boolean {
  const open = code.indexOf('(');
  const [first] = open < 0 ? [] : listed(code, open + 1, closing(code, open));
  if (first === undefined) return true;
  const param = code.slice(first.start, first.end).replace(/\{[^}]*\}|\[[^\]]*\]/g, '');
  return param.startsWith('...') || param.includes('=');
}

/**
 * Whether the text of a class's declaration as one others inject says the root provides it: one
 * declared `providedIn: 'root'`, or a service not declared `autoProvided: false`.
 */
export const rootDeclared = (declared: string): boolean =>
  /providedIn:\s*['"]root['"]/.test(declared) ||
  (declared.includes('ɵɵngDeclareService(') && !/autoProvided:\s*false/.test(declared));

/** Whether the class `text` (`shaped` its shape) says the root provides it. */
export function rootProvided(text: string, shaped: Shaped): boolean {
  const own = shaped.members.find((one) => one.isStatic && one.name === 'ɵprov');
  return own !== undefined && rootDeclared(text.slice(own.span.start, own.span.end));
}
