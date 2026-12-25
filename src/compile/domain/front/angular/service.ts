// The service of the package that draws a component: a class others inject, offered by an entry
// point, with a method given a text, a list, or a component by a type of the method's own, whose
// answer names the component in its type arguments or is a class that holds it in a field, or that
// holds it in a field of its own. Read from the declared types. And the service whose stream feeds a
// component what it keeps (`fedBy`): read from the classes' code and the declared types. Nothing of
// the package runs.

import type { IrComponent } from '../../ir.ts';
import { balancedAt, pattern } from './members.ts';
import type { Declared, DeclaredService } from './read-package.ts';
import { holdsList } from './starts.ts';
import { type Declarations, lineage, namesIn, namesInside, takers } from './trigger.ts';

type Service = NonNullable<IrComponent['stand']['service']>;
type Fed = NonNullable<IrComponent['stand']['fed']>;

/** A method a body declares on one line: its name, its type parameters, parameters and answer. */
const METHOD = /^\s*([\w$]+)(<[^(]*>)?\((.*)\): (.+);$/gm;
/** A field a body declares on one line: its name and its type. */
const FIELD = /^\s*(?:readonly |public |protected )*([\w$]+)\??: (.+);$/gm;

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

type Method = Pick<Service, 'gives' | 'member' | 'texts'> & {
  name: string;
  answer: string;
  settings: number;
};

/** The framework's type of a component's class, alone or among others: `string | Type<T>`. */
const COMPONENT_CLASS = /(?:^|\| )Type</;
/** The type of what is shown as it is given: a text or a template, and nothing else. */
const TEXT_OR_TEMPLATE = /^(?:string \| TemplateRef<[^|]*>|TemplateRef<[^|]*> \| string)$/;

/**
 * The field that takes a component's class in the class or the interface `type` names: a method
 * given an object of it draws the component handed there, not the object itself. With its fields
 * that take a text or a template, when some do.
 */
function classField(type: string, { bodies }: Declarations): Pick<Service, 'member' | 'texts'> {
  const fields = [...(bodies.get(namesIn(type)[0] ?? '') ?? '').matchAll(FIELD)];
  const member = fields.find(([, , held = '']) => COMPONENT_CLASS.test(held))?.[1];
  if (member === undefined) return {};
  const texts = fields.flatMap(([, name = '', held = '']) =>
    TEXT_OR_TEMPLATE.test(held) ? [name] : [],
  );
  return texts.length === 0 ? { member } : { member, texts };
}

/** A parameter whose type is a class, an interface or an alias: settings an empty object gives. */
const SETTINGS = /^[\w$]+: [A-Z][\w$.]*(?:<.*>)?$/;

/**
 * The methods of a class, or of a type it extends or implements, that draw from what they are
 * given: every parameter after the first optional or settings (`settings`, how many), and the
 * first a text, a list, or a type that names one of the method's own type parameters (a component
 * handed to it, itself or in a field of an object: `classField`).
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
      else if (type !== undefined && holdsList(type))
        found.push({ name, gives: 'list', answer, settings });
      else if (type !== undefined && namesIn(type).some((part) => own.includes(part)))
        found.push({ name, gives: 'content', ...classField(type, declarations), answer, settings });
    }
  return found;
}

/** The types of the fields a class, or a type it extends or implements, declares. */
const fieldTypes = (name: string, declarations: Declarations): string[] =>
  [...lineage(name, declarations)].flatMap((one) =>
    [...(declarations.bodies.get(one) ?? '').matchAll(FIELD)].map(([, , type = '']) => type),
  );

/**
 * What the object a service's method takes must hold for the service's code (`body`) to pick the
 * component `name`: the member it compares with a text as it does (`x.kind === "ask" ? Name :`),
 * with that text. Empty when it picks by none.
 */
function pickedBy(name: string, body: string): Pick<Service, 'set'> {
  const picks = new RegExp(
    `\\b[\\w$]+\\.([\\w$]+) === (["'])([^"']*)\\2 \\? ${pattern(name)}(?![\\w$])`,
  );
  const [, member, , text = ''] = picks.exec(body) ?? [];
  return member === undefined ? {} : { set: { [member]: text } };
}

/**
 * The service that draws the component of the class `name`, of `services` in the package's order:
 * the first method whose answer names a type that takes the component in its type arguments; else
 * of the methods whose answer is a class with a field of such a type, or of a service with a field
 * of its own of such a type, the first given a component, then the first given a text, then a list.
 * One given an object also gives it what makes the service pick this component (`pickedBy`). Null
 * when none.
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
  for (const { className, from, body } of services)
    for (const method of methodsOf(className, declarations)) {
      const service: Service = {
        name: className,
        from,
        method: method.name,
        gives: method.gives,
        ...(method.member === undefined ? {} : { member: method.member, ...pickedBy(name, body) }),
        ...(method.texts === undefined ? {} : { texts: method.texts }),
        ...(method.settings === 0 ? {} : { settings: method.settings }),
      };
      if (takes(namesInside(method.answer))) return service;
      const [holder = ''] = namesIn(method.answer);
      if (holds(holder) || holds(className)) held.push(service);
    }
  const given = (gives: Service['gives']): Service | undefined =>
    held.find((one) => one.gives === gives);
  return given('content') ?? given('text') ?? given('list') ?? null;
}

/** A field a class's code fills with what it injects: `notes = inject(Notes)`. */
const INJECTED = /\b([\w$]+) = inject\(([\w$]+)[,)]/g;
/**
 * A callback of one parameter a class's code subscribes to a stream of one of its fields with, up
 * to the brace its body opens with: `this.notes.said.subscribe((text) => {`.
 */
const SUBSCRIBED = /\bthis\.([\w$]+)\.([\w$]+)\.subscribe\(\(?([\w$]+)\)? => \{/g;
/** A method of a class's code with one parameter, up to the brace its body opens with. */
const ONE_PARAMETER = /^\s*([\w$]+)\(([\w$]+)\) \{$/gm;
/** A member a declared type holds, one a line: its name and its type. */
const MEMBER = /^\s*(?:readonly )?([\w$]+)\??: (.+);$/gm;
/** The declared types of an element of the page. */
const ELEMENT = /^(?:EventTarget|Node|\w*Element)$/;

/** A name as a pattern that matches it whole. */
const whole = (name: string): string => `(?<![\\w$])${pattern(name)}(?![\\w$])`;

/**
 * True when `body`, of a callback given `param`, keeps it: hands it to a call of a member, or sets
 * a member from it.
 */
const keeps = (body: string, param: string): boolean =>
  new RegExp(
    `\\bthis\\.[\\w$.]+\\([^()]*${whole(param)}|\\bthis\\.[\\w$]+ = [^;]*${whole(param)}`,
  ).test(body);

/**
 * The method of a service's code (`body`) that feeds its stream `stream` what it is given: its
 * body calls `next` of the stream with its parameter, or of the subject the stream is made of
 * (`stream = this.subject.asObservable()`).
 */
function feederOf(body: string, stream: string): string | undefined {
  const made = new RegExp(`^\\s*${pattern(stream)} = this\\.([\\w$]+)\\.asObservable\\(\\);$`, 'm');
  const subject = made.exec(body)?.[1] ?? stream;
  for (const found of body.matchAll(ONE_PARAMETER)) {
    const [head, method = '', param = ''] = found;
    const code = balancedAt(body, (found.index ?? 0) + head.length - 1);
    if (new RegExp(`\\bthis\\.${pattern(subject)}\\.next\\(${pattern(param)}\\)`).test(code))
      return method;
  }
  return undefined;
}

/**
 * What the method `method` of the service `service` is given, by its declared first parameter: the
 * example's text for a text; for an object, its members that take a text or an element, each by
 * name, but those named like an input of the component (`inputs`), which the example gives nothing.
 * Null when no declared type says.
 */
function givenTo(
  service: string,
  method: string,
  inputs: ReadonlySet<string>,
  declarations: Declarations,
): Fed['given'] | null {
  const typed = new RegExp(`^\\s*${pattern(method)}\\([\\w$]+\\??: ([^,)]+)[,)]`, 'm');
  for (const one of lineage(service, declarations)) {
    const type = typed.exec(declarations.bodies.get(one) ?? '')?.[1];
    if (type === undefined) continue;
    if (type === 'string') return 'text';
    const given: Record<string, 'text' | 'element'> = {};
    for (const holder of lineage(namesIn(type)[0] ?? '', declarations))
      for (const [, name = '', of = ''] of (declarations.bodies.get(holder) ?? '').matchAll(
        MEMBER,
      )) {
        if (inputs.has(name)) continue;
        if (of === 'string') given[name] = 'text';
        else if (ELEMENT.test(of)) given[name] = 'element';
      }
    return given;
  }
  return null;
}

/**
 * The service of `services` whose stream feeds the class `declared` what it keeps: the class
 * subscribes to a stream of a field it fills with that service (`inject`), with a callback that
 * keeps what it is handed (`keeps`), and a method of the service's code feeds that stream what it is
 * given (`feederOf`). The first such, with what its method is given (`givenTo`); null when none.
 */
function fedBy(
  declared: Declared,
  services: readonly DeclaredService[],
  declarations: Declarations,
): Fed | null {
  const code = declared.bodies.join('\n');
  const injected = new Map(
    [...code.matchAll(INJECTED)].map(([, field = '', type = '']) => [field, type] as const),
  );
  const inputs = new Set(declared.inputs.map(({ name }) => name));
  for (const found of code.matchAll(SUBSCRIBED)) {
    const [head, field = '', stream = '', param = ''] = found;
    const service = services.find(({ className }) => className === injected.get(field));
    const callback = balancedAt(code, (found.index ?? 0) + head.length - 1);
    if (service === undefined || !keeps(callback, param)) continue;
    const method = feederOf(service.body, stream);
    const given =
      method === undefined ? null : givenTo(service.className, method, inputs, declarations);
    if (method !== undefined && given !== null)
      return { name: service.className, from: service.from, method, given };
  }
  return null;
}

/**
 * `made`, whose classes are `drawn` in the same order, each one a service's stream feeds what it
 * keeps with that service in its stand (`fed`), which the run calls in each example.
 */
export function fedByServices(
  made: readonly IrComponent[],
  drawn: readonly Declared[],
  services: readonly DeclaredService[],
  declarations: Declarations,
): IrComponent[] {
  return made.map((one, at) => {
    const declared = drawn[at];
    const fed = declared === undefined ? null : fedBy(declared, services, declarations);
    return fed === null ? one : { ...one, stand: { ...one.stand, fed } };
  });
}
