// What an expression of a script stands for: a value it reads, the one its call gives back, an object
// it writes out. A name of a script stands for what it is given.

import { childrenOf } from './copied.ts';
import { type Block, keyOf, type Node, type Statement } from './sfc.ts';
import {
  type Call,
  codeShape,
  emptyShape,
  itemIn,
  memberIn,
  type Run,
  type Scope,
  type Shape,
  type Written,
} from './shape.ts';

type Member = Extract<Node, { type: 'MemberExpression' | 'OptionalMemberExpression' }>;

/** The methods of an array that give its items again. */
const KEEPS_ITEMS = /^(?:filter|slice|sort|toSorted|reverse|toReversed|concat)$/;

export const isMember = (node: Node | undefined): node is Member =>
  node?.type === 'MemberExpression' || node?.type === 'OptionalMemberExpression';
export const isCall = (node: Node): node is Call =>
  node.type === 'CallExpression' || node.type === 'OptionalCallExpression';
export const isRun = (node: Node): node is Run => 'params' in node && 'body' in node;

/** The name a member is read by, when it is written out. */
export function nameOf({ computed, property }: Member): string | undefined {
  if (computed) return property.type === 'StringLiteral' ? property.value : undefined;
  return property.type === 'Identifier' ? property.name : undefined;
}

/** A method every string, list or number has is no member of the value's own. */
export const isBuiltIn = (name: string | undefined): boolean =>
  name !== undefined && (name === 'toFixed' || name in String.prototype || name in Array.prototype);

/** The function a value is. */
export function runOf(shape: Shape | undefined): Written<Run> | undefined {
  const code = shape?.code?.();
  return code && isRun(code.node) ? { node: code.node, scope: code.scope } : undefined;
}

/** The functions that are gone through now: one in a circle ends there. */
export const running = new Set<Run>();

/** What a call of the function `called` with `shapes` gives back. */
export function resultOf(
  called: Shape | undefined,
  shapes: (Shape | undefined)[],
): Shape | undefined {
  const run = runOf(called);
  // An async function gives a promise, whose members are none of the value's.
  if (run === undefined || run.node.async || running.has(run.node)) return undefined;
  running.add(run.node);
  const { body } = run.node;
  const inner = scopeOfCall(run, shapes);
  const given = body.type === 'BlockStatement' ? returnedIn(body, inner) : shapeAt(body, inner);
  running.delete(run.node);
  return given;
}

/** The first return in `node` that stands for something. */
function returnedIn(node: Node, scope: Scope): Shape | undefined {
  if (isRun(node)) return undefined;
  if (node.type === 'ReturnStatement') {
    return node.argument ? shapeAt(node.argument, scope) : undefined;
  }
  const inner = scopeInside(node, scope);
  for (const child of childrenOf(node)) {
    const given = returnedIn(child, inner);
    if (given !== undefined) return given;
  }
  return undefined;
}

/** A ref that holds what a call of `made` gives, found when its value is asked for. */
export function refOf(made: Shape | undefined): Shape {
  let held: Shape | undefined;
  const ref = (): Shape | undefined => {
    held ??= resultOf(made, []);
    return held;
  };
  return { ...emptyShape(), ref };
}

/** What a call gives, where that is a value it was made of. */
function givenByCall({ callee, arguments: args }: Call, scope: Scope): Shape | undefined {
  if (isMember(callee)) {
    const name = nameOf(callee) ?? '';
    if (KEEPS_ITEMS.test(name)) return shapeAt(callee.object, scope);
    if (name === 'find' || name === 'at') return itemIn(shapeAt(callee.object, scope));
    if (isBuiltIn(name)) return undefined;
  }
  const shapes = args.map((argument) => shapeAt(argument, scope));
  const result = resultOf(shapeAt(callee, scope), shapes);
  if (result !== undefined || callee.type !== 'Identifier') return result;
  const [first] = shapes;
  const [node, key] = args;
  switch (callee.name) {
    case 'defineProps':
    case 'withDefaults':
      return scope.get('$props');
    case 'defineEmits':
      return scope.get('$emit');
    case 'defineSlots':
    case 'useSlots':
      return scope.get('$slots');
    case '_resolveComponent':
      return node?.type === 'StringLiteral'
        ? scope.get('_resolveComponent')?.members.get(node.value)
        : undefined;
    case 'defineComponent':
      return first;
    case 'computed':
      return refOf(first);
    case 'toRef':
      return first && key?.type === 'StringLiteral'
        ? { ...emptyShape(), ref: () => memberIn(first, key.value) }
        : refOf(first);
    case 'toRefs': {
      const refs = Array.from(first?.members ?? [], ([name, member]): [string, Shape] => [
        name,
        { ...emptyShape(), ref: () => member },
      ]);
      return { ...emptyShape(), members: new Map(refs) };
    }
    case 'toValue':
    case 'unref':
      return resultOf(first, []) ?? first?.ref?.() ?? first;
  }
  return undefined;
}

