// What the package's own render holds the same in every example of a component, beside the
// compiler's own drawing of each: a member's value at rest, a prop's value where the examples leave
// it, and a class or an attribute of an element both sides draw at the same place. Comments and
// text are no elements; an element no node of the component draws (one of another component's
// template, drawn in place) has no place. And what its instance held and its elements held once
// opened, for the copy's open state.

import { type IrBinding, type IrComponent, OPEN_PROP, placesOf } from '../ir.ts';
import { selectorsOf } from '../owners.ts';
import { alternatives } from '../selector.ts';
import { literal } from './at-rest.ts';
import { openMembers } from './names.ts';
import { PLACE_MARK, REFLECTED, SCOPE_MARK, VOID } from './original.ts';
import { MEASURED_NOTE } from './view.ts';

/** What the package drew of one example: its original's text, and what its instance held. */
export type Drawn = { html: string; values: Record<string, unknown> };

/** An example a copy is measured by: what it sets, and what the package drew of it. */
export type Measuring = { set: Record<string, unknown>; drawn: Drawn | undefined };

/** What one element holds beyond the compiler's drawing of it, by the place of its node. */
type Fact = { at: number; classes: string[]; attributes: Record<string, string> };

/** The facts of one component, each the same in every example. */
export type Measured = {
  /** A member's value at rest, the same in every example of the component. */
  members: Record<string, unknown>;
  /**
   * By the place of an IR node in the template's order (0 is the host): what its element holds
   * beyond the compiler's drawing.
   */
  nodes: Fact[];
  /**
   * By place, what its element holds in the open example beyond the compiler's drawing and beyond
   * `nodes`: what the package's code adds once it is open. Only when there is some.
   */
  opened?: Fact[];
};

/** An element of a markup: how deep it stands, its classes and its other attributes. */
type Part = { tag: string; depth: number; classes: string[]; attributes: Map<string, string> };

/** A comment, another `<!…>` part, a closing tag, or an opening tag with its attributes. */
const TOKEN =
  /<!--[\s\S]*?-->|<![^>]*>|<\/([A-Za-z][^\s/>]*)\s*>|<([A-Za-z][^\s/>]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>/g;
const ATTRIBUTE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
/** The entities a serialized markup writes. */
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  nbsp: String.fromCharCode(160),
};

const decoded = (text: string): string =>
  text.replace(/&(amp|lt|gt|quot|nbsp);/g, (_all, name: string) => ENTITIES[name] ?? '');

/** The elements of a serialized markup in its order; names are lower case. */
function elementsOf(html: string): Part[] {
  const elements: Part[] = [];
  const open: string[] = [];
  for (const [, closing, tag, text = ''] of html.matchAll(TOKEN)) {
    if (closing !== undefined) {
      const at = open.lastIndexOf(closing.toLowerCase());
      if (at >= 0) open.length = at;
    }
    if (tag === undefined) continue;
    const name = tag.toLowerCase();
    const attributes = new Map<string, string>();
    for (const [, key = '', double, single, bare] of text.matchAll(ATTRIBUTE))
      attributes.set(key.toLowerCase(), decoded(double ?? single ?? bare ?? ''));
    const classes = (attributes.get('class') ?? '').split(/\s+/).filter(Boolean);
    attributes.delete('class');
    elements.push({ tag: name, depth: open.length, classes, attributes });
    if (!VOID.has(name)) open.push(name);
  }
  return elements;
}

/**
 * The first element of `html` whose `mark` is `value`, then every element inside it, each as deep
 * as it stands below it; [] for none.
 */
function rootOf(html: string, mark: string, value: string): Part[] {
  const elements = elementsOf(html);
  const root = elements.findIndex((one) => one.attributes.get(mark) === value);
  const depth = elements[root]?.depth;
  if (depth === undefined) return [];
  const end = elements.findIndex((one, index) => index > root && one.depth <= depth);
  return elements
    .slice(root, end < 0 ? undefined : end)
    .map((one) => ({ ...one, depth: one.depth - depth }));
}

