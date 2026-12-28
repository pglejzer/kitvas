// A piece of a `.vue` file's script as a types file takes it: its text without the code that runs,
// and the names it uses.

import { isRecord } from '../angular/literal.ts';
import { keyOf, memberOf, type Node, type ObjectNode } from './sfc.ts';

/** `names`: every name the piece uses; `values`: those of them it uses as a value. */
export type Copied = { text: string; names: Set<string>; values: Set<string> };
type Edit = { start: number; end: number; text: string };

const startOf = (node: Node): number => node.leadingComments?.[0]?.start ?? node.start ?? 0;
const endOf = (node: Node): number => node.end ?? 0;

/** The nodes of TypeScript that hold code: under any other one stands a type. */
const HOLDS_CODE =
  /^TS(?:As|Satisfies|NonNull|Instantiation)Expression$|^TS(?:TypeAssertion$|ParameterProperty$|DeclareFunction$|Enum|Module)/;

const isNode = (value: unknown): value is Node => isRecord(value) && typeof value.type === 'string';

/** Whether a child of `node` only names a part of something: `size` in `box.size` and `{ size: 1 }`. */
function isLabel(node: Node, key: string): boolean {
  if (key === 'key' || key === 'property') return !('computed' in node && node.computed === true);
  if (key === 'right') return node.type === 'TSQualifiedName';
  if (key === 'id') return node.type === 'TSEnumMember';
  return key === 'label' || key === 'exported' || key.endsWith('Comments');
}

/** The parts of `node` that are more than a name of something. */
export function childrenOf(node: Node): Node[] {
  const entries: [string, unknown][] = Object.entries(node);
  return entries.flatMap(([key, value]) => {
    if (isLabel(node, key)) return [];
    const children = [value].flat().filter(isNode);
    if (key !== 'params' && key !== 'parameters') return children;
    // The name of a parameter is the function's own.
    return children.flatMap((child) =>
      child.type === 'Identifier' ? (child.typeAnnotation ?? []) : child,
    );
  });
}

/** `validator` and a `default` a function makes: code of the component that says nothing of a type. */
function runs(member: Node): boolean {
  const name = keyOf(member);
  if (name !== 'validator' && name !== 'default') return false;
  return (
    member.type === 'ObjectMethod' ||
    (member.type === 'ObjectProperty' && /Function/.test(member.value.type))
  );
}

/** What takes the members that run out of an object, with their commas and comments. */
function cutsOf(object: ObjectNode): Edit[] {
  const { properties } = object;
  const last = properties.findLast((member) => !runs(member));
  const tail = last === undefined ? 0 : properties.indexOf(last) + 1;
  const cuts = properties.slice(0, tail).flatMap((member, at) => {
    const next = properties[at + 1];
    return next !== undefined && runs(member)
      ? [{ start: startOf(member), end: startOf(next), text: '' }]
      : [];
  });
  const end = properties.at(-1);
  if (tail === properties.length || end === undefined) return cuts;
  return last === undefined
    ? [{ start: (object.start ?? 0) + 1, end: endOf(object) - 1, text: '' }]
    : [...cuts, { start: endOf(last), end: endOf(end), text: '' }];
}

/** What a constant a validator may name is given, by its name in the file. */
export type Constants = { get: (name: string) => Node | undefined };

/** `as const` and `satisfies` say nothing of the value they follow. */
const bare = (node: Node | undefined): Node | undefined =>
  node?.type === 'TSAsExpression' || node?.type === 'TSSatisfiesExpression'
    ? bare(node.expression)
    : node;

export const isName = (node: Node, name: string): boolean =>
  node.type === 'Identifier' && node.name === name;

/** A string or a number written out, `-1` too. */
export function literalOf(node: Node | null | undefined): string | number | undefined {
  if (node?.type === 'StringLiteral' || node?.type === 'NumericLiteral') return node.value;
  if (node?.type !== 'UnaryExpression' || node.operator !== '-') return undefined;
  return node.argument.type === 'NumericLiteral' ? -node.argument.value : undefined;
}

/** The two sides of `<object>.<method>(<argument>)`. */
export function calledOn(node: Node, method: string): { object: Node; argument: Node } | undefined {
  if (node.type !== 'CallExpression' || node.arguments.length !== 1) return undefined;
  const { callee } = node;
  const [argument] = node.arguments;
  if (callee.type !== 'MemberExpression' || callee.computed) return undefined;
  if (!isName(callee.property, method) || argument === undefined) return undefined;
  return { object: callee.object, argument };
}

/** The keys of a constant object; one that is not written out has no name. */
function keysOf(name: Node, constants: Constants): (string | undefined)[] | undefined {
  const object = name.type === 'Identifier' ? bare(constants.get(name.name)) : undefined;
  return object?.type === 'ObjectExpression' ? object.properties.map(keyOf) : undefined;
}

