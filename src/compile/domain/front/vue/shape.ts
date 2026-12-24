// What the code of a project reads off one value, by all its reads together, and the type that says so.

import { keyText, type Node } from './sfc.ts';

/** A function as it is written. */
export type Run = Extract<Node, { params: unknown[]; body: unknown }>;
/** A piece of code with the names in its reach. */
export type Written<Kind extends Node = Node> = { node: Kind; scope: Scope };

export type Shape = {
  members: Map<string, Shape>;
  /** What it holds as a list, or as a record that is looped over. */
  item: Shape | undefined;
  /** Its items are gone over: a string has a first letter too, and is no list for it. */
  isLooped: boolean;
  isNumber: boolean;
  /** A date is made of it. */
  isDate: boolean;
  isCalled: boolean;
  /** As a member it may be missing. */
  isOptional: boolean;
  /** Of a function the component hands to a slot: who draws the slot calls it. */
  isHanded?: boolean;
  /** Of a ref: what its `value` holds. */
  ref?: () => Shape | undefined;
  /** Of a component as its template and `this` see it: a member that is a ref is what it holds. */
  isUnwrapped?: boolean;
  /** Of a function or an object written out: its code, found when it is asked for. */
  code?: () => Written | undefined;
  /** Of the function that draws a slot: each place it is drawn in, with the data it is given there. */
  draws?: Draw[];
};
/** `name`: none for one that is worked out. `data`: nothing for data that is spread. */
export type Draw = { name: string | undefined; data: Map<string, Shape> };

/** What the names in reach stand for; one that hides another and says nothing of a value has none. */
export type Scope = Map<string, Shape | undefined>;

export const emptyShape = (): Shape => ({
  members: new Map(),
  item: undefined,
  isLooped: false,
  isNumber: false,
  isDate: false,
  isCalled: false,
  isOptional: false,
});

export const codeShape = (code: () => Written | undefined): Shape => ({ ...emptyShape(), code });

export function memberIn(whole: Shape, name: string): Shape {
  const member = whole.members.get(name) ?? emptyShape();
  whole.members.set(name, member);
  return (whole.isUnwrapped ? member.ref?.() : undefined) ?? member;
}

export function itemIn(list: Shape | undefined): Shape | undefined {
  if (list !== undefined) list.item ??= emptyShape();
  return list?.item;
}

/** The item of what is gone over. */
export function loopedIn(list: Shape | undefined): Shape | undefined {
  if (list !== undefined) list.isLooped = true;
  return itemIn(list);
}

/** Adds to `shape` all that is read off `other`. */
export function join(shape: Shape, other: Shape): void {
  shape.isLooped ||= other.isLooped;
  shape.isNumber ||= other.isNumber;
  shape.isDate ||= other.isDate;
  shape.isCalled ||= other.isCalled;
  shape.isOptional ||= other.isOptional;
  shape.isHanded ||= other.isHanded === true;
  for (const [name, member] of other.members) join(memberIn(shape, name), member);
  if (other.item !== undefined) {
    shape.item ??= emptyShape();
    join(shape.item, other.item);
  }
}

const CALLED = '(...args: never[]) => unknown';
const DATE = 'string | number | Date';

/** The type of what is read; none when nothing is, or when the reads contradict each other. */
function typeOf({ members, item, ...shape }: Shape): string | undefined {
  const types: string[] = [];
  if (members.size > 0) {
    const fields = Array.from(members, ([name, member]) => {
      const mark = member.isOptional ? '?' : '';
      return `${keyText(name)}${mark}: ${typeOf(member) ?? 'unknown'}`;
    });
    types.push(`{ ${fields.join('; ')} }`);
  }
  const held = item && typeOf(item);
  if (shape.isLooped || held !== undefined) {
    types.push(held === CALLED || held === DATE ? `(${held})[]` : `${held ?? 'unknown'}[]`);
  }
  // A date is made of a number too.
  if (shape.isNumber) types.push('number');
  else if (shape.isDate) types.push(DATE);
  if (shape.isCalled) types.push(CALLED);
  if (shape.isHanded) types.push('(...args: unknown[]) => unknown');
  return types.length === 1 ? types[0] : undefined;
}

/** The type of the slots that are drawn with data; none when no slot is. */
export function slotsType(draws: Draw[]): string | undefined {
  const members = [...new Set(draws.map(({ name }) => name))].flatMap((name) => {
    if (name === undefined) return [];
    const places = draws.filter((one) => one.name === name);
    const scope = emptyShape();
    for (const { data } of places) join(scope, { ...emptyShape(), members: data });
    for (const [key, shape] of scope.members) {
      shape.isOptional = places.some(({ data }) => !data.has(key));
    }
    const type = typeOf(scope);
    return type === undefined ? [] : [`${keyText(name)}(scope: ${type}): unknown`];
  });
  if (members.length === 0) return undefined;
  // A name that is worked out may be the default's, which a type that names slots must then say.
  const isAny = draws.some(({ name }) => name === undefined);
  if (isAny && !members.some((one) => one.startsWith('default('))) {
    members.push('default(): unknown');
  }
  return `{ ${members.join('; ')} }`;
}

/** The type of a prop declared as `kind`; none when its reads say no more than that, or another. */
export function propType(kind: string, shape: Shape): string | undefined {
  const type = typeOf(shape);
  const item = shape.item && typeOf(shape.item);
  if (type === undefined) return undefined;
  if (kind === 'Array') return item === undefined ? undefined : type;
  if (shape.members.size > 0) return type;
  return item === undefined ? undefined : `Record<string, ${item}>`;
}
