// What the package's own render holds the same in every example of a component, beside the
// compiler's own drawing of each: a member's value at rest, a prop's value where the examples leave
// it, a member every part its code keeps held alike, and a class or an attribute of an element both
// sides draw at the same place, or that only the elements a loop draws at one index hold there.
// Comments and text are no elements; an element no node of the component draws (one of another
// component's template, drawn in place) has no place. And what its instance held and its elements
// held once opened, for the copy's open state, past the one element the package's code moved, if
// it moved one.

import { type IrBinding, type IrComponent, type IrNode, OPEN_PROP } from '../ir.ts';
import { placesOf } from '../ir-walk.ts';
import { selectorsOf } from '../owners.ts';
import { alternatives } from '../selector.ts';
import { literal } from './at-rest.ts';
import { elementsOf, endOf, type Part, rootOf } from './markup.ts';
import { CALLS, openMembers } from './names.ts';
import { ITEM_MARK, PLACE_MARK, REFLECTED, SCOPE_MARK } from './original.ts';
import { keptCalls } from './reads.ts';
import { openedParts } from './view.ts';
import { MEASURED_NOTE } from './view-fields.ts';

/**
 * What the package drew of one example: its original's text, and what its instance held; `whole`
 * when the text is the parts the run stood it in, with it, as it draws nothing where it stands;
 * `held` when the run stood it as its mount's `held` gives it.
 */
export type Drawn = { html: string; values: Record<string, unknown>; whole?: true; held?: true };

/**
 * An example a copy is measured by: what it sets, the host tag it is drawn with (null for the
 * first), and what the package drew of it.
 */
export type Measuring = {
  set: Record<string, unknown>;
  tag: string | null;
  drawn: Drawn | undefined;
};

/**
 * What one element holds beyond the compiler's drawing of it, by the place of its node; `item`,
 * when only the elements a loop draws at that index (in its innermost loop) hold it.
 */
export type Fact = {
  at: number;
  item?: number;
  classes: string[];
  attributes: Record<string, string>;
};

/** A fact's key among those of one example: its place, and its index when it is an item's. */
export const keyOf = ({ at, item }: Fact): string =>
  item === undefined ? `${at}` : `${at}:${item}`;

/** The facts of one component, each the same in every example. */
export type Measured = {
  /** A member's value at rest, the same in every example of the component. */
  members: Record<string, unknown>;
  /**
   * By the place of an IR node in the template's order (0 is the host): what its element holds
   * beyond the compiler's drawing; with an `item`, what only its elements at that index hold.
   */
  nodes: Fact[];
  /**
   * By place, what its element holds in the open example beyond the compiler's drawing and beyond
   * `nodes`: what the package's code adds once it is open. Only when there is some.
   */
  opened?: Fact[];
  /**
   * Where the package's code moved one element once open, when the open example's elements pair
   * only past that move. Only when it moved one.
   */
  moved?: Move;
};

/**
 * An element moved: the place of its node, and of the node whose element it then stands in as the
 * last child.
 */
type Move = { at: number; into: number };

/** The compiler's drawing of an example and the package's, each from the drawing's root. */
type Scoped = { drawing: Part[]; own: Part[] };

/** What both facts hold: the first one's classes in its order, and attributes of the same value. */
const common = (one: Fact, other: Fact): Fact => ({
  ...one,
  classes: one.classes.filter((name) => other.classes.includes(name)),
  attributes: Object.fromEntries(
    Object.entries(one.attributes).filter(([name, value]) => other.attributes[name] === value),
  ),
});

/**
 * The compiler's drawing (`traced`) and the package's (`html`), each from the drawing's root: its
 * first element, the host or the first part a component draws once opened. Undefined when the
 * compiler could not draw it.
 */
function scopedOf(traced: string | null, html: string): Scoped | undefined {
  if (traced === null) return undefined;
  const scope = elementsOf(traced)[0]?.attributes.get(SCOPE_MARK);
  if (scope === undefined) return undefined;
  return { drawing: rootOf(traced, SCOPE_MARK, scope), own: rootOf(html, SCOPE_MARK, scope) };
}

/**
 * By key (`keyOf`), what the package's elements hold and the drawing's lack, paired in order: by
 * place, the same on every element of the place; by place and index, the same on its elements at
 * that index and not held by some other element of the place (a value every element holds, each
 * its own, is each one's data). Undefined when the compiler could not draw it, or the two draw
 * different elements.
 */
