// What a `.vue` file reads off its own props. A runtime `Object` or `Array` says nothing of what it
// holds; the template and the scripts do, by the members, items and numbers they take from it.

import { calledOn, childrenOf, isName, literalOf } from './copied.ts';
import {
  type Block,
  defaultExport,
  keyOf,
  macrosOf,
  memberOf,
  type Node,
  objectOf,
  type Sfc,
  type Statement,
} from './sfc.ts';
import {
  type Closure,
  emptyShape,
  functionShape,
  itemIn,
  join,
  loopedIn,
  memberIn,
  propType,
  type Run,
  type Scope,
  type Shape,
} from './shape.ts';
import { camel } from './words.ts';

type Of<Type extends Node['type']> = Extract<Node, { type: Type }>;
type Member = Of<'MemberExpression' | 'OptionalMemberExpression'>;
type Call = Of<'CallExpression' | 'OptionalCallExpression'>;

/** The methods of an array that hand its items to a function. */
const HANDS_ITEMS = /^(?:map|forEach|filter|some|every|find|findIndex|flatMap|sort|toSorted)$/;
/** The methods of an array that give its items again. */
const KEEPS_ITEMS = /^(?:filter|slice|sort|toSorted|reverse|toReversed|concat)$/;

const isMember = (node: Node | undefined): node is Member =>
  node?.type === 'MemberExpression' || node?.type === 'OptionalMemberExpression';
const isCall = (node: Node): node is Call =>
  node.type === 'CallExpression' || node.type === 'OptionalCallExpression';
const isRun = (node: Node): node is Run => 'params' in node && 'body' in node;

/** The name a member is read by, when it is written out. */
function nameOf({ computed, property }: Member): string | undefined {
  if (computed) return property.type === 'StringLiteral' ? property.value : undefined;
  return property.type === 'Identifier' ? property.name : undefined;
}

/** What a call gives, where that is a value it was made of. */
function givenByCall({ callee, arguments: args }: Call, scope: Scope): Shape | undefined {
  const [first] = args;
  if (isMember(callee)) {
    const name = nameOf(callee) ?? '';
    if (KEEPS_ITEMS.test(name)) return shapeAt(callee.object, scope);
    return name === 'find' || name === 'at' ? itemIn(shapeAt(callee.object, scope)) : undefined;
  }
  if (isName(callee, 'defineProps') || isName(callee, 'withDefaults')) return scope.get('$props');
  if (isName(callee, '_resolveComponent') && first?.type === 'StringLiteral') {
    return scope.get('_resolveComponent')?.members.get(first.value);
  }
  if (!isName(callee, 'computed') || first === undefined || !isRun(first)) return undefined;
  const ref = givenBack(first, scope);
  return ref && { ...emptyShape(), ref };
}

/** What a function gives back by the return it ends with. */
function givenBack({ body }: Run, scope: Scope): Shape | undefined {
  if (body.type !== 'BlockStatement') return shapeAt(body, scope);
  const inner = new Map(scope);
  declare(body.body, inner);
  const last = body.body.at(-1);
  return last?.type === 'ReturnStatement' && last.argument
    ? shapeAt(last.argument, inner)
    : undefined;
}

/** What `node` reads, with each member on the way to it. */
function shapeAt(node: Node, scope: Scope): Shape | undefined {
  if (node.type === 'Identifier') return scope.get(node.name);
  if (node.type === 'ThisExpression') return scope.get('this');
  if (isRun(node)) return functionShape(() => ({ node, scope }));
  if (
    node.type === 'TSAsExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSSatisfiesExpression'
  ) {
    return shapeAt(node.expression, scope);
  }
  if (isCall(node)) return givenByCall(node, scope);
  if (node.type === 'ArrayExpression') {
    const [only, ...more] = node.elements;
    return only?.type === 'SpreadElement' && more.length === 0
      ? shapeAt(only.argument, scope)
      : undefined;
  }
  if (!isMember(node)) return undefined;
  const whole = shapeAt(node.object, scope);
  if (node.property.type === 'NumericLiteral') return itemIn(whole);
  const name = nameOf(node);
  if (name === 'value' && whole?.ref !== undefined) return whole.ref;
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
    const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
    if (node?.type === 'FunctionDeclaration' && node.id) bind(node.id, shapeAt(node, scope), scope);
    if (node?.type !== 'VariableDeclaration') continue;
    for (const { id, init } of node.declarations) {
      bind(id, node.kind === 'const' && init ? shapeAt(init, scope) : undefined, scope);
    }
  }
}

