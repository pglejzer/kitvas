// How a person opens a component that draws only when opened (its template is parts its class draws
// somewhere else): the directive of the package with an input whose declared type takes the
// component, that is names its class, a class it extends or an interface it implements, never a
// class it implements; of several, the one whose input's type agrees most with the component's
// heritage. Read from the declaration files the manifests name, the base packages' too: nothing of
// the package runs. A component a trigger opens gains an open state that draws its parts; one with
// none draws them where it stands. When its class declares a method named like the open state that
// asks for no argument, the run calls it, and a component may be the trigger too.

import { type IrComponent, type IrExpr, OPEN_PROP } from '../../ir.ts';
import { pattern } from './members.ts';
import type { Declared } from './read-package.ts';

export type Trigger = NonNullable<IrComponent['stand']['trigger']>;

/**
 * A class's or an interface's head: the types it extends, those it implements, the names in the
 * type arguments it gives them (`extends Base<Field<D>>` gives `Field`, `D`), and whether it takes
 * type parameters of its own (`class A<T>`).
 */
type Head = {
  kind: 'class' | 'interface';
  extended: string[];
  implemented: string[];
  given: string[];
  typed: boolean;
};

/**
 * What the declaration files say: each type's head, each class's body, and each type alias's text,
 * by name. `written`: each class, interface and alias whole, however many lines it takes, for what
 * the description says a prop takes; the stands read the alias's one line.
 */
export type Declarations = {
  heads: Map<string, Head>;
  bodies: Map<string, string>;
  aliases: Map<string, string>;
  written: Map<string, Written>;
};

/** A type's own parameters, each as written (`T = unknown`), and its body or text, `tidied`. */
type Written = { parameters: string[]; text: string };

const IDENTIFIER = /[A-Za-z_$][\w$]*/g;

/** The open state: false at rest, so the example at rest draws what the package draws there. */
export const OPEN: IrComponent['props'][number] = {
  name: OPEN_PROP,
  source: OPEN_PROP,
  kind: 'boolean',
  initial: 'false',
};

/** A text without what stands inside angle brackets: `A<B<C>> extends D<E>` is `A extends D`. */
function outer(text: string): string {
  let depth = 0;
  let kept = '';
  for (const char of text) {
    if (char === '<') depth += 1;
    else if (char === '>' && depth > 0) depth -= 1;
    else if (depth === 0) kept += char;
  }
  return kept;
}

export const namesIn = (text: string): string[] =>
  [...text.matchAll(IDENTIFIER)].map(([one]) => one);

/** The names that stand inside angle brackets: `A<B<C>> | D<E>` gives `B`, `C`, `E`. */
export function namesInside(text: string): string[] {
  let depth = 0;
  let kept = '';
  for (const char of text) {
    if (char === '<') depth += 1;
    else if (char === '>' && depth > 0) depth -= 1;
    kept += depth > 0 && char !== '<' ? char : ' ';
  }
  return namesIn(kept);
}

/**
 * The parts of a type, split where `separator` stands outside every bracket; the `>` of `=>`
 * closes none.
 */
export function parted(type: string, separator: '|' | '&' | ',' | ';'): string[] {
  const members: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < type.length; at += 1) {
    const char = type.charAt(at);
    if ('(<[{'.includes(char)) depth += 1;
    else if (')]}'.includes(char) || (char === '>' && type.charAt(at - 1) !== '='))
      depth = Math.max(0, depth - 1);
    else if (char === separator && depth === 0) {
      members.push(type.slice(from, at));
      from = at + 1;
    }
  }
  members.push(type.slice(from));
  return members.map((one) => one.trim()).filter((one) => one !== '');
}

/** How long the type parameters a head starts with are (`<T, D>`): 0 when it starts with none. */
export function ownParameters(rest: string): number {
  if (!rest.startsWith('<')) return 0;
  let depth = 0;
  for (const [at, char] of [...rest].entries()) {
    if (char === '<') depth += 1;
    else if (char === '>') depth -= 1;
    if (depth === 0) return at + 1;
  }
  return rest.length;
}