function factsOf(
  scoped: Scoped | undefined,
  counts: (attribute: string) => boolean,
): Map<string, Fact> | undefined {
  if (scoped === undefined) return undefined;
  const { drawing, own } = scoped;
  if (own.length !== drawing.length) return undefined;
  const byPlace = new Map<number, Fact[]>();
  for (const [index, one] of drawing.entries()) {
    const theirs = own[index];
    if (theirs === undefined || theirs.tag !== one.tag || theirs.depth !== one.depth) {
      return undefined;
    }
    const place = one.attributes.get(PLACE_MARK);
    if (place === undefined) continue;
    const item = one.attributes.get(ITEM_MARK);
    const fact: Fact = {
      at: Number(place),
      ...(item === undefined ? {} : { item: Number(item) }),
      classes: theirs.classes.filter((name) => !one.classes.includes(name)),
      attributes: Object.fromEntries(
        [...theirs.attributes].filter(([name]) => counts(name) && !one.attributes.has(name)),
      ),
    };
    byPlace.set(fact.at, [...(byPlace.get(fact.at) ?? []), fact]);
  }
  const facts = new Map<string, Fact>();
  for (const [at, list] of byPlace) {
    const every = list.reduce(common);
    const whole: Fact = { at, classes: every.classes, attributes: every.attributes };
    facts.set(keyOf(whole), whole);
    const lacked = (name: string): boolean =>
      list.some((one) => !Object.hasOwn(one.attributes, name));
    for (const item of new Set(list.flatMap((one) => one.item ?? []))) {
      const there = list.filter((one) => one.item === item).reduce(common);
      const fact: Fact = {
        at,
        item,
        classes: there.classes.filter((name) => !every.classes.includes(name)),
        attributes: Object.fromEntries(
          Object.entries(there.attributes).filter(([name]) => lacked(name)),
        ),
      };
      facts.set(keyOf(fact), fact);
    }
  }
  return facts;
}

/**
 * The one move after which the package's elements pair with the drawing's (`factsOf`): an element
 * drawn once, with all it holds, out of its place and in as the last child of another drawn once.
 * Where several moves pair, the one after which each element holds the package's own text. With
 * the facts it pairs; undefined when there is no such move, or more than one.
 */
function movedOf(
  { drawing, own }: Scoped,
  counts: (attribute: string) => boolean,
): { moved: Move; facts: Map<string, Fact> } | undefined {
  const once = (one: Part): boolean =>
    one.attributes.has(PLACE_MARK) && !one.attributes.has(ITEM_MARK);
  const place = (one: Part): number => Number(one.attributes.get(PLACE_MARK));
  const texts = (list: Part[]): string => list.map((one) => one.text).join('\n');
  const found: { moved: Move; facts: Map<string, Fact>; text: string }[] = [];
  // A move keeps the count of elements: one the package drew more or less is no move.
  if (own.length !== drawing.length) return undefined;
  for (const [from, element] of drawing.entries()) {
    if (!once(element)) continue;
    const end = endOf(drawing, from);
    const rest = [...drawing.slice(0, from), ...drawing.slice(end)];
    for (const [to, into] of rest.entries()) {
      if (!once(into)) continue;
      const shift = into.depth + 1 - element.depth;
      const moved = drawing.slice(from, end).map((one) => ({ ...one, depth: one.depth + shift }));
      const after = endOf(rest, to);
      const list = [...rest.slice(0, after), ...moved, ...rest.slice(after)];
      const facts = factsOf({ drawing: list, own }, counts);
      if (facts !== undefined)
        found.push({ moved: { at: place(element), into: place(into) }, facts, text: texts(list) });
    }
  }
  // Two elements of one tag that hold no element pair both ways: what each holds tells which moved.
  const told = found.length > 1 ? found.filter(({ text }) => text === texts(own)) : found;
  return told.length === 1 ? told[0] : undefined;
}

/** A fact of one example as every other holds it at its key; undefined where one has none. */
function inAll(fact: Fact, others: Map<string, Fact>[]): Fact | undefined {
  let kept = fact;
  for (const one of others) {
    const other = one.get(keyOf(fact));
    if (other === undefined) return undefined;
    kept = common(kept, other);
  }
  return kept;
}

