// What a run of the package's own code needs of an example: the example in the source's own markup,
// the parts of the package it stands in and those it holds, what a parent of the package gives it,
// the directive that opens it or the method the run calls, the component whose opening draws it,
// the service that draws it, what a page puts around it, and what to read on the mounted component.

import { type IrComponent, type IrExpr, OPEN_PROP, type Rest } from '../ir.ts';
import { alternatives, fit } from '../selector.ts';
import { placed } from './in-place.ts';
import {
  callKey,
  callSets,
  each,
  expressions,
  IDENTIFIER,
  type Loop,
  label,
  openMembers,
} from './names.ts';
import { SCOPE_MARK, VOID } from './original.ts';

/** The attribute on the element the run presses to open the example's component. */
const PRESS_MARK = 'data-kv-press';
/** The attribute on the component the run opens by calling its method; its value is the method. */
const OPEN_MARK = 'data-kv-open';
/** The reference the source's markup gives the opened component to its trigger by. */
const OPENED = 'kvOpened';
/** The name the definition's part takes each item of the list by. */
const ITEM = 'kvItem';
/** The segment of a field's path that stands for each item of a list the view loops over. */
const EACH = '[]';

export type CompiledRead = {
  member: string;
  /** The fields below the member the view reads, each as a path; empty: the value itself. */
  fields: string[][];
  /** The arguments the view calls it with at rest; null when the view does not call it. */
  args: Rest[] | null;
  /** The name its value is given under, in the drawn example's values and in the values file. */
  as: string;
};

export type CompiledMount = {
  /** The example in the source's own markup; its own element carries the scope mark. */
  markup: string;
  /**
   * The classes the markup uses: the component, each part it holds (the definition that draws one
   * first), each part it stands in with the others that part holds, then the directive that opens
   * it.
   */
  imports: { name: string; from: string }[];
  /**
   * What a page needs around the root where it stands (a row in a table); two empty texts mostly.
   */
  frame: [string, string];
  reads: CompiledRead[];
  /**
   * Only for the open example of a component a service draws (`stand.service`): the run calls the
   * service's method with the markup, as text or as the content of a component of its own, and
   * finds the component in what it drew; the markup stands nowhere.
   */
  service?: NonNullable<IrComponent['stand']['service']>;
};

/** How many parts deep an example stands at most. */
const DEEPEST = 3;
/** Where the root stands in what `placed` puts around it. */
const ROOT = '\u0000';

/**
 * A text as a single-quoted script literal. A double quote and an ampersand are written as escapes:
 * the first would close the attribute the literal stands in, the second could start an entity.
 */
const scriptText = (text: string): string => {
  const inner = JSON.stringify(text).slice(1, -1);
  const safe = inner.replaceAll('\\"', '\\u0022').replaceAll('&', '\\u0026').replaceAll("'", "\\'");
  return `'${safe}'`;
};

type Rooted = { from: 'open' | 'prop'; member: string; path: string[] };

/**
 * The open member or prop a chain of fields starts at, and the fields: `_box.size.wide`. The item
 * of a loop (`loops`, the outermost first) stands for each item of the list the loop reads, `[]`
 * in the path: `choice.label` in a loop of `choice` over `_choices` is `_choices`, `[]`, `label`.
 */
function rootedOf(expr: IrExpr, loops: readonly Loop[]): Rooted | null {
  if (expr.kind === 'member') {
    const inner = rootedOf(expr.object, loops);
    return inner === null ? null : { ...inner, path: [...inner.path, expr.name] };
  }
  if (expr.kind !== 'read') return null;
  if (expr.from === 'open' || expr.from === 'prop')
    return { from: expr.from, member: expr.name, path: [] };
  for (let at = loops.length - 1; expr.from === 'local' && at >= 0; at -= 1) {
    const loop = loops[at];
    if (loop === undefined || loop.item !== expr.name) continue;
    const list = rootedOf(loop.of, loops.slice(0, at));
    return list === null ? null : { ...list, path: [...list.path, EACH] };
  }
  return null;
}

/**
 * The fields the look reads on each open member or each prop (`from`), by name, outside a
 * listener: a path inside a longer one is left out, and a method called on a value is no field.
 */
