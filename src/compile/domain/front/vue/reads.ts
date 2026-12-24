// What a `.vue` file reads off its own props. A runtime `Object` or `Array` says nothing of what it
// holds; the template and the scripts do, by the members, items and numbers they take from it.

import { childrenOf, literalOf } from './copied.ts';
import {
  defaultExport,
  keyOf,
  keyText,
  macrosOf,
  memberOf,
  type Node,
  objectOf,
  type Sfc,
  type Statement,
} from './sfc.ts';
import { camel } from './words.ts';

/** What is read off one value, by all its reads together. */
type Shape = {
  members: Map<string, Shape>;
  /** What it holds as a list, or as a record that is looped over. */
  item: Shape | undefined;
  isNumber: boolean;
  isCalled: boolean;
  /** As a member it may be missing. */
  isOptional: boolean;
};

/** The names in reach that stand for a value of a prop; one that hides such a name has none. */
type Scope = Map<string, Shape | undefined>;

type Of<Type extends Node['type']> = Extract<Node, { type: Type }>;
type Member = Of<'MemberExpression' | 'OptionalMemberExpression'>;
type Call = Of<'CallExpression' | 'OptionalCallExpression'>;
type Run = Extract<Node, { params: unknown[]; body: unknown }>;

/** The methods of an array that hand its items to a function. */
const HANDS_ITEMS = /^(?:map|forEach|filter|some|every|find|findIndex|flatMap|sort)$/;

const emptyShape = (): Shape => ({
  members: new Map(),
  item: undefined,
  isNumber: false,
  isCalled: false,
  isOptional: false,
});

function memberIn(whole: Shape, name: string): Shape {
  const member = whole.members.get(name) ?? emptyShape();
  whole.members.set(name, member);
  return member;
}

function itemIn(list: Shape | undefined): Shape | undefined {
  if (list !== undefined) list.item ??= emptyShape();
  return list?.item;
}

const isMember = (node: Node | undefined): node is Member =>
  node?.type === 'MemberExpression' || node?.type === 'OptionalMemberExpression';
const isRun = (node: Node): node is Run => 'params' in node && 'body' in node;

/** The name a member is read by, when it is written out. */
function nameOf({ computed, property }: Member): string | undefined {
  if (computed) return property.type === 'StringLiteral' ? property.value : undefined;
  return property.type === 'Identifier' ? property.name : undefined;
}

/** What `node` reads, with each member on the way to it. */
function shapeAt(node: Node, scope: Scope): Shape | undefined {
  if (node.type === 'Identifier') return scope.get(node.name);
  if (node.type === 'ThisExpression') return scope.get('this');
  if (
    node.type === 'TSAsExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSSatisfiesExpression'
  ) {
    return shapeAt(node.expression, scope);
  }
  if (node.type === 'CallExpression' && node.callee.type === 'Identifier') {
    const { name } = node.callee;
    return name === 'defineProps' || name === 'withDefaults' ? scope.get('$props') : undefined;
  }
  if (!isMember(node)) return undefined;
  const whole = shapeAt(node.object, scope);
  const name = nameOf(node);
  // Every string and every list has a length.
  if (whole === undefined || name === undefined || name === 'length') return undefined;
  if (node.optional) whole.isOptional = true;
  return memberIn(whole, name);
}

/** Gives each name `target` declares what it stands for in a value of `shape`. */
function bind(target: Node, shape: Shape | undefined, scope: Scope): void {
  if (target.type === 'Identifier') scope.set(target.name, shape);
  if (target.type === 'AssignmentPattern') bind(target.left, shape, scope);
  if (target.type === 'RestElement') bind(target.argument, undefined, scope);
  if (target.type === 'ArrayPattern') {
    for (const element of target.elements) if (element) bind(element, undefined, scope);
  }
  if (target.type === 'ObjectPattern') {
    for (const property of target.properties) {
      const name = keyOf(property);
      const member = shape && name !== undefined ? memberIn(shape, name) : undefined;
      bind(property.type === 'ObjectProperty' ? property.value : property, member, scope);
    }
  }
}