/** What both facts hold: the first one's classes in its order, and attributes of the same value. */
const common = (one: Fact, other: Fact): Fact => ({
  at: one.at,
  classes: one.classes.filter((name) => other.classes.includes(name)),
  attributes: Object.fromEntries(
    Object.entries(one.attributes).filter(([name, value]) => other.attributes[name] === value),
  ),
});

/**
 * By place, what the package's elements hold and the drawing's lack, the same on every element of
 * the place; undefined when the compiler could not draw it, or the two draw different elements.
 */
function factsOf(
  traced: string | null,
  html: string,
  counts: (attribute: string) => boolean,
): Map<number, Fact> | undefined {
  if (traced === null) return undefined;
  const drawing = rootOf(traced, PLACE_MARK, '0');
  const scope = drawing[0]?.attributes.get(SCOPE_MARK);
  if (scope === undefined) return undefined;
  const own = rootOf(html, SCOPE_MARK, scope);
  if (own.length !== drawing.length) return undefined;
  const facts = new Map<number, Fact>();
  for (const [index, one] of drawing.entries()) {
    const theirs = own[index];
    if (theirs === undefined || theirs.tag !== one.tag || theirs.depth !== one.depth) {
      return undefined;
    }
    const place = one.attributes.get(PLACE_MARK);
    if (place === undefined) continue;
    const fact: Fact = {
      at: Number(place),
      classes: theirs.classes.filter((name) => !one.classes.includes(name)),
      attributes: Object.fromEntries(
        [...theirs.attributes].filter(([name]) => counts(name) && !one.attributes.has(name)),
      ),
    };
    const before = facts.get(fact.at);
    facts.set(fact.at, before === undefined ? fact : common(before, fact));
  }
  return facts;
}

/** A fact of one example as every other holds it at its place; undefined where one has none. */
function inAll(fact: Fact, others: Map<number, Fact>[]): Fact | undefined {
  let kept = fact;
  for (const one of others) {
    const other = one.get(fact.at);
    if (other === undefined) return undefined;
    kept = common(kept, other);
  }
  return kept;
}

/** The facts of the examples' elements, each the same in all; [] when one has none. */
function nodesOf(each: (Map<number, Fact> | undefined)[]): Fact[] {
  const known = each.flatMap((one) => (one === undefined ? [] : [one]));
  const [facts, ...rest] = known;
  if (facts === undefined || known.length < each.length) return [];
  return [...facts.values()].flatMap((fact) => {
    const kept = inAll(fact, rest);
    if (kept === undefined) return [];
    return kept.classes.length > 0 || Object.keys(kept.attributes).length > 0 ? [kept] : [];
  });
}

