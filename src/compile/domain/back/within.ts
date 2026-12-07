// What the package's code puts on the inner elements of a part where a parent draws it, the same
// in every example of the parent: found in the parent's drawing by what each element is (its tag
// and its own static classes), never by order, so what no template draws pairs with nothing. And
// what the part's instance held there, member by member, where that differs from what it held
// standing alone. The part's copy draws both only inside that parent, which names itself to it.

import type { IrComponent, IrNode } from '../ir.ts';
import { placesOf } from '../ir-walk.ts';
import { endOf, type Part, rootOf } from './markup.ts';
import {
  beyond,
  counting,
  type Drawn,
  type Fact,
  keyOf,
  type Measured,
  nodesOf,
  same,
  unbound,
} from './measured.ts';
import { type Catalog, inputKey } from './names.ts';
import { SCOPE_MARK } from './original.ts';
import { heldInside } from './reads.ts';

/**
 * What a parent's every example holds on the inner elements of a part it draws, and what the part's
 * instance held there by member (`withinOf`).
 */
export type Within = {
  parent: string;
  part: string;
  facts: Fact[];
  members: Record<string, unknown>;
};

type PartNode = Extract<IrNode, { kind: 'component' }>;

/** The static classes of an element or a component node: its `class` attribute's. */
const classesOf = (attributes: Record<string, string>): string[] =>
  (attributes.class ?? '').split(/\s+/).filter(Boolean);

/** Whether a package's element is of `tag` and holds every one of `classes`. */
const holds = (one: Part, tag: string, classes: string[]): boolean =>
  one.tag === tag && classes.every((name) => one.classes.includes(name));

/**
 * By place in `part`'s template, what the package's elements inside the one element of `node` in
 * a parent's drawing (`elements`) hold beyond their node's static classes and attributes. The
 * part's element is the one of the node's tag holding its static classes and the host's; an inner
 * one, the one in it holding the tag and static classes of an element node that no other element
 * node of the template has and no binding sets the whole class of. Undefined when the drawing has
 * no such element of the part, or several.
 */
function innerFacts(
  elements: Part[],
  node: PartNode,
  part: IrComponent,
  counts: (attribute: string) => boolean,
): Map<string, Fact> | undefined {
  const hosts = elements.flatMap((one, index) =>
    holds(one, node.tag, [...classesOf(node.attributes), ...part.host.classes]) ? [index] : [],
  );
  const [host] = hosts;
  if (host === undefined || hosts.length > 1) return undefined;
  const inside = elements.slice(host + 1, endOf(elements, host));
  const nodes = [...placesOf(part)].flatMap(([one, at]) => {
    if (one.kind !== 'element') return [];
    const classes = classesOf(one.attributes);
    return [{ one, at, classes, kind: `${one.tag}.${[...classes].sort().join('.')}` }];
  });
  const facts = new Map<string, Fact>();
  for (const { one, at, classes, kind } of nodes) {
    const alike = nodes.filter((other) => other.kind === kind).length;
    const whole = one.bound.some((binding) => binding.target === 'class' && binding.name === '');
    const found = inside.filter((theirs) => holds(theirs, one.tag, classes));
    const [theirs] = found;
    if (classes.length === 0 || alike > 1 || whole || theirs === undefined || found.length > 1)
      continue;
    const fact: Fact = {
      at,
      classes: theirs.classes.filter((name) => !classes.includes(name)),
      attributes: Object.fromEntries(
        [...theirs.attributes].filter(
          ([name]) => counts(name) && !Object.hasOwn(one.attributes, name),
        ),
      ),
    };
    facts.set(keyOf(fact), fact);
  }
  return facts;
}

/**
 * What `parent`'s every example (`drawn`, by index) holds on the inner elements of each part it
 * draws (`innerFacts`), an attribute as `counting` counts it by `named`, beyond what each one's
 * node binds (`unbound`) and the part's own facts (`measured`). A part several nodes draw holds
 * what it holds under every one. And each member the part's copy can answer there (`heldInside`)
 * that its instance held alike in every example of the parent (`nestedReads`, in its `measured`),
 * where that differs from what it held alike standing alone, or it held nothing alike there.
 */
export function withinOf(
  parent: IrComponent,
  drawn: (Drawn | undefined)[],
  catalog: Catalog,
  named: (attribute: string) => boolean,
  measured: ReadonlyMap<string, Measured>,
): Within[] {
  const counts = counting(named);
  const drawings = drawn.map((one) => one && rootOf(one.html, SCOPE_MARK, parent.name));
  const drawers = new Map<string, PartNode[]>();
  for (const node of placesOf(parent).keys()) {
    if (node.kind !== 'component') continue;
    drawers.set(node.name, [...(drawers.get(node.name) ?? []), node]);
  }
  return [...drawers].flatMap(([name, list]): Within[] => {
    const part = catalog.component(name);
    if (part === undefined) return [];
    const each = list.flatMap((node) =>
      drawings.map((elements) => elements && innerFacts(elements, node, part, counts)),
    );
    const found = unbound({ members: {}, nodes: nodesOf(each) }, part)?.nodes ?? [];
    const own = measured.get(name)?.nodes ?? [];
    const facts = beyond(new Map(found.map((fact) => [keyOf(fact), fact])), own);
    const held = measured.get(parent.name)?.members ?? {};
    const alone = measured.get(name)?.members ?? {};
    const members = Object.fromEntries(
      [...heldInside(part).keys()].flatMap((member): [string, unknown][] => {
        const key = inputKey(name, member);
        if (!Object.hasOwn(held, key)) return [];
        const kept = Object.hasOwn(alone, member) && same(alone[member], held[key]);
        return kept ? [] : [[member, held[key]]];
      }),
    );
    if (facts.length === 0 && Object.keys(members).length === 0) return [];
    return [{ parent: parent.name, part: name, facts, members }];
  });
}

/**
 * The boolean props `parent`'s view tests before it draws the component `part`: on the first path
 * to it whose every block is the first branch of a test of one such prop alone. Empty when it draws
 * the part with no test, or not at all.
 */
export function shownBy(parent: IrComponent, part: string): string[] {
  const props = new Set(
    parent.props.filter((one) => one.kind === 'boolean').map((one) => one.name),
  );
  const path = (nodes: IrNode[]): string[] | null => {
    for (const node of nodes) {
      if (node.kind === 'component' && node.name === part) return [];
      let found: string[] | null = null;
      if (node.kind === 'element' || node.kind === 'component') found = path(node.children);
      else if (node.kind === 'if') {
        const [first] = node.branches;
        const test = first?.test;
        const tested = test?.kind === 'read' && test.from === 'prop' && props.has(test.name);
        const inner = tested && first !== undefined ? path(first.children) : null;
        found = inner === null || !tested ? null : [test.name, ...inner];
      }
      if (found !== null) return found;
    }
    return null;
  };
  return path(parent.template) ?? [];
}