/** The names a block declares, known in all of it before its code is read. */
function declare(body: Statement[], scope: Scope): void {
  for (const statement of body) {
    if (statement.type === 'FunctionDeclaration' && statement.id) {
      bind(statement.id, undefined, scope);
    }
    if (statement.type !== 'VariableDeclaration') continue;
    for (const { id, init } of statement.declarations) {
      bind(id, statement.kind === 'const' && init ? shapeAt(init, scope) : undefined, scope);
    }
  }
}

/** Reads a function whose first parameters are given `shapes`. */
function enter(run: Run, scope: Scope, shapes: (Shape | undefined)[] = []): void {
  const inner = new Map(scope);
  run.params.forEach((param, at) => {
    bind(param, shapes[at], inner);
  });
  for (const child of childrenOf(run)) read(child, inner);
}

/** The list a call goes over and what it runs on its items: Vue's own `v-for`, or a method. */
function loopOf({ callee, arguments: args }: Call): [Node, Node | undefined] | undefined {
  const [first, second] = args;
  if (callee.type === 'Identifier' && callee.name === '_renderList' && first !== undefined) {
    return [first, second];
  }
  return isMember(callee) && HANDS_ITEMS.test(nameOf(callee) ?? '')
    ? [callee.object, first]
    : undefined;
}

function readCall(node: Call, scope: Scope): void {
  const { callee } = node;
  const name = isMember(callee) ? nameOf(callee) : undefined;
  const loop = loopOf(node);
  if (loop !== undefined) {
    const [list, run] = loop;
    read(list, scope);
    const item = itemIn(shapeAt(list, scope));
    if (run === undefined) return;
    // Only a sort hands over two items at once: a second parameter is else the index.
    if (isRun(run)) enter(run, scope, name === 'sort' ? [item, item] : [item]);
    else read(run, scope);
    return;
  }
  // A method every string or list has is no member of the value's own.
  const isBuiltIn = name !== undefined && (name in String.prototype || name in Array.prototype);
  if (isMember(callee) && (isBuiltIn || name === 'toFixed')) {
    read(callee.object, scope);
    if (name === 'toFixed') countIn(callee.object, scope);
  } else {
    const called = shapeAt(callee, scope);
    if (called !== undefined) called.isCalled = true;
    read(callee, scope);
  }
  for (const argument of node.arguments) read(argument, scope);
}

function countIn(node: Node, scope: Scope): void {
  const shape = shapeAt(node, scope);
  if (shape !== undefined) shape.isNumber = true;
}

/** Notes what `node` and all in it read; `isTested` when only whether it is there matters. */
function read(node: Node, scope: Scope, isTested = false): void {
  const shape = shapeAt(node, scope);
  if (shape !== undefined && isTested) shape.isOptional = true;
  if (isRun(node)) {
    enter(node, scope);
    return;
  }
  switch (node.type) {
    case 'ConditionalExpression':
    case 'IfStatement':
      read(node.test, scope, true);
      read(node.consequent, scope);
      if (node.alternate) read(node.alternate, scope);
      return;
    case 'LogicalExpression':
      read(node.left, scope, true);
      read(node.right, scope, isTested);
      return;
    case 'UnaryExpression':
      read(node.argument, scope, node.operator === '!');
      return;
    case 'BinaryExpression': {
      const { left, operator, right } = node;
      const isCounted =
        /^(?:[-*/%]|[<>]=?)$/.test(operator) ||
        (/^[!=]==?$/.test(operator) &&
          [left, right].some((side) => typeof literalOf(side) === 'number'));
      for (const side of [left, right]) {
        if (isCounted) countIn(side, scope);
        read(side, scope);
      }
      return;
    }
    case 'CallExpression':
    case 'OptionalCallExpression':
      readCall(node, scope);
      return;
    case 'ForOfStatement': {
      read(node.right, scope);
      const item = itemIn(shapeAt(node.right, scope));
      const inner = new Map(scope);
      if (node.left.type === 'VariableDeclaration') {
        for (const { id } of node.left.declarations) bind(id, item, inner);
      }
      read(node.body, inner);
      return;
    }
  }
  const inner = node.type === 'BlockStatement' ? new Map(scope) : scope;
  if (node.type === 'BlockStatement') declare(node.body, inner);
  for (const child of childrenOf(node)) read(child, inner);
}