/** What a list holds: an array written out or a constant of one, or `Object.keys(…)`. */
function heldBy(list: Node, constants: Constants): (string | number | undefined)[] | undefined {
  const keys = calledOn(list, 'keys');
  if (keys !== undefined && isName(keys.object, 'Object')) return keysOf(keys.argument, constants);
  const array = bare(list.type === 'Identifier' ? constants.get(list.name) : list);
  return array?.type === 'ArrayExpression' ? array.elements.map(literalOf) : undefined;
}

/** What the list holds that `test` looks `value` up in. */
function lookedUp(test: Node, value: string, constants: Constants) {
  if (test.type !== 'BinaryExpression') {
    const call = calledOn(test, 'includes');
    return call && isName(call.argument, value) ? heldBy(call.object, constants) : undefined;
  }
  const { left, operator, right } = test;
  if (operator === 'in') return isName(left, value) ? keysOf(right, constants) : undefined;
  const than = literalOf(right);
  const isFound =
    (than === -1 && (operator === '!==' || operator === '>')) || (than === 0 && operator === '>=');
  const call = isFound ? calledOn(left, 'indexOf') : undefined;
  return call && isName(call.argument, value) ? heldBy(call.object, constants) : undefined;
}

/** The values a validator accepts, when all it does is look its value up in a constant list. */
function acceptedBy(member: Node, constants: Constants): (string | number)[] | undefined {
  const made = member.type === 'ObjectProperty' ? member.value : member;
  if (
    made.type !== 'ArrowFunctionExpression' &&
    made.type !== 'FunctionExpression' &&
    made.type !== 'ObjectMethod'
  ) {
    return undefined;
  }
  const [value] = made.params;
  if (made.params.length !== 1 || value?.type !== 'Identifier') return undefined;
  let test: Node | null | undefined = made.body;
  if (made.body.type === 'BlockStatement') {
    const [only, more] = made.body.body;
    test = only?.type === 'ReturnStatement' && more === undefined ? only.argument : undefined;
  }
  const values = test ? lookedUp(test, value.name, constants) : undefined;
  return values?.length && values.every((one) => one !== undefined) ? values : undefined;
}

const literalType = (value: string | number): string =>
  typeof value === 'number'
    ? String(value)
    : `'${JSON.stringify(value)
        .slice(1, -1)
        .replaceAll("'", () => "\\'")}'`;

/** `as PropType<…>` after the runtime `type` of a prop. */
const typedAs = (type: Node, text: string): Edit => ({
  start: endOf(type),
  end: endOf(type),
  text: ` as PropType<${text}>`,
});

/**
 * The type of a prop whose validator names the strings or numbers it takes: the validator itself is
 * cut, and TypeScript reads the values from the type.
 */
function valuesType(object: ObjectNode, constants: Constants): Edit[] {
  const type = memberOf(object, 'type');
  const validator = object.properties.find((member) => keyOf(member) === 'validator');
  if (type === undefined || validator === undefined) return [];
  const kinds = type.type === 'ArrayExpression' ? type.elements : [type];
  const isPlain = kinds.every(
    (kind) => kind?.type === 'Identifier' && /^(?:String|Number)$/.test(kind.name),
  );
  const values = isPlain ? acceptedBy(validator, constants) : undefined;
  return values === undefined ? [] : [typedAs(type, values.map(literalType).join(' | '))];
}

/**
 * The text of `root`, a node of `text`; `rebased` gives a module's name as the new file writes it,
 * `constants` what a validator's list may be named by, and `shapes` the type of what a prop holds,
 * by the node of its runtime `type`.
 */
export function copied(
  root: Node,
  text: string,
  rebased: (specifier: string) => string,
  constants: Constants = new Map(),
  shapes: Map<Node, string> = new Map(),
): Copied {
  const names = new Set<string>();
  const values = new Set<string>();
  const edits: Edit[] = [];
  const visit = (node: Node, inType: boolean): void => {
    const isType = inType || (node.type.startsWith('TS') && !HOLDS_CODE.test(node.type));
    if (node.type === 'Identifier') {
      names.add(node.name);
      if (!isType) values.add(node.name);
    }
    const shape = shapes.get(node);
    if (shape !== undefined) {
      names.add('PropType');
      edits.push(typedAs(node, shape));
    }
    const module =
      node.type === 'TSImportType'
        ? node.argument
        : node.type === 'ExportNamedDeclaration'
          ? node.source
          : undefined;
    if (module) {
      const specifier = `'${rebased(module.value)}'`;
      edits.push({ start: module.start ?? 0, end: endOf(module), text: specifier });
    }
    if (node.type === 'ObjectExpression') {
      const typed = valuesType(node, constants);
      if (typed.length > 0) names.add('PropType');
      for (const member of node.properties) if (!runs(member)) visit(member, isType);
      // The cuts last: one that takes out what follows the type starts where the type ends.
      edits.push(...typed, ...cutsOf(node));
      return;
    }
    for (const child of childrenOf(node)) visit(child, isType);
  };
  visit(root, false);

  let out = '';
  let at = root.start ?? 0;
  for (const edit of edits.sort((a, b) => a.start - b.start)) {
    out += text.slice(at, edit.start) + edit.text;
    at = edit.end;
  }
  return { text: out + text.slice(at, endOf(root)), names, values };
}
