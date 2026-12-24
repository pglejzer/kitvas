// What a `.vue` file reads off its own props. A runtime `Object` or `Array` says nothing of what it
// holds; the template and the scripts do, by the members, items and numbers they take from it.

import { calledOn, childrenOf, isName, literalOf } from './copied.ts';
import {
  type CodeOf,
  declareScripts,
  isBuiltIn,
  isCall,
  isMember,
  isRun,
  nameOf,
  refOf,
  resultOf,
  running,
  runOf,
  scopeInside,
  scopeOfCall,
  shapeAt,
  shapesAt,
} from './given.ts';
import { drawSlot, drawWith, emitsOption, slotNames, slotsType } from './handed.ts';
import {
  defaultExport,
  keyOf,
  macrosOf,
  memberOf,
  type Node,
  type ObjectNode,
  objectOf,
  type Sfc,
} from './sfc.ts';
import {
  type Call,
  emptyShape,
  join,
  loopedIn,
  memberIn,
  propType,
  type Run,
  type Scope,
  type Shape,
  type Written,
} from './shape.ts';
import { camel } from './words.ts';

/** The methods of an array that hand its items to a function. */
const HANDS_ITEMS = /^(?:map|forEach|filter|some|every|find|findIndex|flatMap|sort|toSorted)$/;

/** Reads a function whose first parameters are given `shapes`. */
function enter(run: Written<Run>, shapes: (Shape | undefined)[]): void {
  const inner = scopeOfCall(run, shapes);
  for (const child of childrenOf(run.node)) read(child, inner);
}

/** Reads a function as it is called with `shapes`; one given nothing that is known says nothing. */
function call(run: Written<Run>, shapes: (Shape | undefined)[]): void {
  if (running.has(run.node) || shapes.every((shape) => shape === undefined)) return;
  running.add(run.node);
  enter(run, shapes);
  running.delete(run.node);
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
    // Only a sort hands over two items at once: a second parameter is else the index, or the name.
    const isSort = name === 'sort' || name === 'toSorted';
    const items = [item, isSort ? item : handedOn(node, scope)?.name];
    if (isRun(run)) enter({ node: run, scope }, items);
    else {
      const named = runOf(shapeAt(run, scope));
      if (named !== undefined) call(named, items);
      read(run, scope);
    }
    return;
  }
  if (isMember(callee) && isBuiltIn(name)) {
    read(callee.object, scope);
    if (name === 'toFixed') countIn(callee.object, scope);
  } else {
    const called = shapeAt(callee, scope);
    const run = runOf(called);
    if (run !== undefined) {
      call(
        run,
        node.arguments.map((argument) => shapeAt(argument, scope)),
      );
    } else if (called !== undefined) called.isCalled = true;
    called?.calls?.push({ node, scope });
    read(callee, scope);
  }
  for (const argument of node.arguments) read(argument, scope);
  if (isName(callee, '_createVNode') || isName(callee, '_createBlock')) readDrawn(node, scope);
  if (isName(callee, '_renderSlot')) {
    const [whole, slot, data] = node.arguments;
    const slots = whole && shapeAt(whole, scope);
    if (slots !== undefined && slot !== undefined) drawSlot(slots, slot, data, scope);
  }
}

/** The slots a loop fills a component with, each under its own name, and what its name stands for. */
function handedOn(
  { callee, arguments: [list, run] }: Call,
  scope: Scope,
): { slots: Shape; name: Shape } | undefined {
  if (!isName(callee, '_renderList') || list === undefined || run === undefined) return undefined;
  const slots = shapeAt(list, scope);
  if (slots === undefined) return undefined;
  const name: Shape = { ...emptyShape(), nameOf: slots };
  const filled = resultOf(shapeAt(run, scope), [undefined, name]);
  return filled?.members.get('name') === name ? { slots, name } : undefined;
}

/** What the component `child` is given as `name` is read as the component reads it. */
function handOver(given: Shape, child: Shape | undefined, name: string): void {
  const taken = child?.members.get(name);
  if (taken !== undefined) join(given, taken);
  // One in a circle adds nothing; of any other nobody knows what it reads.
  else if (child?.members.size !== 0) given.isAny = true;
}