/** The facts of the examples' elements, each the same in all; [] when one has none. */
export function nodesOf(each: (Map<string, Fact> | undefined)[]): Fact[] {
  const known = each.flatMap((one) => (one === undefined ? [] : [one]));
  const [facts, ...rest] = known;
  if (facts === undefined || known.length < each.length) return [];
  return [...facts.values()].flatMap((fact) => {
    const kept = inAll(fact, rest);
    if (kept === undefined) return [];
    return kept.classes.length > 0 || Object.keys(kept.attributes).length > 0 ? [kept] : [];
  });
}

/** Each fact of one example beyond what `known` gives at its key; [] for none. */
export function beyond(facts: Map<string, Fact> | undefined, known: Fact[]): Fact[] {
  return [...(facts?.values() ?? [])].flatMap((fact) => {
    const given = known.find((one) => keyOf(one) === keyOf(fact));
    const classes = fact.classes.filter((name) => !given?.classes.includes(name));
    const attributes = Object.fromEntries(
      Object.entries(fact.attributes).filter(([name]) => given?.attributes[name] === undefined),
    );
    return classes.length > 0 || Object.keys(attributes).length > 0
      ? [{ ...fact, classes, attributes }]
      : [];
  });
}

/** A value with the keys of each object sorted, so the same data reads as the same text. */
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== 'object' || value === null) return value;
  const entries: [string, unknown][] = Object.entries(value);
  entries.sort(([a], [b]) => (a < b ? -1 : Number(a > b)));
  return Object.fromEntries(entries.map(([key, inner]) => [key, sorted(inner)]));
}

/** Whether two values hold the same data, whatever the order of their keys. */
export const same = (one: unknown, other: unknown): boolean =>
  JSON.stringify(sorted(one)) === JSON.stringify(sorted(other));

/**
 * What every other example's instance held with the same data as the first's, in its order. Of a
 * member whose calls the run kept (`CALLS`): each call an example kept, by its arguments, but for
 * one the examples answer differently, which is no fact; no entry when none is left.
 */
function membersOf(
  first: Record<string, unknown>,
  others: Record<string, unknown>[],
): Record<string, unknown> {
  const all = [first, ...others];
  const names = [...new Set(all.flatMap((one) => Object.keys(one)))];
  return Object.fromEntries(
    names.flatMap((name): [string, unknown][] => {
      if (!name.endsWith(CALLS)) {
        const held = all.every((one) => Object.hasOwn(one, name) && same(one[name], first[name]));
        return held ? [[name, first[name]]] : [];
      }
      const calls = all.flatMap((one): [string, unknown][] => {
        const kept = one[name];
        return typeof kept === 'object' && kept !== null ? Object.entries(kept) : [];
      });
      const agreed = calls.filter(([args, answer]) =>
        calls.every(([other, theirs]) => other !== args || same(theirs, answer)),
      );
      return agreed.length === 0 ? [] : [[name, Object.fromEntries(agreed)]];
    }),
  );
}

/** Whether a sheet of `css` names an attribute in a selector. */
export function namedIn(css: string): (attribute: string) => boolean {
  const selectors = selectorsOf(css).flatMap((rule) => alternatives(rule));
  const names = new Set(selectors.flatMap((one) => one.attributes));
  return (attribute) => names.has(attribute);
}

/**
 * Whether an attribute is a fact: `named` says a sheet the compiler read names it, or it is `role`,
 * `tabindex` (a tab stop decides focus) or `aria-*`; a mark of kitvas's own never is.
 */
export const counting =
  (named: (attribute: string) => boolean) =>
  (attribute: string): boolean =>
    !attribute.startsWith('data-kv-') &&
    (named(attribute) ||
      attribute === 'role' ||
      attribute === 'tabindex' ||
      attribute.startsWith('aria-'));

/**
 * The facts of one component from its examples: the compiler's drawing of each with its places
 * (`traced`, null when it could not draw it) beside the package's (`drawn`, undefined when the
 * package did not draw it); an attribute as `counting` counts it. A member, a class or an
 * attribute is a fact only when the package drew every example, and a class or an attribute only
 * when every example draws the same elements on both sides. One the example that sets the open
 * state (`open`) holds beyond those, at a place the compiler draws, is a fact of the open state
 * (`opened`): that needs only the open example drawn by the package, its elements paired in order
 * or past the one element its code moved (`movedOf`). Undefined when there is no fact.
 */