/** What an import of the module `specifier` names `name`: a function of the project. */
type FunctionOf = (specifier: string, name: string) => Closure | undefined;

/** The names in reach of the scripts `blocks`, over the ones `given` without an import. */
export function moduleScope(blocks: Block[], given: Scope, functionOf: FunctionOf): Scope {
  const scope = new Map(given);
  for (const { body } of blocks) {
    for (const statement of body) {
      if (statement.type !== 'ImportDeclaration') continue;
      for (const one of statement.specifiers) {
        const name =
          one.type === 'ImportSpecifier' && one.imported.type === 'Identifier'
            ? one.imported.name
            : undefined;
        const run = () => (name ? functionOf(statement.source.value, name) : undefined);
        scope.set(one.local.name, functionShape(run));
      }
    }
    declare(body, scope);
  }
  return scope;
}

/** Reads a function whose first parameters are given `shapes`. */
function enter(run: Run, scope: Scope, shapes: (Shape | undefined)[] = []): void {
  const inner = new Map(scope);
  run.params.forEach((param, at) => {
    bind(param, shapes[at], inner);
  });
  for (const child of childrenOf(run)) read(child, inner);
}

/** The functions that are read now: one in a circle ends there. */
const inRead = new Set<Run>();

/** Reads a function as it is called with `shapes`; one given nothing that is known says nothing. */
function call({ node, scope }: Closure, shapes: (Shape | undefined)[]): void {
  if (inRead.has(node) || shapes.every((shape) => shape === undefined)) return;
  inRead.add(node);
  enter(node, scope, shapes);
  inRead.delete(node);
}

/** The list a call goes over and what it runs on its items: Vue's own `v-for`, or a method. */
function loopOf({ callee, arguments: args }: Call): [Node, Node | undefined] | undefined {
  const [first, second] = args;
  if (isName(callee, '_renderList') && first !== undefined) return [first, second];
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
    const item = loopedIn(shapeAt(list, scope));
    if (run === undefined) return;
    // Only a sort hands over two items at once: a second parameter is else the index.
    const items = name === 'sort' || name === 'toSorted' ? [item, item] : [item];
    if (isRun(run)) enter(run, scope, items);
    else {
      const named = shapeAt(run, scope)?.run?.();
      if (named !== undefined) call(named, items);
      read(run, scope);
    }
    return;
  }
  // A method every string or list has is no member of the value's own.
  const isBuiltIn = name !== undefined && (name in String.prototype || name in Array.prototype);
  if (isMember(callee) && (isBuiltIn || name === 'toFixed')) {
    read(callee.object, scope);
    if (name === 'toFixed') countIn(callee.object, scope);
  } else {
    const called = shapeAt(callee, scope);
    const run = called?.run?.();
    if (run !== undefined) {
      call(
        run,
        node.arguments.map((argument) => shapeAt(argument, scope)),
      );
    } else if (called !== undefined) called.isCalled = true;
    read(callee, scope);
  }
  for (const argument of node.arguments) read(argument, scope);
  if (isName(callee, '_createVNode') || isName(callee, '_createBlock')) readDrawn(node, scope);
}

/** What a component of the project is given is read as the component reads its props. */
function readDrawn({ arguments: [drawn, attributes] }: Call, scope: Scope): void {
  const props = drawn && shapeAt(drawn, scope)?.members;
  for (const attribute of objectOf(attributes)?.properties ?? []) {
    if (attribute.type !== 'ObjectProperty') continue;
    const prop = props?.get(camel(keyOf(attribute) ?? ''));
    const given = shapeAt(attribute.value, scope);
    if (prop !== undefined && given !== undefined) join(given, prop);
  }
}

function countIn(node: Node, scope: Scope): void {
  // A part of a string may be counted with, and the string is no number for it.
  const shape = isCall(node) ? undefined : shapeAt(node, scope);
  if (shape !== undefined) shape.isNumber = true;
}

/** What a date is made of: `new Date(…)` and `Date.parse(…)`. */
function datedBy(node: Node): Node | undefined {
  if (node.type === 'NewExpression') {
    const [first, ...more] = node.arguments;
    return isName(node.callee, 'Date') && more.length === 0 ? first : undefined;
  }
  const parsed = calledOn(node, 'parse');
  return parsed && isName(parsed.object, 'Date') ? parsed.argument : undefined;
}

