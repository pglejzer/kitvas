// What the root of every copy gives, read from the package's code (`carry.ts`): a class the root
// provides, and a provider function whose code needs no argument.

import type { Read } from './found.ts';
import type { Declaration, Module } from './module.ts';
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

const INJECTOR = 'ɵɵngDeclareInjector(';
const PROVIDERS = /\bproviders\s*:\s*\[/u;

/** Whether an injector the module of the package's file declares lists the class `name` by its bare name. */
const listedByModule = ({ declared }: Module, name: string): boolean =>
  [...declared.values()].some(({ code }) => {
    const at = code.indexOf(INJECTOR);
    if (at < 0) return false;
    const given = code.slice(at, closing(code, at + INJECTOR.length - 1));
    const list = PROVIDERS.exec(given);
    if (list === null) return false;
    const open = list.index + list[0].length;
    return listed(given, open, closing(given, open - 1)).some(
      ({ start, end }) => given.slice(start, end) === name,
    );
  });

/**
 * Whether the root gives the class `one` (`shaped` its shape): it says so itself, or a module of
 * its file (`read`) lists it among its providers, which a page that imports the module gives.
 */
export function rootProvided(one: Declaration, shaped: Shaped, read: Read | undefined): boolean {
  const own = shaped.members.find((member) => member.isStatic && member.name === 'ɵprov');
  if (own === undefined) return false;
  return (
    rootDeclared(one.text.slice(own.span.start, own.span.end)) ||
    (read !== undefined && listedByModule(read.module, one.name))
  );
}