/** The attributes written out for what a template draws, beside the ones it spreads. */
const attributesOf = (node: Node | undefined): ObjectNode['properties'] =>
  node?.type === 'CallExpression' && isName(node.callee, '_mergeProps')
    ? node.arguments.flatMap(attributesOf)
    : (objectOf(node)?.properties ?? []);

/** What a template draws is given: a component of the project, or a slot it holds as a value. */
function readDrawn({ arguments: [drawn, attributes, held] }: Call, scope: Scope): void {
  if (drawn === undefined) return;
  const child = shapeAt(drawn, scope);
  for (const attribute of attributesOf(attributes)) {
    if (attribute.type !== 'ObjectProperty') continue;
    for (const given of shapesAt(attribute.value, scope)) {
      handOver(given, child, camel(keyOf(attribute) ?? ''));
    }
  }
  if (held?.type === 'CallExpression' && isName(held.callee, '_createSlots')) {
    const [, filled] = held.arguments;
    for (const loop of filled?.type === 'ArrayExpression' ? filled.elements : []) {
      const slots = loop && isCall(loop) ? handedOn(loop, scope)?.slots : undefined;
      if (slots !== undefined) handOver(slots, child, '$slots');
    }
  }
  if (drawn.type !== 'CallExpression' || !isName(drawn.callee, '_resolveDynamicComponent')) return;
  const [value] = drawn.arguments;
  if (value === undefined) return;
  for (const slot of shapesAt(value, scope)) drawWith(slot, attributes, scope);
  const whole = isMember(value) && nameOf(value) === undefined && shapeAt(value.object, scope);
  if (whole) whole.isAny = true;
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
    enter({ node, scope }, []);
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
    case 'ForOfStatement':
      loopedIn(shapeAt(node.right, scope));
  }
  const inner = scopeInside(node, scope);
  for (const child of childrenOf(node)) read(child, inner);
}

/** What the rest of the project gives a file. */
export type Given = {
  /** The names its build gives every file without an import. */
  names: Scope;
  codeOf: CodeOf;
  /** `Reads.taken` of the component a template draws by a name; one with no member in a circle. */
  drawn: (name: string) => Shape | undefined;
};

export type Reads = {
  /** What a use of the component gives it, as it is read: its props and, as `$slots`, its slots. */
  taken: Shape;
  /** Of each prop declared as `Object` or `Array` alone, by the node that declares it so. */
  types: Map<Node, string>;
  /** The names of the slots it draws (`slotNames`); none without a template that is read. */
  slotNames: string[] | undefined;
  /** Of the slots the template draws with data, where the scripts do not declare the slots. */
  slots: string | undefined;
  /** What the types file says in place of `node`, the events declared by their names alone. */
  events: { node: Node; text: string } | undefined;
};