/** Each fact of one example beyond what `known` gives at its place; [] for none. */
function beyond(facts: Map<number, Fact> | undefined, known: Fact[]): Fact[] {
  return [...(facts?.values() ?? [])].flatMap((fact) => {
    const given = known.find((one) => one.at === fact.at);
    const classes = fact.classes.filter((name) => !given?.classes.includes(name));
    const attributes = Object.fromEntries(
      Object.entries(fact.attributes).filter(([name]) => given?.attributes[name] === undefined),
    );
    return classes.length > 0 || Object.keys(attributes).length > 0
      ? [{ at: fact.at, classes, attributes }]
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

const same = (one: unknown, other: unknown): boolean =>
  JSON.stringify(sorted(one)) === JSON.stringify(sorted(other));

/** What every other example's instance held with the same data as the first's, in its order. */
function membersOf(
  first: Record<string, unknown>,
  others: Record<string, unknown>[],
): Record<string, unknown> {
  const held = (name: string, value: unknown): boolean =>
    others.every((one) => Object.hasOwn(one, name) && same(one[name], value));
  return Object.fromEntries(Object.entries(first).filter(([name, value]) => held(name, value)));
}

/** Whether a sheet of `css` names an attribute in a selector. */
export function namedIn(css: string): (attribute: string) => boolean {
  const selectors = selectorsOf(css).flatMap((rule) => alternatives(rule));
  const names = new Set(selectors.flatMap((one) => one.attributes));
  return (attribute) => names.has(attribute);
}

/**
 * The facts of one component from its examples: the compiler's drawing of each with its places
 * (`traced`, null when it could not draw it) beside the package's (`drawn`, undefined when the
 * package did not draw it). An attribute is a fact when `named` says a sheet the compiler read
 * names it, or it is `role` or `aria-*`; a mark of kitvas's own never is. A member, a class or an
 * attribute is a fact only when the package drew every example, and a class or an attribute only
 * when every example draws the same elements on both sides. One the example that sets the open
 * state (`open`) holds beyond those, at a place the compiler draws, is a fact of the open state
 * (`opened`): that needs only the open example drawn by the package. Undefined when there is no
 * fact.
 */
export function measuredOf(
  examples: { traced: string | null; drawn: Drawn | undefined; open?: boolean }[],
  named: (attribute: string) => boolean,
): Measured | undefined {
  const counts = (attribute: string): boolean =>
    !attribute.startsWith('data-kv-') &&
    (named(attribute) || attribute === 'role' || attribute.startsWith('aria-'));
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
  const nodes = nodesOf(whole.map(({ traced, drawn }) => factsOf(traced, drawn.html, counts)));
  const open = examples.find((one) => one.open === true);
  const opened = beyond(
    open?.drawn === undefined ? undefined : factsOf(open.traced, open.drawn.html, counts),
    nodes,
  );
  if (Object.keys(members).length === 0 && nodes.length === 0 && opened.length === 0) {
    return undefined;
  }
  return { members, nodes, ...(opened.length === 0 ? {} : { opened }) };
}

type Prop = IrComponent['props'][number];

/** A value a prop can start at in the copy: of its kind; any plain one for the kind `unknown`. */
const fits = (kind: Prop['kind'], value: unknown): boolean =>
  kind === 'unknown'
    ? value === null || ['string', 'number', 'boolean'].includes(typeof value)
    : typeof value === kind;

/**
 * `component` with the default the package's own render gave each prop, for its copy: when the
 * package drew every example, at least one leaves the prop (`set` holds what an example sets), and
 * each that leaves it held the same value, of the prop's kind. The default stands in the source's
 * text with a note before it. A value the source starts the prop at, and null where it starts none,
 * change nothing; the examples themselves stay as the source makes them.
 */
export function measuredProps(component: IrComponent, examples: Measuring[]): IrComponent {
  if (examples.some(({ drawn }) => drawn === undefined)) return component;
  const props = component.props.map((prop): Prop => {
    const held = examples.flatMap(({ set, drawn }) =>
      Object.hasOwn(set, prop.name) ? [] : [drawn?.values[prop.name]],
    );
    const [value] = held;
    const agreed = held.length > 0 && fits(prop.kind, value) && held.every((one) => one === value);
    if (!agreed || value === (literal(prop.initial) ?? null)) return prop;
    return { ...prop, initial: `${MEASURED_NOTE} ${JSON.stringify(value)}` };
  });
  return { ...component, props };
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

/**
 * The facts, of the open state too, without a class or an attribute the node at their place binds:
 * its binding decides it, and a fact of the member it reads belongs in the skeleton. Undefined when
 * none is left.
 */
export function unbound(facts: Measured | undefined, component: IrComponent): Measured | undefined {
  if (facts === undefined) return undefined;
  const bound = new Map<number, IrBinding[]>([[0, component.host.bound]]);
  for (const [node, at] of placesOf(component)) if ('bound' in node) bound.set(at, node.bound);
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
      return kept ? [{ at: fact.at, classes, attributes }] : [];
    });
  const nodes = free(facts.nodes);
  const opened = free(facts.opened ?? []);
  if (Object.keys(facts.members).length === 0 && nodes.length === 0 && opened.length === 0) {
    return undefined;
  }
  return { members: facts.members, nodes, ...(opened.length === 0 ? {} : { opened }) };
}