/** What `node` reads, with each member on the way to it. */
export function shapeAt(node: Node, scope: Scope): Shape | undefined {
  if (isRun(node)) return codeShape(() => ({ node, scope }));
  if (isCall(node)) return givenByCall(node, scope);
  switch (node.type) {
    case 'Identifier':
      return scope.get(node.name);
    case 'ThisExpression':
      return scope.get('this');
    case 'TSAsExpression':
    case 'TSNonNullExpression':
    case 'TSSatisfiesExpression':
      return shapeAt(node.expression, scope);
    case 'LogicalExpression':
      return node.operator === '&&'
        ? undefined
        : (shapeAt(node.left, scope) ?? shapeAt(node.right, scope));
    case 'ConditionalExpression':
      return shapeAt(node.consequent, scope) ?? shapeAt(node.alternate, scope);
    case 'ArrayExpression': {
      const [only, ...more] = node.elements;
      return only?.type === 'SpreadElement' && more.length === 0
        ? shapeAt(only.argument, scope)
        : undefined;
    }
    case 'ObjectExpression': {
      const members = node.properties.flatMap((member): [string, Shape][] => {
        if (member.type === 'SpreadElement') {
          return [...(shapeAt(member.argument, scope)?.members ?? [])];
        }
        const name = keyOf(member);
        const value = member.type === 'ObjectProperty' ? member.value : member;
        return name === undefined ? [] : [[name, shapeAt(value, scope) ?? emptyShape()]];
      });
      const code = codeShape(() => ({ node, scope }));
      return { ...code, members: new Map(members), isWrittenOut: true };
    }
  }
  if (!isMember(node)) return undefined;
  const whole = shapeAt(node.object, scope);
  if (node.property.type === 'NumericLiteral') return itemIn(whole);
  const name = nameOf(node);
  if (name === 'value' && whole?.ref !== undefined) return whole.ref();
  // Every string and every list has a length.
  if (whole === undefined || name === undefined || name === 'length') return undefined;
  if (node.optional) whole.isOptional = true;
  return memberIn(whole, name);
}

/** What `node` may stand for: of a choice each side that is known. */
export function shapesAt(node: Node, scope: Scope): Shape[] {
  if (node.type === 'ConditionalExpression') {
    return [node.consequent, node.alternate].flatMap((side) => shapesAt(side, scope));
  }
  if (node.type === 'LogicalExpression' && node.operator !== '&&') {
    return [node.left, node.right].flatMap((side) => shapesAt(side, scope));
  }
  const shape = shapeAt(node, scope);
  return shape === undefined ? [] : [shape];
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
  const declared = body.map((statement) =>
    statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement,
  );
  // A constant may call a function that is written after it.
  for (const node of declared) {
    if (node?.type === 'FunctionDeclaration' && node.id) bind(node.id, shapeAt(node, scope), scope);
  }
  for (const node of declared) {
    if (node?.type !== 'VariableDeclaration') continue;
    for (const { id, init } of node.declarations) {
      bind(id, node.kind === 'const' && init ? shapeAt(init, scope) : undefined, scope);
    }
  }
}

/** The names in reach inside `node`: a block and a loop over items declare their own. */
export function scopeInside(node: Node, scope: Scope): Scope {
  if (node.type !== 'BlockStatement' && node.type !== 'ForOfStatement') return scope;
  const inner = new Map(scope);
  if (node.type === 'BlockStatement') declare(node.body, inner);
  else if (node.left.type === 'VariableDeclaration') {
    const item = itemIn(shapeAt(node.right, scope));
    for (const { id } of node.left.declarations) bind(id, item, inner);
  }
  return inner;
}

/** The names in reach of a function whose first parameters are given `shapes`. */
export function scopeOfCall({ node, scope }: Written<Run>, shapes: (Shape | undefined)[]): Scope {
  const inner = new Map(scope);
  node.params.forEach((param, at) => {
    bind(param, shapes[at], inner);
  });
  return inner;
}

/** The function or the object that a name a script imports stands for. */
export type CodeOf = (name: string) => Written | undefined;

/** Adds to `scope` the names the scripts `blocks` import and declare. */
export function declareScripts(blocks: Block[], scope: Scope, codeOf: CodeOf): void {
  for (const { body } of blocks) {
    for (const statement of body) {
      if (statement.type !== 'ImportDeclaration') continue;
      for (const { local } of statement.specifiers) {
        scope.set(
          local.name,
          codeShape(() => codeOf(local.name)),
        );
      }
    }
    declare(body, scope);
  }
}