function fieldsOf(component: IrComponent, from: Rooted['from']): Map<string, string[][]> {
  const paths = new Map<string, string[][]>();
  for (const { expr, look, loops } of expressions(component)) {
    if (!look) continue;
    const methods = new Set<IrExpr>();
    each(expr, (inner) => {
      if (inner.kind === 'call') methods.add(inner.callee);
      const read = inner.kind === 'member' && methods.has(inner) ? null : rootedOf(inner, loops);
      if (read === null || read.from !== from || read.path.length === 0) return;
      const found = paths.get(read.member) ?? [];
      paths.set(read.member, found);
      if (!found.some((path) => path.join('.') === read.path.join('.'))) found.push(read.path);
    });
  }
  const longer = (own: string[][], path: string[]): boolean =>
    own.some((other) => other.length > path.length && path.every((name, at) => other[at] === name));
  return new Map(
    [...paths].map(([member, own]) => [member, own.filter((path) => !longer(own, path))]),
  );
}

/**
 * One entry for each open member the look reads, in open order: the fields read on it
 * (`fieldsOf`), and the arguments it is called with. A member called with several sets of
 * arguments has an entry for each, under its call (`callKey`); one called with an argument that is
 * no literal cannot be asked, as at rest (`at-rest.ts`).
 */
export function readsOf(component: IrComponent): CompiledRead[] {
  const paths = fieldsOf(component, 'open');
  const sets = callSets(component);
  const members = component.open.filter((entry) => entry.look && IDENTIFIER.test(entry.name));
  return [...new Set(members.map((entry) => entry.name))].flatMap((member): CompiledRead[] => {
    const fields = paths.get(member) ?? [];
    const called = sets.get(member);
    if (called === undefined) return [{ member, fields, args: null, as: member }];
    if (called === null) return [];
    return called.map((args) => ({
      member,
      fields,
      args,
      as: called.length > 1 ? callKey(member, args) : member,
    }));
  });
}

/**
 * What the open example asks once opened beyond `asked`: each other member the view reads and
 * does not call, a state the compiler reads at its value at rest too. The copy's open state
 * answers each by that value (`openedOf`); one that is no data (a function, an object of a class)
 * gets no entry from the run, so the behaviour answers it.
 */
function openedReads(component: IrComponent, asked: CompiledRead[]): CompiledRead[] {
  const known = new Set(asked.map((read) => read.member));
  return [...openMembers(component)].flatMap(([member, { called }]): CompiledRead[] =>
    called || known.has(member) ? [] : [{ member, fields: [], args: null, as: member }],
  );
}

/** A binding of the source's markup (` [name]="`): the input it names. */
const BINDING = / \[([\w$.-]+)\]="/g;
/** An attribute of an opening: ` name` or ` name="value"`. */
const ATTRIBUTE = / ([\w-]+)(?:="[^"]*")?/g;

/**
 * `opening` and `more` after it, without each attribute of the opening that a binding in `more`
 * names: the framework gives an input the text of the attribute of its name first, ahead of the
 * binding, and a bound name stands for the selector's attribute as well.
 */
function headOf(opening: string, more: string): string {
  const bound = new Set([...more.matchAll(BINDING)].map(([, name = '']) => name.toLowerCase()));
  const kept = opening.replace(ATTRIBUTE, (whole, name: string) =>
    bound.has(name.toLowerCase()) ? '' : whole,
  );
  return `${kept}${more}`;
}

/** A component's element as its stand opens it, `more` added to its opening, holding `inner`. */
function elementOf(one: IrComponent, inner = '', more = ''): string {
  const tag = one.host.tags[0] ?? 'div';
  const head = `${headOf(one.stand.opens[0] ?? `<${tag}`, more)}>`;
  return VOID.has(tag) ? head : `${head}${inner}</${tag}>`;
}

const importOf = (one: IrComponent): { name: string; from: string } => ({
  name: one.name,
  from: one.stand.from,
});

/** True when the slot's selection `select` asks for the element `one`'s selector makes. */
const asks = (select: string, one: IrComponent): boolean =>
  alternatives(one.selector).some(
    ({ tag, attributes, classes }) => fit(select, tag ?? 'div', attributes, classes) > 0,
  );

/**
 * The parts a component's content is made of: when it takes no content of its own (no default
 * slot), each named slot that asks for a part that must stand inside it, with that part, in the
 * slots' order. The run needs them there, and the copy draws them there too.
 */
export function partsHeld(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): { slot: string; part: IrComponent }[] {
  if (component.slots.some((slot) => slot.name === null)) return [];
  const inside = [...all.values()].filter((one) => one.stand.inside === component.name);
  return component.slots.flatMap(({ name, select }) => {
    const part = select === null ? undefined : inside.find((one) => asks(select, one));
    return name === null || part === undefined ? [] : [{ slot: name, part }];
  });
}