/** What a file reads off its own props. */
export function readsOf(sfc: Sfc, given: Given): Reads {
  const macros = sfc.setup === undefined ? [] : macrosOf(sfc.setup);
  const options = objectOf(defaultExport(sfc)?.declaration);
  const declared = [
    macros.find((macro) => macro.name === 'defineProps')?.args[0],
    memberOf(options, 'props'),
  ].flatMap((node) => objectOf(node)?.properties ?? []);

  const props = emptyShape();
  const own: { type: Extract<Node, { type: 'Identifier' }>; shape: Shape }[] = [];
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

  const sent: Written<Call>[] = [];
  const emit: Shape = { ...emptyShape(), calls: sent };
  // A function that draws by hand may draw any slot.
  const drawnSlots: Shape = { ...emptyShape(), isAny: sfc.drawn.length === 0 };
  const context = new Map([
    ['emit', emit],
    ['slots', drawnSlots],
  ]);
  /** What the option `setup` is called with. */
  const handed: Shape[] = [props, { ...emptyShape(), members: context }];
  /** The component as its template and its options see it: its props, and `names` before them. */
  const instance = (names: Scope): Shape => ({
    ...emptyShape(),
    isUnwrapped: true,
    members: new Map([
      ...props.members,
      ['$props', props],
      ['$emit', emit],
      ['$slots', drawnSlots],
      ...Array.from(names, ([name, shape]): [string, Shape] => [name, shape ?? emptyShape()]),
    ]),
  });
  // A prop goes before what the build gives by its name.
  const global: Scope = new Map([...given.names].filter(([name]) => !props.members.has(name)));
  const self = instance(global);
  const scope: Scope = new Map(global)
    .set('$props', props)
    .set('$emit', emit)
    .set('$slots', drawnSlots);
  declareScripts(sfc.blocks, scope, given.codeOf);

  const parts: Written[] = [];
  /** Takes the options at `node`, over the ones they are made of: `extends` and `mixins`. */
  const take = (node: Node, reach: Scope): void => {
    const code = shapeAt(node, reach)?.code?.();
    if (code === undefined || parts.some((part) => part.node === code.node)) return;
    const part = { node: code.node, scope: new Map(code.scope).set('this', self) };
    parts.push(part);
    const written = objectOf(part.node);
    const mixins = memberOf(written, 'mixins');
    const others = mixins?.type === 'ArrayExpression' ? mixins.elements : [];
    for (const other of [memberOf(written, 'extends'), ...others]) {
      if (other) take(other, part.scope);
    }
    const made = shapeAt(part.node, part.scope)?.members;
    for (const [name, run] of made?.get('computed')?.members ?? []) {
      self.members.set(name, refOf(run));
    }
    const shown = [made?.get('methods'), resultOf(made?.get('setup'), handed)];
    for (const [name, shape] of shown.flatMap((one) => [...(one?.members ?? [])])) {
      self.members.set(name, shape);
    }
  };
  if (options !== undefined) take(options, scope);

  for (const { body } of sfc.blocks) for (const statement of body) read(statement, scope);
  for (const part of parts) {
    read(part.node, part.scope);
    const setup = runOf(shapeAt(part.node, part.scope)?.members.get('setup'));
    if (setup !== undefined) call(setup, handed);
  }
  const drawn = sfc.asked.flatMap((name): [string, Shape][] => {
    const component = given.drawn(name);
    return component === undefined ? [] : [[name, component]];
  });
  const found: Scope = new Map([
    ['_resolveComponent', { ...emptyShape(), members: new Map(drawn) }],
  ]);
  const seen = sfc.setup === undefined ? self : instance(scope);
  for (const statement of sfc.drawn) {
    const made = statement.type === 'ExportNamedDeclaration' ? statement.declaration : undefined;
    if (made?.type === 'FunctionDeclaration') enter({ node: made, scope: found }, [seen]);
  }

  const types = own.flatMap(({ type, shape }): [Node, string][] => {
    const text = propType(type.name, shape);
    return text === undefined ? [] : [[type, text]];
  });
  const saysSlots =
    macros.some((macro) => macro.name === 'defineSlots') ||
    memberOf(options, 'slots') !== undefined;

  const listed =
    macros.find((macro) => macro.name === 'defineEmits')?.args[0] ??
    options?.properties.find((member) => keyOf(member) === 'emits');
  const isOption = listed?.type === 'ObjectProperty';
  const list = isOption ? listed.value : listed;
  const elements = list?.type === 'ArrayExpression' ? list.elements : [];
  const names = elements.flatMap((one) => (one?.type === 'StringLiteral' ? [one.value] : []));
  const text = names.length === elements.length ? emitsOption(names, sent) : undefined;
  const events =
    listed && text !== undefined
      ? { node: listed, text: isOption ? `emits: ${text}` : text }
      : undefined;
  return {
    taken: { ...props, members: new Map(props.members).set('$slots', drawnSlots) },
    types: new Map(types),
    slotNames: sfc.drawn.length === 0 ? undefined : slotNames(drawnSlots),
    slots: saysSlots ? undefined : slotsType(drawnSlots),
    events,
  };
}