export function measuredOf(
  examples: { traced: string | null; drawn: Drawn | undefined; open?: boolean }[],
  named: (attribute: string) => boolean,
): Measured | undefined {
  const counts = counting(named);
  const pairs = examples.flatMap(({ traced, drawn }) =>
    drawn === undefined ? [] : [{ traced, drawn }],
  );
  // What every example holds is known only when the package drew every one.
  const whole = pairs.length === examples.length ? pairs : [];
  const [first, ...others] = whole;
  const members =
    first === undefined
      ? {}
      : membersOf(
          first.drawn.values,
          others.map(({ drawn }) => drawn.values),
        );
  const nodes = nodesOf(
    whole.map(({ traced, drawn }) => factsOf(scopedOf(traced, drawn.html), counts)),
  );
  const open = examples.find((one) => one.open === true);
  const scoped = open?.drawn === undefined ? undefined : scopedOf(open.traced, open.drawn.html);
  const inOrder = factsOf(scoped, counts);
  const move = inOrder === undefined && scoped !== undefined ? movedOf(scoped, counts) : undefined;
  const opened = beyond(inOrder ?? move?.facts, nodes);
  const none = Object.keys(members).length === 0 && nodes.length === 0 && opened.length === 0;
  if (none && move === undefined) return undefined;
  return {
    members,
    nodes,
    ...(opened.length === 0 ? {} : { opened }),
    ...(move === undefined ? {} : { moved: move.moved }),
  };
}

type Prop = IrComponent['props'][number];

/**
 * A value a prop can start at in the copy: of its kind; for the kind `unknown`, any plain one or an
 * object, never a list.
 */
const fits = (kind: Prop['kind'], value: unknown): boolean =>
  kind === 'unknown'
    ? ['string', 'number', 'boolean', 'object'].includes(typeof value) && !Array.isArray(value)
    : typeof value === kind;

/** The one value of the prop's kind every example of `list` held; undefined when there is none. */
const heldBy = (prop: Prop, list: Measuring[]): unknown => {
  const held = list.map(({ drawn }) => drawn?.values[prop.name]);
  const [value] = held;
  return fits(prop.kind, value) && held.every((one) => same(one, value)) ? value : undefined;
};

/** A measured default in the source's text, with the note before it. */
const noted = (value: unknown): string => `${MEASURED_NOTE} ${JSON.stringify(value)}`;

/**
 * `component` with the default the package's own render gave each prop, for its copy: when the
 * package drew every example, at least one leaves the prop (`set` holds what an example sets), and
 * each that leaves it held the same value, of the prop's kind. A value the source starts the prop
 * at, and null where it starts none, change nothing. Where they held different values, and each
 * host tag has examples that leave the prop and held one value, the prop starts at its tag's
 * (`byTag`). The examples themselves stay as the source makes them.
 */
export function measuredProps(component: IrComponent, examples: Measuring[]): IrComponent {
  if (examples.some(({ drawn }) => drawn === undefined)) return component;
  const tags = component.host.tags;
  const props = component.props.map((prop): Prop => {
    const leaving = examples.filter(({ set }) => !Object.hasOwn(set, prop.name));
    const value = heldBy(prop, leaving);
    if (value === (literal(prop.initial) ?? null)) return prop;
    if (value !== undefined) return { ...prop, initial: noted(value) };
    const each = tags.map((tag) =>
      heldBy(
        prop,
        leaving.filter((one) => (one.tag ?? tags[0]) === tag),
      ),
    );
    if (each.length < 2 || each.includes(undefined)) return prop;
    const byTag = Object.fromEntries(
      tags.slice(1).map((tag, index): [string, string] => [tag, noted(each[index + 1])]),
    );
    return { ...prop, initial: noted(each[0]), byTag };
  });
  return { ...component, props };
}

/** Each item's own field `name`; null when one is no object or lacks it. */
function fieldsAt(items: unknown[], name: string): unknown[] | null {
  const values: unknown[] = [];
  for (const item of items) {
    if (typeof item !== 'object' || item === null || !Object.hasOwn(item, name)) return null;
    values.push(Reflect.get(item, name));
  }
  return values;
}