/** What a parent of the package fills a component with: three of one part, each with its text. */
export type Given = {
  part: IrComponent;
  texts: string[];
  /** The part's text inputs the component's drawing reads of each part: each is given its text. */
  named: string[];
  /** The definition that draws the part for each item of a list; null: the parts stand as given. */
  definition: IrComponent | null;
};

/**
 * What a parent of the package fills `component` with, three of one part, each with its label
 * numbered: the part its definition draws for each item of its list (`defines`), the part whose
 * members its drawing reads (`queried`), or, for one a trigger opens, the part its content query
 * asks for (`asks`). Null for any other, and for one whose part or definition is none of the
 * package's components.
 */
export function partsGiven(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): Given | null {
  const { defines, asks, trigger, queried } = component.stand;
  const definition = defines === undefined ? null : all.get(defines.definition);
  const part = all.get(defines?.part ?? queried?.part ?? (trigger ? (asks ?? '') : ''));
  if (part === undefined || definition === undefined) return null;
  const read = fieldsOf(component, 'open').get(queried?.member ?? '') ?? [];
  const named = part.props.flatMap(({ name, kind }) =>
    kind === 'string' && read.some((path) => path[0] === EACH && path[1] === name) ? [name] : [],
  );
  return { part, texts: [1, 2, 3].map((at) => `${label(part.name)} ${at}`), named, definition };
}

/**
 * The parts a parent gives, in the source's own markup: the definition on the part, which draws
 * it for each item of the list and hands it the item; else the three parts, each with its text,
 * in itself and in each input `named`.
 */