/** The type of what is read; none when nothing is, or when the reads contradict each other. */
function typeOf({ members, item, isNumber, isCalled }: Shape): string | undefined {
  const types: string[] = [];
  if (members.size > 0) {
    const fields = Array.from(members, ([name, member]) => {
      const mark = member.isOptional ? '?' : '';
      return `${keyText(name)}${mark}: ${typeOf(member) ?? 'unknown'}`;
    });
    types.push(`{ ${fields.join('; ')} }`);
  }
  if (item !== undefined) {
    const held = typeOf(item) ?? 'unknown';
    types.push(held.startsWith('(') ? `(${held})[]` : `${held}[]`);
  }
  if (isNumber) types.push('number');
  if (isCalled) types.push('(...args: never[]) => unknown');
  return types.length === 1 ? types[0] : undefined;
}

/** The type of a prop declared as `kind`; none when its reads say no more than that, or another. */
function propType(kind: string, shape: Shape): string | undefined {
  const type = typeOf(shape);
  if (shape.item === undefined) {
    return kind === 'Object' && shape.members.size > 0 ? type : undefined;
  }
  const item = typeOf(shape.item);
  if (type === undefined || item === undefined) return undefined;
  return kind === 'Array' ? type : `Record<string, ${item}>`;
}

/** The type of each prop declared as `Object` or `Array` alone, by the node that declares it so. */
export function shapesOf(sfc: Sfc): Map<Node, string> {
  const macros = sfc.setup === undefined ? [] : macrosOf(sfc.setup);
  const declared = [
    macros.find((macro) => macro.name === 'defineProps')?.args[0],
    memberOf(objectOf(defaultExport(sfc)?.declaration), 'props'),
  ].flatMap((node) => objectOf(node)?.properties ?? []);

  const props = emptyShape();
  const own: { type: Of<'Identifier'>; shape: Shape }[] = [];
  for (const member of declared) {
    const name = keyOf(member);
    if (name === undefined || member.type !== 'ObjectProperty') continue;
    const { value } = member;
    const type = value.type === 'ObjectExpression' ? memberOf(value, 'type') : value;
    const shape = memberIn(props, camel(name));
    if (type?.type === 'Identifier' && /^(?:Object|Array)$/.test(type.name)) {
      own.push({ type, shape });
    }
  }

  /** The component as its template and its options see it: its props, and `names` before them. */
  const instance = (names: Scope): Shape => ({
    ...emptyShape(),
    members: new Map([
      ...props.members,
      ['$props', props],
      ...Array.from(names, ([name, shape]): [string, Shape] => [name, shape ?? emptyShape()]),
    ]),
  });
  const scope: Scope = new Map([
    ['$props', props],
    ['this', instance(new Map())],
  ]);
  for (const { body } of sfc.blocks) declare(body, scope);
  for (const { body } of sfc.blocks) for (const statement of body) read(statement, scope);
  const context = instance(sfc.setup === undefined ? new Map() : scope);
  for (const statement of sfc.drawn) {
    const made = statement.type === 'ExportNamedDeclaration' ? statement.declaration : undefined;
    if (made?.type === 'FunctionDeclaration') enter(made, new Map(), [context]);
  }

  return new Map(
    own.flatMap(({ type, shape }): [Node, string][] => {
      const text = propType(type.name, shape);
      return text === undefined ? [] : [[type, text]];
    }),
  );
}
