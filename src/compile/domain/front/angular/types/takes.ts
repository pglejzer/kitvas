// What a person gives each input and each output of a declaration, from the package's declaration
// files: the kind of value, its words, and the type as text with the package's own types it names
// written out. It speaks of the copy: a template is a node, and an instance of a component of the
// package is the element that component's copy draws. Read only: nothing of the package runs.

import type { DescribedPropType } from '../../../described.ts';
import type { IrTakes, Taken } from '../../../ir-takes.ts';
import { pattern } from '../members.ts';
import type { Declared, DeclaredInput } from '../read-package.ts';
import { answerOf } from '../starts.ts';
import { type Declarations, lineage, namesIn, ownParameters, parted, takers } from '../trigger.ts';

/** A `takes` past this many characters names its types' members alone, then not at all. */
const TAKES_MAX = 300;

/** `literal`: one word, in quotes. `union`: a form that is read as text only. */
type Kind = Exclude<DescribedPropType, 'enum' | 'component'> | 'literal' | 'unknown';

/** One member of a union; `of`: the components whose element it takes. */
type Arm = { kind: Kind; text: string; of?: string[] };

/** The forms a type's text tells its kind by; the first that fits. */
const FORMS: [Kind, RegExp][] = [
  ['unknown', /^(?:unknown|\{ ?\})$/],
  ['boolean', /^(?:boolean|true|false)$/],
  ['number', /^(?:number|-?\d+(?:\.\d+)?)$/],
  ['literal', /^(?:'[^']*'|"[^"]*")$/],
  // `string & {}` is any text beside words an editor still offers.
  ['string', /^(?:string(?: & .+)?|`.*`)$/],
  ['node', /^TemplateRef(?:<.*>)?$/],
  ['callback', /^(?:Function$|<.+>\(.*\) => )/],
  ['array', /\[\]$|^(?:readonly )?\[.*\]$|^(?:Readonly)?Array<.*>$/],
];

/** The kinds whose `type` does not say what they take. */
const UNTOLD: readonly DescribedPropType[] = ['array', 'callback', 'object', 'union'];

/** A name of a type's text, never a word in quotes. */
const NAME = /(?<![\w$'"])[A-Za-z_$][\w$]*(?![\w$'"])/g;
/** A named type, alone or with type arguments. */
const NAMED = /^([\w$]+)(?:<(.+)>)?$/;
/** What a signal input holds and, when it turns what it is given into that, what it is given. */
const SIGNAL = /^(?:InputSignal|InputSignalWithTransform|ModelSignal)<(.+)>$/;
const MODIFIERS = '(?:(?:readonly|public|protected|abstract|override) )*';

/** A type's text with each parameter as its argument, its default, or `unknown`. */
function filled(text: string, parameters: string[], given: string[]): string {
  if (parameters.length === 0) return text;
  const values = new Map(
    parameters.map((one, at): [string, string] => [
      namesIn(one)[0] ?? '',
      given[at] ?? / = (.+)$/.exec(one)?.[1] ?? 'unknown',
    ]),
  );
  return text.replace(NAME, (one) => values.get(one) ?? one);
}

/** A type as the copy takes it: a template is a node. */
const asCopied = (text: string): string =>
  text
    .split(/\bTemplateRef\b/)
    .map((part, at) => (at === 0 ? part : part.slice(ownParameters(part))))
    .join('ReactNode');

/** The names of an object type's members. */
const membersIn = (text: string): string[] =>
  /^\{.*\}$/.test(text)
    ? parted(text.slice(1, -1), ';').flatMap(
        (one) => /^(?:readonly )?([\w$]+)\??[:(<]/.exec(one)?.[1] ?? [],
      )
    : [];

/** Text an attribute hands in too, which the input turns into what it holds. */
const isPlain = ({ kind, text }: Arm): boolean =>
  ['boolean', 'number', 'string'].includes(kind) || /^(?:''|"")$/.test(text);

const isKnown = (arms: Arm[]): boolean =>
  arms.length > 0 && arms.every(({ kind }) => kind !== 'unknown');

/** One type for all the kinds a union holds, as a React package's props are told. */
function typeOf(kinds: Set<Kind>): DescribedPropType {
  const only = (...some: Kind[]): boolean => [...kinds].every((kind) => some.includes(kind));
  if (kinds.has('literal') && only('literal', 'string', 'number')) return 'enum';
  if (kinds.has('node') && only('node', 'string', 'number')) return 'node';
  const [one] = kinds;
  return kinds.size > 1 || one === undefined || one === 'literal' || one === 'unknown'
    ? 'union'
    : one;
}

/**
 * Whether what is declared says more than the kind the class's code tells: it holds that kind, and
 * for a boolean or a number something else than what an attribute hands in.
 */
function saysMore(kind: DeclaredInput['kind'], arms: Arm[]): boolean {
  if (kind === 'unknown') return true;
  if (kind === 'string') return arms.some((arm) => arm.kind === 'string' || arm.kind === 'literal');
  return arms.some((arm) => arm.kind === kind) && !arms.every(isPlain);
}

/** The reader of the declarations of a package that draws `drawn`. */
export function takesOf(
  drawn: readonly Declared[],
  declarations: Declarations,
): (declared: Declared) => IrTakes {
  const { heads, written } = declarations;
  /** By each type that takes a component of the package, the components it takes. */
  const elements = new Map<string, string[]>();
  for (const { className, exported } of drawn)
    if (exported)
      for (const name of takers(className, declarations))
        elements.set(name, [...(elements.get(name) ?? []), className]);

  /** Each statement of a class's body, its own type parameters filled, by the class. */
  const statements = new Map<string, string[]>();
  const statementsOf = (name: string): string[] => {
    const known = statements.get(name);
    if (known !== undefined) return known;
    const { text = '', parameters = [] } = written.get(name) ?? {};
    const found = parted(filled(text, parameters, []), ';');
    statements.set(name, found);
    return found;
  };

  /** What the first statement of the class or of what it extends that has the form `form` says. */
  const statedIn = (owner: string, form: string): string | undefined => {
    const stated = new RegExp(`^${form}$`);
    for (const one of lineage(owner, declarations))
      for (const statement of statementsOf(one)) {
        const found = stated.exec(statement)?.[1];
        if (found !== undefined) return found;
      }
    return undefined;
  };
  const heldBy = (owner: string, name: string): string | undefined =>
    statedIn(owner, `${MODIFIERS}${name}\\??: (.+)`) ??
    statedIn(owner, `${MODIFIERS}get ${name}\\(\\): (.+)`);

  /** The members of a type but null and undefined, each alias of a union opened. */
  const armsOf = (type: string, seen: readonly string[] = []): Arm[] => {
    // A function's answer may be a union of its own: the whole type is that function.
    if (answerOf(type) !== null) return [{ kind: 'callback', text: type }];
    return parted(type, '|').flatMap((text): Arm[] => {
      if (/^(?:null|undefined|void|never)$/.test(text)) return [];
      const form = FORMS.find(([, one]) => one.test(text));
      if (form !== undefined) return [{ kind: form[0], text }];
      if (/^\{.*\}$/.test(text) || parted(text, '&').length > 1) return [{ kind: 'object', text }];
      if (text.startsWith('(') && text.endsWith(')')) return armsOf(text.slice(1, -1), seen);
      const [, name = '', given = ''] = NAMED.exec(text) ?? [];
      const of = elements.get(name);
      if (of !== undefined) return [{ kind: 'element', text, of }];
      if (name === '' || seen.includes(name)) return [{ kind: 'union', text }];
      const alias = heads.has(name) ? undefined : written.get(name);
      if (alias === undefined) return [{ kind: 'object', text }];
      const whole = filled(alias.text, alias.parameters, parted(given, ','));
      const inner = armsOf(whole, [...seen, name]);
      const [only] = inner;
      // A name for one list, function or object is what the declaration calls it.
      return inner.length === 1 && only !== undefined && UNTOLD.some((one) => one === only.kind)
        ? [{ kind: only.kind, text }]
        : inner;
    });
  };

  /** A type's text, a name for what may be anything as `unknown`. */
  const shown = (text: string): string =>
    asCopied(text).replace(NAME, (one) => (written.get(one)?.text === 'unknown' ? 'unknown' : one));

  /** The text of an interface, with the members of those it extends, or of an alias. */
  const bodyOf = (name: string): string | undefined => {
    const kind = heads.get(name)?.kind;
    if (kind === 'class' || elements.has(name)) return undefined;
    if (kind === undefined) return written.get(name)?.text;
    const members = [...lineage(name, declarations)].flatMap((one) =>
      parted(written.get(one)?.text ?? '', ';'),
    );
    return members.length === 0 ? undefined : `{ ${members.join('; ')} }`;
  };

  /**
   * A type as text, then each type of the package it names, and those these name, written out
   * while there is room: `Row[]; Row = { id: string; size?: Size }; Size = 'small' | 'large'`.
   */
  const spelled = (type: string): string | undefined => {
    let said = shown(type);
    if (said.length > TAKES_MAX) return undefined;
    const names = new Set(namesIn(said));
    for (const name of names) {
      const body = bodyOf(name);
      if (body === undefined) continue;
      const text = shown(body);
      const own = (written.get(name)?.parameters ?? []).map((one) => namesIn(one)[0]).join(', ');
      const start = `${said}; ${name}${own === '' ? '' : `<${own}>`} = `;
      const short = `${start}{ ${membersIn(text).join(', ')} }`;
      if (start.length + text.length <= TAKES_MAX) {
        said = start + text;
        for (const inner of namesIn(text)) names.add(inner);
      } else if (membersIn(text).length > 0 && short.length <= TAKES_MAX) said = short;
    }
    return said;
  };

  /**
   * What an input is given: what the declaration accepts for it, what its signal or its setter
   * takes, or what it holds. One that takes anything, or several kinds of what an attribute hands
   * in, turns it into what it holds, which says more.
   */
  const givenTo = (owner: string, input: DeclaredInput): Arm[] => {
    const name = pattern(input.name);
    const held = heldBy(owner, name);
    const signal = SIGNAL.exec(held ?? '')?.[1];
    const [holds, takes] =
      signal === undefined
        ? [held, statedIn(owner, `${MODIFIERS}set ${name}\\([\\w$]+\\??: (.+)\\)`)]
        : parted(signal, ',');
    const read = [statedIn(owner, `static ngAcceptInputType_${name}: (.+)`), takes, holds]
      .map((one) => armsOf(one ?? ''))
      .filter(isKnown);
    return read.find((arms) => arms.length === 1 || !arms.every(isPlain)) ?? read.at(-1) ?? [];
  };

  const takenBy = (owner: string, input: DeclaredInput): Taken | undefined => {
    const arms = givenTo(owner, input);
    if (arms.length === 0 || !saysMore(input.kind, arms)) return undefined;
    const kinds = new Set(arms.map(({ kind }) => kind));
    const told = typeOf(kinds);
    // The copy types a prop its class's code tells is a number as one: its words are text only.
    const type = told === 'enum' && input.kind === 'number' ? 'union' : told;
    const words = arms.flatMap(({ kind, text }) => (kind === 'literal' ? [text.slice(1, -1)] : []));
    const open = type === 'enum' && kinds.size > 1;
    const texts = arms.map(({ kind, text }) =>
      kind === 'callback' && arms.length > 1 ? `(${text})` : text,
    );
    const takes =
      open || UNTOLD.includes(type) ? spelled([...new Set(texts)].join(' | ')) : undefined;
    const of = [...new Set(arms.flatMap((arm) => arm.of ?? []))];
    return {
      type,
      ...(type === 'enum' ? { values: [...new Set(words)] } : {}),
      ...(open ? { open: true as const } : {}),
      ...(of.length === 0
        ? {}
        : { description: `The element of ${of.join(' or ')}, from its ref.` }),
      ...(takes === undefined ? {} : { takes }),
    };
  };

  /** The function an output takes, by the type of what it gives; undefined when none is declared. */
  const calledBy = (owner: string, output: string): string | undefined => {
    const given = NAMED.exec(heldBy(owner, pattern(output)) ?? '')?.[2];
    if (given === undefined) return undefined;
    const [value = ''] = parted(given, ',');
    return spelled(value === 'void' ? '() => void' : `(value: ${value}) => void`);
  };

  return ({ className, inputs, outputs }) => ({
    props: Object.fromEntries(
      inputs.flatMap((input) => {
        const taken = takenBy(className, input);
        return taken === undefined ? [] : [[input.name, taken] as const];
      }),
    ),
    events: Object.fromEntries(
      outputs.flatMap(({ name }) => {
        const takes = calledBy(className, name);
        return takes === undefined ? [] : [[name, takes] as const];
      }),
    ),
  });
}