function givenMarkup({ part, texts, named, definition }: Given): string {
  const inputs = (text: string): string =>
    named.map((name) => part.stand.gives[name]?.join(scriptText(text)) ?? '').join('');
  if (definition === null) return texts.map((text) => elementOf(part, text, inputs(text))).join('');
  const name = /\[([\w-]+)/.exec(definition.selector)?.[1] ?? '';
  return elementOf(part, `{{ ${ITEM} }}`, ` *${name}="let ${ITEM}"`);
}

/**
 * What a parent of the package gives the component, by member, as script literals: the list its
 * definition draws a part for each item of (the parts' texts), then the value its class throws
 * without when it starts.
 */
function fedOf(component: IrComponent, given: Given | null): Record<string, string> {
  const { defines, starts } = component.stand;
  const list =
    defines === undefined || given === null
      ? {}
      : { [defines.data]: `[${given.texts.map(scriptText).join(', ')}]` };
  return { ...list, ...starts };
}

/**
 * What opens `component`, as the source's markup gives it the component: the directive, or the
 * component, holding the parts its content is made of; marked for the press unless the run calls
 * the component's own method (`stand.call`). The classes it uses, the trigger first.
 */
function triggerIn(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): { uses: IrComponent[]; markup: string } | null {
  const { trigger, call } = component.stand;
  const directive = trigger ? all.get(trigger.name) : undefined;
  const around = trigger ? directive?.stand.gives[trigger.input] : undefined;
  if (directive === undefined || around === undefined) return null;
  const pressed = call === undefined ? ` ${PRESS_MARK}` : '';
  const gives = `${around[0]}${OPENED}${around[1]}${pressed}`;
  const holds = partsHeld(directive, all).map(({ part }) => part);
  const inner = holds.map((one) => elementOf(one)).join('');
  return { uses: [directive, ...holds], markup: elementOf(directive, inner, gives) };
}

/** A variant of an example: its tag, its values by member, and its text as markup. */
type Variant = { tag: string | null; values: Record<string, string | boolean>; text: string };

/**
 * What an example asks of the mounted component: the open members the look reads, then each prop
 * nothing in `set` gives that the source gives, under the prop's own name, with the fields the look
 * reads on it: the package may give it at run time a value the source does not say. An open example
 * (`open`) then asks the other members the view reads (`openedReads`): the package's own word on
 * the open state.
 */
function readsFor(component: IrComponent, set: ReadonlySet<string>, open: boolean): CompiledRead[] {
  const fields = fieldsOf(component, 'prop');
  const left = component.props.flatMap(({ name }): CompiledRead[] =>
    set.has(name) || !Object.hasOwn(component.stand.gives, name)
      ? []
      : [{ member: name, fields: fields.get(name) ?? [], args: null, as: name }],
  );
  const reads = [...readsOf(component), ...left];
  return [...reads, ...(open ? openedReads(component, reads) : [])];
}

/**
 * The example of `component` in the source's own markup. The open example of one a service draws
 * stands nowhere: the run hands the service its text, the component's name as text. An example
 * that sets nothing, of one another component's code draws (`stand.within`), is that component's
 * example (its open one when it opens) with no root marked, the part's classes first and each class
 * once: the run finds the part in what that component drew, and reads it there. Any other stands
 * where it stands (`standing`).
 */
export function mountOf(
  component: IrComponent,
  variant: Variant,
  all: ReadonlyMap<string, IrComponent>,
): CompiledMount {
  const { service, within } = component.stand;
  const open = variant.values[OPEN_PROP] === true;
  if (service !== undefined && open) {
    const reads = readsFor(component, new Set(Object.keys(variant.values)), true);
    const own = [importOf(component)];
    return { markup: label(component.name), imports: own, frame: ['', ''], reads, service };
  }
  const parent = all.get(within ?? '');
  if (parent === undefined || variant.tag !== null || Object.keys(variant.values).length > 0)
    return standing(component, variant, all);
  const values = parent.stand.trigger ? { [OPEN_PROP]: true } : {};
  const drawn = standing(parent, { tag: null, values, text: '' }, all);
  return {
    markup: drawn.markup.replace(` ${SCOPE_MARK}="${parent.name}"`, ''),
    imports: [importOf(component), ...drawn.imports.filter((one) => one.name !== component.name)],
    frame: drawn.frame,
    reads: readsFor(component, new Set(), false),
  };
}

/**
 * The example of `component` with a variant's values, its tag, and its text as markup, where it
 * stands in the source's own markup: given what a parent of the package gives it (`partsGiven`,
 * `fedOf`) where the example sets nothing, holding the parts its content is made of, and wrapped in
 * each part it stands in, beside the others that part holds, three deep at most. Its open example
 * stands after what opens it (`triggerIn`), which the run presses, or marked with the method the
 * run calls (`stand.call`). It asks what `readsFor` asks.
 */
function standing(
  component: IrComponent,
  variant: Variant,
  all: ReadonlyMap<string, IrComponent>,
): CompiledMount {
  const { stand } = component;
  const tag = variant.tag ?? component.host.tags[0] ?? 'div';
  const opening = stand.opens[Math.max(0, component.host.tags.indexOf(tag))] ?? `<${tag}`;
  const given = partsGiven(component, all);
  const literals = [
    ...Object.entries(variant.values).map(([member, value]): [string, string] => [
      member,
      typeof value === 'boolean' ? String(value) : scriptText(value),
    ]),
    ...Object.entries(fedOf(component, given)).filter(
      ([member]) => !Object.hasOwn(variant.values, member),
    ),
  ];
  const bound = literals.flatMap(([member, literal]) => {
    const around = stand.gives[member];
    return around === undefined ? [] : [`${around[0]}${literal}${around[1]}`];
  });
  const open = variant.values[OPEN_PROP] === true;
  const trigger = open ? triggerIn(component, all) : null;
  const named = trigger === null ? '' : ` #${OPENED}`;
  const called = open && stand.call !== undefined ? ` ${OPEN_MARK}="${stand.call}"` : '';
  const own = headOf(opening, bound.join(''));
  const head = `${own}${named}${called} ${SCOPE_MARK}="${component.name}">`;
  const holds = partsHeld(component, all).map(({ part }) => part);
  const parts = given === null ? '' : givenMarkup(given);
  const content = `${holds.map((one) => elementOf(one)).join('')}${parts}${variant.text}`;
  let markup = VOID.has(tag) ? head : `${head}${content}</${tag}>`;
  const imports = [
    component,
    ...holds,
    ...(given === null || given.definition === null ? [] : [given.definition]),
    ...(given === null ? [] : [given.part]),
  ].map(importOf);
  let inner = component.name;
  let part = all.get(stand.inside ?? '');
  for (let depth = 0; part !== undefined && depth < DEEPEST; depth += 1) {
    // The others the part holds stand beside the one inside it, each in its own slot.
    const row = partsHeld(part, all).map((one) => one.part);
    const beside = row.some((one) => one.name === inner) ? row : [];
    const held = beside.map((one) => (one.name === inner ? markup : elementOf(one))).join('');
    markup = elementOf(part, beside.length === 0 ? markup : held);
    imports.push(importOf(part), ...beside.filter((one) => one.name !== inner).map(importOf));
    inner = part.name;
    part = all.get(part.stand.inside ?? '');
  }
  if (trigger !== null) {
    markup = `${trigger.markup}${markup}`;
    imports.push(...trigger.uses.map(importOf));
  }
  const [before = '', after = ''] = placed(tag, ROOT).split(ROOT);
  const set = new Set(literals.map(([member]) => member));
  return { markup, imports, frame: [before, after], reads: readsFor(component, set, open) };
}