/** A class's or an interface's head (`class A<T> extends B implements C, D`), up to its body. */
const HEAD = /^(?:export )?(?:declare )?(?:abstract )?(class|interface) ([\w$]+)([^{]*)\{/gm;
/** A type alias on one line (`type Rows<T> = readonly T[] | Source<T>;`): its name and its text. */
const ALIAS = /^(?:export )?(?:declare )?type ([\w$]+)(?:<[^=]*>)? = ([^;]+);$/gm;
/** How any type alias starts, and where the declaration it starts ends. */
const ALIAS_HEAD = /^(?:export )?(?:declare )?type ([\w$]+)/gm;
const ALIAS_END = /;[ \t]*(?:\r?\n(?![ \t}])|$)/;

/**
 * A text of a declaration file on one line, with no comment and no module before a name
 * (`i0.Thing`, or a type import in place), what may be anything written `unknown`.
 */
const tidied = (text: string): string =>
  text
    .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, () => '')
    .replace(/\bimport\("[^"]*"\)\.|(?<![\w$.'"])(?:i\d+|_[\w$]+)\./g, () => '')
    .replace(/(?<![\w$'"-])any(?![\w$'"-])/g, () => 'unknown')
    .replace(/\s+/g, () => ' ')
    .replace(/; \}/g, () => ' }')
    .trim();

/** The type parameters a head starts with, each as written. */
const parametersOf = (rest: string): string[] =>
  parted(tidied(rest.slice(1, Math.max(1, ownParameters(rest) - 1))), ',');

/**
 * Each class and interface of the declaration files: the types it extends and those it implements,
 * the names in the type arguments it gives them, whether it takes type parameters, and its body,
 * up to the line that closes it (the files close a top-level declaration at the line's start). A
 * name a file declares both ways is a class with the members of both. And each type alias, with its
 * text, and each of them whole.
 */
export function declarationsOf(texts: string[]): Declarations {
  const heads = new Map<string, Head>();
  const bodies = new Map<string, string>();
  const aliases = new Map<string, string>();
  const written: Declarations['written'] = new Map();
  for (const text of texts) {
    const here = new Map<string, string>();
    for (const head of text.matchAll(HEAD)) {
      const [whole, kind = '', name = '', rest = ''] = head;
      const parameters = ownParameters(rest);
      const heritage = rest.slice(parameters);
      const [extending = '', implementing = ''] = outer(heritage).split(/\bimplements\b/);
      const known = heads.get(name);
      heads.set(name, {
        kind: kind === 'class' || known?.kind === 'class' ? 'class' : 'interface',
        extended: [
          ...(known?.extended ?? []),
          ...namesIn(extending).filter((one) => one !== 'extends'),
        ],
        implemented: [...(known?.implemented ?? []), ...namesIn(implementing)],
        given: [...(known?.given ?? []), ...namesInside(heritage)],
        typed: parameters > 0 || known?.typed === true,
      });
      const start = (head.index ?? 0) + whole.length;
      const end = text.indexOf('\n}', start);
      const body = text.slice(start, end < 0 ? text.length : end);
      const all = `${here.get(name) ?? ''}${body}\n`;
      here.set(name, all);
      bodies.set(name, all);
      // One closed on its first line (`{}`) has no body: the next line-start brace is another's.
      const own = text.startsWith('}', start) ? '' : tidied(body);
      written.set(name, { parameters: parametersOf(rest), text: own });
    }
    for (const [, name = '', type = ''] of text.matchAll(ALIAS)) aliases.set(name, type.trim());
    for (const head of text.matchAll(ALIAS_HEAD)) {
      const rest = text.slice((head.index ?? 0) + head[0].length);
      const whole = rest.slice(0, ALIAS_END.exec(rest)?.index);
      const type = tidied(whole.slice(ownParameters(whole))).replace(/^= (?:\| )?/, () => '');
      written.set(head[1] ?? '', { parameters: parametersOf(whole), text: type });
    }
  }
  return { heads, bodies, aliases, written };
}

/**
 * A type that names an alias, alone or with type arguments, as the alias's text (`Rows<T>` is
 * `readonly T[] | Source<T>`); any other type as it is.
 */
export function unaliased(type: string, { aliases }: Declarations): string {
  const name = outer(type).trim();
  return (/^[\w$]+$/.test(name) ? aliases.get(name) : undefined) ?? type;
}

/** True when the class or interface `name` takes type parameters of its own (`class A<T>`). */
export const typed = (name: string, { heads }: Declarations): boolean =>
  heads.get(name)?.typed === true;

/** `name` and each type `next` gives of a head reached, however far up. */
function reached(
  name: string,
  { heads }: Declarations,
  next: (head: Head) => string[],
): Set<string> {
  const found = new Set<string>();
  const visit = (one: string): void => {
    if (found.has(one)) return;
    found.add(one);
    const head = heads.get(one);
    for (const up of head === undefined ? [] : next(head)) visit(up);
  };
  visit(name);
  return found;
}

/**
 * `name` and every type it extends or implements, however far up: where a member of it may be
 * declared.
 */
export const lineage = (name: string, declarations: Declarations): Set<string> =>
  reached(name, declarations, (head) => [...head.extended, ...head.implemented]);

/** A method named like the open state that may be called with no argument, as a body declares it. */
const OPEN_METHOD = new RegExp(
  `^\\s*(?:(?:public|protected|abstract) )*${OPEN_PROP}\\(\\s*(?:\\)|[\\w$]+\\?|\\.\\.\\.)`,
  'm',
);

/**
 * The method the run calls to open a component of the class `name`: the one named like the open
 * state, when the class or a type it extends or implements declares it with no argument it needs;
 * undefined when none does.
 */
export function callOf(name: string, declarations: Declarations): string | undefined {
  const declares = [...lineage(name, declarations)].some((one) =>
    OPEN_METHOD.test(declarations.bodies.get(one) ?? ''),
  );
  return declares ? OPEN_PROP : undefined;
}

/**
 * The types that take a component of the class `name`: the class, each class it extends however
 * far up, and each interface one of those implements, with the interfaces that one extends. A
 * class named in `implements` takes it not: the component borrows that class's shape (a matcher,
 * a strategy), and is none of it.
 */
export function takers(name: string, declarations: Declarations): Set<string> {
  const interfaces = (names: string[]): string[] =>
    names.filter((one) => declarations.heads.get(one)?.kind !== 'class');
  return reached(name, declarations, (head) =>
    head.kind === 'class'
      ? [...head.extended, ...interfaces(head.implemented)]
      : interfaces(head.extended),
  );
}

/**
 * The type a class reads its member `member` as, declared in its body or a base's: a field, a
 * getter's answer, else a setter's argument (which may take more, to turn into it); null when none
 * says.
 */
export function memberType(
  owner: string,
  member: string,
  declarations: Declarations,
): string | null {
  const name = pattern(member);
  const forms = [
    new RegExp(`^\\s*(?:readonly |public |protected )*${name}\\??: (.+);$`, 'm'),
    new RegExp(`^\\s*get ${name}\\(\\): (.+);$`, 'm'),
    new RegExp(`^\\s*set ${name}\\([\\w$]+\\??: (.+)\\);$`, 'm'),
  ];
  for (const one of lineage(owner, declarations)) {
    const body = declarations.bodies.get(one) ?? '';
    for (const form of forms) {
      const found = form.exec(body)?.[1];
      if (found !== undefined) return found;
    }
  }
  return null;
}

/**
 * What opens `component`: of the package's drawn declarations (`drawn`, in its order), the one with
 * an input whose declared type takes it and agrees most with it, that is names the most of the
 * types that take it and of the names in the type arguments its class gives the types it extends
 * or implements. The directives come first, so the first of them wins a tie; a component may open
 * it only when the run calls its method (`called`), since a person opens through a directive. Null
 * when none takes it.
 */
export function triggerOf(
  component: Declared,
  drawn: readonly Declared[],
  declarations: Declarations,
  called: boolean,
): Trigger | null {
  const taken = takers(component.className, declarations);
  const given = declarations.heads.get(component.className)?.given ?? [];
  const agrees = new Set([...taken, ...given]);
  const candidates = [
    ...drawn.filter((one) => one.kind === 'directive'),
    ...(called
      ? drawn.filter((one) => one.kind === 'component' && one.className !== component.className)
      : []),
  ];
  let best: { trigger: Trigger; score: number } | null = null;
  for (const candidate of candidates)
    for (const input of candidate.inputs) {
      const type = memberType(candidate.className, input.name, declarations);
      const names = new Set(type === null ? [] : namesIn(type));
      if (![...names].some((name) => taken.has(name))) continue;
      const score = [...names].filter((name) => agrees.has(name)).length;
      if (score > (best?.score ?? 0))
        best = { trigger: { name: candidate.className, input: input.name }, score };
    }
  return best?.trigger ?? null;
}

/**
 * A component whose template is only parts it draws somewhere else, as a person opens it: with a
 * trigger, its open state first among its props, its parts drawn only when it is open, and the
 * method the run calls (`call`) when there is one. With none, or with a prop of the open state's
 * name already, no trigger: its parts stay where it stands.
 */
export function opened(
  made: IrComponent,
  trigger: Trigger | null,
  call: string | undefined,
): IrComponent {
  if (trigger === null || namesOpen(made))
    return { ...made, stand: { ...made.stand, trigger: null } };
  const test: IrExpr = { kind: 'read', from: 'prop', name: OPEN_PROP };
  return {
    ...made,
    props: [OPEN, ...made.props],
    template: [{ kind: 'if', branches: [{ test, children: made.template }] }],
    stand: { ...made.stand, trigger, ...(call === undefined ? {} : { call }) },
  };
}

/** True when a prop of the component is named as the open state: the prop stays the package's own. */
export const namesOpen = (made: IrComponent): boolean =>
  made.props.some((one) => one.name === OPEN_PROP || one.source === OPEN_PROP);

/**
 * A component a service draws, with the open state the service draws it in first among its props
 * and the service in its stand; its template stays as it is. Unchanged with a prop of the open
 * state's name already.
 */
export function served(
  made: IrComponent,
  service: NonNullable<IrComponent['stand']['service']>,
): IrComponent {
  if (namesOpen(made)) return made;
  return { ...made, props: [OPEN, ...made.props], stand: { ...made.stand, service } };
}
