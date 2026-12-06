// The service of the package that draws a component: a class others inject, offered by an entry
// point, with a method given a text, or a component by a type of the method's own, whose answer
// names the component in its type arguments or is a class that holds it in a field, or that holds
// it in a field of its own. Read from the declared types: nothing of the package runs.

import type { IrComponent } from '../../ir.ts';
import type { DeclaredService } from './read-package.ts';
import { type Declarations, lineage, namesIn, namesInside, takers } from './trigger.ts';

type Service = NonNullable<IrComponent['stand']['service']>;

/** A method a body declares on one line: its name, its type parameters, parameters and answer. */
const METHOD = /^\s*([\w$]+)(<[^(]*>)?\((.*)\): (.+);$/gm;
/** A field a body declares on one line: its type. */
const FIELD = /^\s*(?:readonly |public |protected )*[\w$]+\??: (.+);$/gm;

/** The items of a list, split at the commas that stand outside every bracket. */
function split(list: string): string[] {
  const found: string[] = [];
  let depth = 0;
  let one = '';
  for (const char of list) {
    if ('<([{'.includes(char)) depth += 1;
    else if ('>)]}'.includes(char) && depth > 0) depth -= 1;
    if (char === ',' && depth === 0) {
      found.push(one.trim());
      one = '';
    } else one += char;
  }
  return one.trim() === '' ? found : [...found, one.trim()];
}

type Method = { name: string; gives: Service['gives']; answer: string; settings: number };

/** A parameter whose type is a class, an interface or an alias: settings an empty object gives. */
const SETTINGS = /^[\w$]+: [A-Z][\w$.]*(?:<.*>)?$/;

/**
 * The methods of a class, or of a type it extends or implements, that draw from what they are
 * given: every parameter after the first optional or settings (`settings`, how many), and the
 * first a text, or a type that names one of the method's own type parameters (a component handed
 * to it).
 */
function methodsOf(service: string, declarations: Declarations): Method[] {
  const found: Method[] = [];
  for (const one of lineage(service, declarations))
    for (const [, name = '', typed = '', list = '', answer = ''] of (
      declarations.bodies.get(one) ?? ''
    ).matchAll(METHOD)) {
      const [first = '', ...others] = split(list);
      const required = others.filter((param) => !/^[\w$]+\?:/.test(param));
      if (required.some((param) => !SETTINGS.test(param))) continue;
      const settings = required.length;
      const type = /^[\w$]+: (.+)$/.exec(first)?.[1];
      const own = split(typed.slice(1, -1)).map((param) => namesIn(param)[0] ?? '');
      if (type === 'string') found.push({ name, gives: 'text', answer, settings });
      else if (type !== undefined && namesIn(type).some((part) => own.includes(part)))
        found.push({ name, gives: 'content', answer, settings });
    }
  return found;
}

/** The types of the fields a class, or a type it extends or implements, declares. */
const fieldTypes = (name: string, declarations: Declarations): string[] =>
  [...lineage(name, declarations)].flatMap((one) =>
    [...(declarations.bodies.get(one) ?? '').matchAll(FIELD)].map(([, type = '']) => type),
  );

/**
 * The service that draws the component of the class `name`, of `services` in the package's order:
 * the first method whose answer names a type that takes the component in its type arguments; else
 * of the methods whose answer is a class with a field of such a type, or of a service with a field
 * of its own of such a type, the first given a component, then the first given a text. Null when
 * none.
 */
export function serviceOf(
  name: string,
  services: readonly DeclaredService[],
  declarations: Declarations,
): Service | null {
  const taken = takers(name, declarations);
  const takes = (names: string[]): boolean => names.some((one) => taken.has(one));
  const held: Service[] = [];
  const holds = (holder: string): boolean =>
    fieldTypes(holder, declarations).some((type) => takes(namesIn(type)));
  for (const { className, from } of services)
    for (const method of methodsOf(className, declarations)) {
      const service: Service = {
        name: className,
        from,
        method: method.name,
        gives: method.gives,
        ...(method.settings === 0 ? {} : { settings: method.settings }),
      };
      if (takes(namesInside(method.answer))) return service;
      const [holder = ''] = namesIn(method.answer);
      if (holds(holder) || holds(className)) held.push(service);
    }
  return held.find((one) => one.gives === 'content') ?? held[0] ?? null;
}
