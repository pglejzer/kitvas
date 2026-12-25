// What a component hands to who uses it: the data of the slots it draws and the values of the events
// it sends, as types, read off the calls that hand them over.

import { RESERVED } from '../react/hook-lines.ts';
import { isMember, nameOf, runOf, shapeAt } from './given.ts';
import { keyText, type Node } from './sfc.ts';
import {
  type Call,
  emptyShape,
  join,
  memberIn,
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

/**
 * The names a slot may have by the code `node`: of a choice those of both sides, and a part that is
 * worked out as `*` (`cell-*`; `*` alone may be any).
 */
function namesOf(node: Node): string[] {
  const joined = (starts: string[], ends: string[]): string[] =>
    starts.flatMap((start) => ends.map((end) => `${start}${end}`.replace(/\*+/g, () => '*')));
  switch (node.type) {
    case 'StringLiteral':
      return [node.value];
    case 'ConditionalExpression':
      return [...namesOf(node.consequent), ...namesOf(node.alternate)];
    case 'LogicalExpression':
      return [...namesOf(node.left), ...namesOf(node.right)];
    case 'BinaryExpression':
      return node.operator === '+' ? joined(namesOf(node.left), namesOf(node.right)) : ['*'];
    case 'TemplateLiteral':
      return node.quasis.reduce(
        (names, { value }, at) => {
          const part = node.expressions[at];
          const begun = joined(names, [value.cooked ?? '*']);
          return part === undefined ? begun : joined(begun, namesOf(part));
        },
        [''],
      );
  }
  return ['*'];
}

/** Notes on `slots`, by its name, a slot that is drawn by the name `node` with `data`. */
export function drawSlot(slots: Shape, node: Node, data: Node | undefined, scope: Scope): void {
  // Who takes a slot that is handed on says what it is.
  if (shapeAt(node, scope)?.nameOf === slots) return;
  for (const name of new Set(namesOf(node))) {
    if (name === '*') slots.isAny = true;
    else drawWith(memberIn(slots, name), data, scope);
  }
}

/** Notes on `slot` the data it is given in one place. */
export function drawWith(slot: Shape, data: Node | undefined, scope: Scope): void {
  // Data that is spread is not known.
  const given =
    data?.type === 'ObjectExpression'
      ? handedAt(data, scope)
      : { ...emptyShape(), isWrittenOut: true };
  // Vue's own, which tells the items of a list and the branches of a test apart.
  given.members.delete('key');
  slot.draws = [...(slot.draws ?? []), given];
}

/** The names of `slots`, a part that is worked out as `*`, and `*` where others may be drawn too. */
export const slotNames = ({ members, isAny }: Shape): string[] => [
  ...members.keys(),
  ...(isAny ? ['*'] : []),
];

/** The type of the names of the form `form`, in which `*` stands for any text. */
export const formText = (form: string): string => `\`${form.replaceAll('*', () => '${string}')}\``;

/** The type of the slots that are drawn with data; none when no slot is. */
export function slotsType(slots: Shape): string | undefined {
  const members = Array.from(slots.members).flatMap(([name, { draws = [] }]) => {
    const type = typeOf(combined(draws));
    if (type === undefined) return [];
    return name.includes('*')
      ? [`[name: ${formText(name)}]: (scope: ${type}) => unknown`]
      : [`${keyText(name)}(scope: ${type}): unknown`];
  });
  if (members.length === 0) return undefined;
  // A slot nothing names may be the default, which a type that names slots must then say.
  if (slots.isAny && !members.some((one) => one.startsWith('default('))) {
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
