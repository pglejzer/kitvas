// What a component hands to who uses it: the data of the slots it draws and the values of the events
// it sends, as types, read off the calls that hand them over.

import { RESERVED } from '../react/hook-lines.ts';
import { isMember, nameOf, runOf, shapeAt } from './given.ts';
import { keyText, type Node } from './sfc.ts';
import {
  type Call,
  emptyShape,
  join,
  type Scope,
  type Shape,
  typeOf,
  type Written,
} from './shape.ts';

/** The argument of a call that stands `at` a place, when it is a string written out. */
function wordAt({ node }: Written<Call>, at: number): string | undefined {
  const word = node.arguments[at];
  return word?.type === 'StringLiteral' ? word.value : undefined;
}

/** What `node` hands over: a function, by itself or in an object written out, is one to call. */
function handedAt(node: Node, scope: Scope): Shape {
  const shape = shapeAt(node, scope) ?? emptyShape();
  for (const one of shape.isWrittenOut ? shape.members.values() : [shape]) {
    if (runOf(one) !== undefined) one.isHanded = true;
  }
  return shape;
}

/** What several places hand over as one value: what an object written out lacks is optional. */
function combined(shapes: Shape[]): Shape {
  const all = emptyShape();
  for (const shape of shapes) join(all, shape);
  for (const name of all.members.keys()) {
    const isOptional = shapes.some(({ isWrittenOut, members }) =>
      isWrittenOut ? !members.has(name) : members.get(name)?.isOptional,
    );
    const held = shapes.flatMap(({ members }) => members.get(name) ?? []);
    all.members.set(name, { ...combined(held), isOptional });
  }
  return all;
}

/** The data a slot is given in one place. */
function dataOf({ node, scope }: Written<Call>): Shape {
  const data = node.arguments[2];
  // Data that is spread is not known.
  if (data?.type !== 'ObjectExpression') return { ...emptyShape(), isWrittenOut: true };
  const shape = handedAt(data, scope);
  // Vue's own, which tells the items of a list and the branches of a test apart.
  shape.members.delete('key');
  return shape;
}

/** The type of the slots that `draws` draw with data; none when no slot is. */
export function slotsType(draws: Written<Call>[]): string | undefined {
  const names = new Set(draws.map((draw) => wordAt(draw, 1)));
  const members = [...names].flatMap((name) => {
    if (name === undefined) return [];
    const places = draws.filter((draw) => wordAt(draw, 1) === name);
    const type = typeOf(combined(places.map(dataOf)));
    return type === undefined ? [] : [`${keyText(name)}(scope: ${type}): unknown`];
  });
  if (members.length === 0) return undefined;
  // A name that is worked out may be the default's, which a type that names slots must then say.
  if (names.has(undefined) && !members.some((one) => one.startsWith('default('))) {
    members.push('default(): unknown');
  }
  return `{ ${members.join('; ')} }`;
}

/** The name the code gives the value of `node`, where a parameter may have it. */
function valueName(node: Node, scope: Scope): string | undefined {
  if (
    node.type === 'TSAsExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSSatisfiesExpression'
  ) {
    return valueName(node.expression, scope);
  }
  if (isMember(node) && nameOf(node) === 'value' && node.object.type === 'Identifier') {
    const held = scope.get(node.object.name);
    // A ref is named for what it holds.
    if (held === undefined || held.ref !== undefined) return valueName(node.object, scope);
  }
  const said = node.type === 'Identifier' ? node.name : isMember(node) ? nameOf(node) : undefined;
  const name = said?.replace(/^[$_]+/, () => '') ?? '';
  return keyText(name) === name && !RESERVED.includes(name) ? name : undefined;
}

/** The listener of an event that `places` send; none when one of them spreads what it hands over. */
function listenerType(places: Written<Call>[]): string | undefined {
  const sent = places.map(({ node, scope }) => ({ values: node.arguments.slice(1), scope }));
  if (sent.some(({ values }) => values.some(({ type }) => type === 'SpreadElement'))) {
    return undefined;
  }
  const taken = new Set<string>();
  const parameters: string[] = [];
  for (let at = 0; ; at++) {
    const held = sent.flatMap(({ values, scope }) => {
      const value = values[at];
      return value === undefined ? [] : [{ value, scope }];
    });
    if (held.length === 0) return `(${parameters.join(', ')}) => void`;
    const base =
      held.map(({ value, scope }) => valueName(value, scope)).find((one) => one !== undefined) ??
      'value';
    let name = base;
    for (let count = 2; taken.has(name); count++) name = `${base}${count}`;
    taken.add(name);
    const type = typeOf(combined(held.map(({ value, scope }) => handedAt(value, scope))));
    parameters.push(`${name}${held.length < sent.length ? '?' : ''}: ${type ?? 'unknown'}`);
  }
}

/**
 * The option `emits` for the events `names`, declared by their names alone and sent by `calls`; none
 * when that says no more. The event of a model is left out: its prop has the type of its value.
 */
export function emitsOption(names: string[], calls: Written<Call>[]): string | undefined {
  const events = names.filter((name) => !name.startsWith('update:'));
  const listeners = events.map((name) => {
    const places = calls.filter((call) => wordAt(call, 0) === name);
    return places.length === 0 ? undefined : listenerType(places);
  });
  if (events.length === names.length && listeners.every((one) => one === undefined)) {
    return undefined;
  }
  if (events.length === 0) return '{}';
  const members = events.map((name, at) => `${keyText(name)}: ${listeners[at] ?? 'null'}`);
  return `{} as { ${members.join('; ')} }`;
}