/** Notes what `node` and all in it read; `isTested` when only whether it is there matters. */
function read(node: Node, scope: Scope, isTested = false): void {
  if (isRun(node)) {
    enter(node, scope);
    return;
  }
  const shape = shapeAt(node, scope);
  if (shape !== undefined && isTested) shape.isOptional = true;
  const dated = datedBy(node);
  const date = dated && shapeAt(dated, scope);
  if (date !== undefined) date.isDate = true;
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
      const item = loopedIn(shapeAt(node.right, scope));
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

/** What the rest of the project gives a file. */
export type Given = {
  /** The names its build gives every file without an import. */
  names: Scope;
  functionOf: FunctionOf;
  /** The props of the component a template draws by a name, as that component reads them. */
  drawn: (name: string) => Shape | undefined;
};

/** `types`: of each prop declared as `Object` or `Array` alone, by the node that declares it so. */
export type Reads = { props: Shape; types: Map<Node, string> };

/** What a file reads off its own props. */
export function readsOf(sfc: Sfc, given: Given): Reads {
  const macros = sfc.setup === undefined ? [] : macrosOf(sfc.setup);
  const options = objectOf(defaultExport(sfc)?.declaration);
  const declared = [
    macros.find((macro) => macro.name === 'defineProps')?.args[0],
    memberOf(options, 'props'),
  ].flatMap((node) => objectOf(node)?.properties ?? []);

  const props = emptyShape();
  const own: { type: Of<'Identifier'>; shape: Shape }[] = [];
  for (const member of declared) {
    const name = keyOf(member);
    if (name === undefined || member.type !== 'ObjectProperty') continue;
    const { value } = member;
    const type = value.type === 'ObjectExpression' ? memberOf(value, 'type') : value;
    const shape = memberIn(props, camel(name));
    if (type?.type !== 'Identifier') continue;
    // What another component hands to this prop is what the prop is declared as.
    if (type.name === 'Number') shape.isNumber = true;
    if (type.name === 'Array') loopedIn(shape);
    if (type.name === 'Object' || type.name === 'Array') own.push({ type, shape });
  }

  /** The component as its template and its options see it: its props, and `names` before them. */
  const instance = (names: Scope): Shape => ({
    ...emptyShape(),
    members: new Map([
      ...props.members,
      ['$props', props],
      // A template takes what a ref holds.
      ...Array.from(names, ([name, shape]): [string, Shape] => [
        name,
        shape?.ref ?? shape ?? emptyShape(),
      ]),
    ]),
  });
  // A prop goes before what the build gives by its name.
  const global: Scope = new Map([...given.names].filter(([name]) => !props.members.has(name)));
  const self = instance(global);
  global.set('$props', props).set('this', self);
  const scope = moduleScope(sfc.blocks, global, given.functionOf);
  const runsOf = (option: string): [string, Run][] =>
    (objectOf(memberOf(options, option))?.properties ?? []).flatMap((member) => {
      const name = keyOf(member);
      const run = member.type === 'ObjectProperty' ? member.value : member;
      return name !== undefined && isRun(run) ? [[name, run]] : [];
    });
  for (const [name, node] of runsOf('methods')) {
    self.members.set(
      name,
      functionShape(() => ({ node, scope })),
    );
  }
  for (const [name, run] of runsOf('computed')) {
    self.members.set(name, givenBack(run, scope) ?? emptyShape());
  }

  for (const { body } of sfc.blocks) for (const statement of body) read(statement, scope);
  const drawn = sfc.asked.flatMap((name): [string, Shape][] => {
    const component = given.drawn(name);
    return component === undefined ? [] : [[name, component]];
  });
  const found: Scope = new Map([
    ['_resolveComponent', { ...emptyShape(), members: new Map(drawn) }],
  ]);
  const context = sfc.setup === undefined ? self : instance(scope);
  for (const statement of sfc.drawn) {
    const made = statement.type === 'ExportNamedDeclaration' ? statement.declaration : undefined;
    if (made?.type === 'FunctionDeclaration') enter(made, found, [context]);
  }

  const types = own.flatMap(({ type, shape }): [Node, string][] => {
    const text = propType(type.name, shape);
    return text === undefined ? [] : [[type, text]];
  });
  return { props, types: new Map(types) };
}