/**
 * `component` with what the parts its code keeps (`stand.queried`) held alike in the package's own
 * render, for its copy: each member the look calls on a part (`keptCalls`) that every part of every
 * example held, with the same value. Nothing when the package did not draw every example, or drew
 * no part. The copy's kept part gives what a draft gives it ahead of these (`keptOf`).
 */
export function measuredKept(component: IrComponent, examples: Measuring[]): IrComponent {
  const { queried } = component.stand;
  if (queried === undefined || examples.some(({ drawn }) => drawn === undefined)) return component;
  const items: unknown[] = examples.flatMap(({ drawn }) => {
    const list: unknown = drawn?.values[queried.member];
    // An example whose list was not read holds no value of any member.
    return Array.isArray(list) ? list : [undefined];
  });
  const held: Record<string, string> = {};
  for (const name of keptCalls(component)) {
    const values = fieldsAt(items, name);
    const [first] = values ?? [];
    if (values !== null && values.length > 0 && values.every((one) => same(one, first)))
      held[name] = noted(first);
  }
  if (Object.keys(held).length === 0) return component;
  return { ...component, stand: { ...component.stand, queried: { ...queried, held } } };
}

/**
 * What the copy's open state answers ahead of its behaviour, by member: from the example that sets
 * the open state, each member the view reads and does not call, as the package's instance held it
 * after the press, where that differs from the member's value at rest (a state's) or the member
 * has none known (it is open). A value that is no data has no entry in what the package drew, so
 * the behaviour answers it. {} when no example opens the component, or the package did not draw it.
 */
export function openedOf(component: IrComponent, examples: Measuring[]): Record<string, unknown> {
  const values = examples.find(({ set }) => set[OPEN_PROP] === true)?.drawn?.values ?? {};
  const answers: Record<string, unknown> = {};
  for (const [member, { called, rest }] of openMembers(component)) {
    if (called || !Object.hasOwn(values, member)) continue;
    if (rest === undefined || !same(values[member], rest)) answers[member] = values[member];
  }
  return answers;
}

/** The name a binding decides in the markup: a property's is the attribute it reflects. */
const decides = ({ target, name }: IrBinding): string =>
  target === 'property' ? (REFLECTED[name] ?? name.toLowerCase()) : name;

/** The element nodes of `list` and of the elements in it: each drawn once wherever `list` is. */
const drawnOnce = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => (node.kind === 'element' ? [node, ...drawnOnce(node.children)] : []));

/**
 * The facts, of the open state too, without a class or an attribute the node at their place binds:
 * its binding decides it, and a fact of the member it reads belongs in the skeleton. The move only
 * between element nodes drawn once wherever the component is (under no loop or condition but its
 * open state's own): the copy would move one where the package never draws it. Refused, the open
 * state's facts, paired past it, go with it. Undefined when none is left.
 */
export function unbound(facts: Measured | undefined, component: IrComponent): Measured | undefined {
  if (facts === undefined) return undefined;
  const places = placesOf(component);
  const bound = new Map<number, IrBinding[]>([[0, component.host.bound]]);
  for (const [node, at] of places) if ('bound' in node) bound.set(at, node.bound);
  const free = (list: Fact[]): Fact[] =>
    list.flatMap((fact) => {
      const binds = (name: string, targets: IrBinding['target'][]): boolean =>
        (bound.get(fact.at) ?? []).some(
          (one) => targets.includes(one.target) && decides(one) === name,
        );
      const classes = fact.classes.filter((name) => !binds(name, ['class']));
      const attributes = Object.fromEntries(
        Object.entries(fact.attributes).filter(([name]) => !binds(name, ['attribute', 'property'])),
      );
      const kept = classes.length > 0 || Object.keys(attributes).length > 0;
      return kept ? [{ ...fact, classes, attributes }] : [];
    });
  const once = new Set(
    drawnOnce(openedParts(component) ?? component.template).map((node) => places.get(node)),
  );
  const { moved } = facts;
  const move = moved && once.has(moved.at) && once.has(moved.into) ? moved : undefined;
  const nodes = free(facts.nodes);
  const opened = moved === move ? free(facts.opened ?? []) : [];
  const none = Object.keys(facts.members).length === 0 && nodes.length === 0 && opened.length === 0;
  if (none && move === undefined) return undefined;
  return {
    members: facts.members,
    nodes,
    ...(opened.length === 0 ? {} : { opened }),
    ...(move === undefined ? {} : { moved: move }),
  };
}
