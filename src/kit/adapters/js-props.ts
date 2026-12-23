// A React component declared in a JavaScript module, read off TypeScript's syntax tree: the checker
// types much compiled code `any`, so the syntax says what is a component and what its props are.
// React's runtime declarations (`propTypes`, `defaultProps`), the names the function reads,
// `forwardRef` and `memo` read through, and compiled CommonJS followed through its re-exports.

import { posix } from 'node:path';
import type { Validator } from './prop-types.ts';

/** The members of the unstable API's syntax nodes this reader reads, and nothing more. */
export type JsNode = {
  readonly kind: number;
  readonly parent?: JsNode | undefined;
  readonly name?: JsNode | undefined;
  readonly text?: string | undefined;
  readonly fileName?: string | undefined;
  readonly propertyName?: JsNode | undefined;
  readonly expression?: JsNode | undefined;
  readonly left?: JsNode | undefined;
  readonly right?: JsNode | undefined;
  readonly operatorToken?: JsNode | undefined;
  readonly initializer?: JsNode | undefined;
  readonly body?: JsNode | undefined;
  readonly whenTrue?: JsNode | undefined;
  readonly whenFalse?: JsNode | undefined;
  readonly moduleSpecifier?: JsNode | undefined;
  readonly importClause?: JsNode | undefined;
  readonly namedBindings?: JsNode | undefined;
  readonly tagName?: JsNode | undefined;
  readonly dotDotDotToken?: JsNode | undefined;
  readonly questionToken?: JsNode | undefined;
  readonly declarationList?: JsNode | undefined;
  readonly arguments?: readonly JsNode[] | undefined;
  readonly parameters?: readonly JsNode[] | undefined;
  readonly statements?: readonly JsNode[] | undefined;
  readonly properties?: readonly JsNode[] | undefined;
  readonly elements?: readonly JsNode[] | undefined;
  readonly members?: readonly JsNode[] | undefined;
  readonly modifiers?: readonly JsNode[] | undefined;
  readonly declarations?: readonly JsNode[] | undefined;
  readonly jsDoc?: readonly JsNode[] | undefined;
  readonly comment?: readonly JsNode[] | undefined;
  forEachChild(visit: (node: JsNode) => unknown): unknown;
  getSourceFile(): JsNode;
};

type KindName =
  | 'Identifier'
  | 'StringLiteral'
  | 'NoSubstitutionTemplateLiteral'
  | 'NumericLiteral'
  | 'TrueKeyword'
  | 'FalseKeyword'
  | 'ThisKeyword'
  | 'StaticKeyword'
  | 'EqualsToken'
  | 'PropertyAccessExpression'
  | 'CallExpression'
  | 'ParenthesizedExpression'
  | 'BinaryExpression'
  | 'ConditionalExpression'
  | 'VoidExpression'
  | 'FunctionDeclaration'
  | 'FunctionExpression'
  | 'ArrowFunction'
  | 'ClassDeclaration'
  | 'ClassExpression'
  | 'PropertyDeclaration'
  | 'VariableDeclaration'
  | 'VariableStatement'
  | 'ExpressionStatement'
  | 'ReturnStatement'
  | 'Block'
  | 'ObjectLiteralExpression'
  | 'PropertyAssignment'
  | 'ArrayLiteralExpression'
  | 'ObjectBindingPattern'
  | 'ImportDeclaration'
  | 'JsxOpeningElement'
  | 'JsxSelfClosingElement'
  | 'NamespaceImport'
  | 'ExportAssignment';

/** The values of TypeScript's `SyntaxKind` this reader tells nodes apart by. */
export type Kinds = Readonly<Record<KindName, number>>;

export type JsReading = {
  kinds: Kinds;
  /** The syntax tree of a file of the program, by its name; undefined when the program lacks it. */
  load(fileName: string): JsNode | undefined;
};

type Literal = string | number | boolean;

export type RuntimeProp = {
  name: string;
  validator?: Validator;
  required: boolean;
  default?: Literal;
  doc: string;
};

export type RuntimeComponent = { props: RuntimeProp[] };

/** How many declarations and re-exports are followed: deep enough for a package's own tree. */
export const JS_DEPTH = 16;

const REACT_WRAPPERS = new Set(['forwardRef', 'memo']);
const PROP_TYPES = 'prop-types';

export function eachUnder(node: JsNode, visit: (node: JsNode) => void): void {
  node.forEachChild((child) => {
    visit(child);
    eachUnder(child, visit);
    return undefined;
  });
}

const isNamed = (node: JsNode | undefined, kind: number, text: string): boolean =>
  node?.kind === kind && node.text === text;

/** The top-level expressions of a file: each statement's, and each variable's initializer. */
function topExpressions(file: JsNode, k: Kinds): JsNode[] {
  return (file.statements ?? []).flatMap((statement) => {
    if (statement.kind === k.ExpressionStatement) return statement.expression ?? [];
    if (statement.kind !== k.VariableStatement) return [];
    return (statement.declarationList?.declarations ?? []).flatMap((one) => one.initializer ?? []);
  });
}

/** `a = b = value`: its targets and the value; undefined for no assignment. */
function assigned(node: JsNode, k: Kinds): { targets: JsNode[]; value: JsNode } | undefined {
  const targets: JsNode[] = [];
  let value = node;
  while (value.kind === k.BinaryExpression && value.operatorToken?.kind === k.EqualsToken) {
    if (value.left === undefined || value.right === undefined) return undefined;
    targets.push(value.left);
    value = value.right;
  }
  return targets.length > 0 ? { targets, value } : undefined;
}

/** `require("<module>")`, or a call whose one argument is that `require`: the module's name. */
function requireOf(node: JsNode | undefined, k: Kinds): string | undefined {
  if (node?.kind !== k.CallExpression) return undefined;
  const args = node.arguments ?? [];
  if (isNamed(node.expression, k.Identifier, 'require')) {
    return args[0]?.kind === k.StringLiteral ? args[0].text : undefined;
  }
  return args.length === 1 ? requireOf(args[0], k) : undefined;
}

/** The top-level declaration of `name` in a file: a function, a class or a variable. */
function declarationOf(file: JsNode, name: string, k: Kinds): JsNode | undefined {
  for (const statement of file.statements ?? []) {
    const own = statement.kind === k.FunctionDeclaration || statement.kind === k.ClassDeclaration;
    if (own && statement.name?.text === name) return statement;
    const found = statement.declarationList?.declarations?.find((one) =>
      isNamed(one.name, k.Identifier, name),
    );
    if (found !== undefined) return found;
  }
  return undefined;
}

const isModuleExports = (node: JsNode | undefined, k: Kinds): boolean =>
  node?.kind === k.PropertyAccessExpression &&
  node.name?.text === 'exports' &&
  isNamed(node.expression, k.Identifier, 'module');

const isExports = (node: JsNode | undefined, k: Kinds): boolean =>
  isNamed(node, k.Identifier, 'exports') || isModuleExports(node, k);

/** `Object.defineProperty(exports, "<name>", { get … })`. */
const isDefined = (node: JsNode, k: Kinds): boolean =>
  node.kind === k.CallExpression &&
  node.expression?.kind === k.PropertyAccessExpression &&
  node.expression.name?.text === 'defineProperty' &&
  isNamed(node.expression.expression, k.Identifier, 'Object') &&
  isExports(node.arguments?.[0], k);

/** What `Object.defineProperty` gives: its `value`, or what its getter returns. */
function definedValue(call: JsNode, k: Kinds): JsNode | undefined {
  const fields = call.arguments?.[2]?.properties ?? [];
  const field = fields.find((one) => one.name?.text === 'value' || one.name?.text === 'get');
  if (field?.name?.text === 'value') return field.initializer;
  const body = field?.initializer?.body;
  if (body === undefined || body.kind !== k.Block) return body;
  return body.statements?.find((one) => one.kind === k.ReturnStatement)?.expression;
}

/** The value a CommonJS module exports as `name`; an export it first sets to `void 0` is read on. */
function exportOf(file: JsNode, name: string, k: Kinds): JsNode | undefined {
  for (const node of topExpressions(file, k)) {
    if (isDefined(node, k) && node.arguments?.[1]?.text === name) return definedValue(node, k);
    const assignment = assigned(node, k);
    if (assignment === undefined || assignment.value.kind === k.VoidExpression) continue;
    const exported = assignment.targets.some(
      (target) =>
        (target.kind === k.PropertyAccessExpression &&
          target.name?.text === name &&
          isExports(target.expression, k)) ||
        (name === 'default' && isModuleExports(target, k)),
    );
    if (exported) return assignment.value;
  }
  return undefined;
}

/** The file a relative module name of `file` names, as a bundler finds it. */
function moduleAt(file: JsNode, name: string, at: JsReading): JsNode | undefined {
  if (!name.startsWith('.')) return undefined;
  const path = posix.join(posix.dirname(file.fileName ?? ''), name);
  for (const candidate of [path, `${path}.js`, `${path}/index.js`]) {
    const found = at.load(candidate);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The callee's own name: `memo`, `React.memo`, `(0, _react.memo)`. */
function calleeName(node: JsNode | undefined, k: Kinds): string | undefined {
  let callee = node;
  while (callee?.kind === k.ParenthesizedExpression) callee = callee.expression;
  if (callee?.kind === k.BinaryExpression) callee = callee.right;
  if (callee?.kind === k.Identifier) return callee.text;
  return callee?.kind === k.PropertyAccessExpression ? callee.name?.text : undefined;
}

type Held = { component: JsNode; names: Set<string> };

/**
 * The function or class a declaration holds, through variables, `forwardRef`, `memo` and CommonJS
 * re-exports; `names` gathers the names it is held by in its own module.
 */
function held(node: JsNode, at: JsReading, names: Set<string>, depth: number): Held | undefined {
  if (depth > JS_DEPTH) return undefined;
  const k = at.kinds;
  const next = (to: JsNode | undefined, under = names): Held | undefined =>
    to === undefined ? undefined : held(to, at, under, depth + 1);
  switch (node.kind) {
    case k.FunctionDeclaration:
    case k.FunctionExpression:
    case k.ArrowFunction:
    case k.ClassDeclaration:
    case k.ClassExpression:
      if (node.name?.text !== undefined) names.add(node.name.text);
      return { component: node, names };
    case k.VariableDeclaration:
      if (node.name?.kind === k.Identifier && node.name.text !== undefined) {
        names.add(node.name.text);
      }
      return next(node.initializer);
    case k.ParenthesizedExpression:
    case k.ExportAssignment:
      return next(node.expression);
    case k.BinaryExpression:
      return next(assigned(node, k)?.value);
    case k.CallExpression:
      if (isDefined(node, k)) return next(definedValue(node, k));
      return REACT_WRAPPERS.has(calleeName(node.expression, k) ?? '')
        ? next(node.arguments?.[0])
        : undefined;
    case k.Identifier: {
      if (node.text === undefined) return undefined;
      names.add(node.text);
      return next(declarationOf(node.getSourceFile(), node.text, k));
    }
    case k.PropertyAccessExpression: {
      // `exports.<Name>` the checker names as the declaration: the assignment it is the target of.
      if (isExports(node.expression, k)) return next(node.parent);
      const file = node.getSourceFile();
      const holder = node.expression?.kind === k.Identifier ? node.expression.text : undefined;
      const binding = holder === undefined ? undefined : declarationOf(file, holder, k);
      const required = requireOf(binding?.initializer, k);
      const module = required === undefined ? undefined : moduleAt(file, required, at);
      const member = node.name?.text;
      if (module === undefined || member === undefined) return undefined;
      return next(exportOf(module, member, k), new Set());
    }
    default:
      return undefined;
  }
}

/** The names a module bound to what it imported or required from `prop-types`. */
function propTypesNames(file: JsNode, k: Kinds): Set<string> {
  const bound = new Set<string>();
  for (const statement of file.statements ?? []) {
    if (statement.kind === k.ImportDeclaration && statement.moduleSpecifier?.text === PROP_TYPES) {
      const clause = statement.importClause;
      if (clause?.name?.text !== undefined) bound.add(clause.name.text);
      const all = clause?.namedBindings;
      if (all?.kind === k.NamespaceImport && all.name?.text !== undefined) bound.add(all.name.text);
    }
    for (const one of statement.declarationList?.declarations ?? []) {
      if (one.name?.text !== undefined && requireOf(one.initializer, k) === PROP_TYPES) {
        bound.add(one.name.text);
      }
    }
  }
  return bound;
}

const OWN: Validator = { name: '', literals: [], members: [] };

/** A validator read off a bound name at any depth; a validator of the package's own is unnamed. */
function validatorOf(node: JsNode, bound: Set<string>, k: Kinds): Validator {
  const call = node.kind === k.CallExpression ? node : undefined;
  const member = call?.expression ?? node;
  let root = member.expression;
  while (root?.kind === k.PropertyAccessExpression) root = root.expression;
  const name = member.name?.text;
  const isMember = member.kind === k.PropertyAccessExpression && root?.kind === k.Identifier;
  if (!isMember || name === undefined || !bound.has(root?.text ?? '')) return OWN;
  const list = call?.arguments?.[0];
  const items = list?.kind === k.ArrayLiteralExpression ? (list.elements ?? []) : [];
  const literal = items.every((item) => item.kind === k.StringLiteral);
  return {
    name,
    literals: name === 'oneOf' && literal ? items.map((item) => item.text ?? '') : [],
    members: name === 'oneOfType' ? items.map((item) => validatorOf(item, bound, k)) : [],
  };
}

function literalOf(node: JsNode | undefined, k: Kinds): Literal | undefined {
  if (node === undefined) return undefined;
  switch (node.kind) {
    case k.StringLiteral:
    case k.NoSubstitutionTemplateLiteral:
      return node.text;
    case k.NumericLiteral:
      return Number(node.text);
    case k.TrueKeyword:
      return true;
    case k.FalseKeyword:
      return false;
    default:
      return undefined;
  }
}

/** The object a declaration assigns, read through a conditional to its branch that holds keys. */
function entriesOf(node: JsNode | undefined, k: Kinds): [string, JsNode][] {
  let value = node;
  while (value?.kind === k.ParenthesizedExpression) value = value.expression;
  if (value?.kind === k.ConditionalExpression) {
    value = [value.whenTrue, value.whenFalse].find(
      (branch) =>
        branch?.kind === k.ObjectLiteralExpression && (branch.properties ?? []).length > 0,
    );
  }
  if (value?.kind !== k.ObjectLiteralExpression) return [];
  return (value.properties ?? []).flatMap((property): [string, JsNode][] => {
    const key = property.name;
    const named = key?.kind === k.Identifier || key?.kind === k.StringLiteral;
    // A spread, a computed key or a shorthand is skipped.
    return property.kind === k.PropertyAssignment && named && key?.text !== undefined
      ? [[key.text, property]]
      : [];
  });
}

/** `<Component>.<member> = …` in the component's module, or a `static` member of its class. */
function declared(found: Held, member: string, k: Kinds): JsNode | undefined {
  const { component, names } = found;
  for (const node of topExpressions(component.getSourceFile(), k)) {
    const assignment = assigned(node, k);
    const named = assignment?.targets.some(
      (target) =>
        target.kind === k.PropertyAccessExpression &&
        target.name?.text === member &&
        target.expression?.kind === k.Identifier &&
        names.has(target.expression.text ?? ''),
    );
    if (named) return assignment?.value;
  }
  return component.members?.find(
    (one) =>
      one.kind === k.PropertyDeclaration &&
      one.name?.text === member &&
      (one.modifiers ?? []).some((modifier) => modifier.kind === k.StaticKeyword),
  )?.initializer;
}

type Read = { name: string; initial?: Literal };

/** The names a component reads off its props, in order, with a destructured literal default. */
function readNames(component: JsNode, k: Kinds): Read[] {
  const reads: Read[] = [];
  const isClass = component.kind === k.ClassDeclaration || component.kind === k.ClassExpression;
  const destructured = (pattern: JsNode): void => {
    for (const element of pattern.elements ?? []) {
      const name = (element.propertyName ?? element.name)?.text;
      if (element.dotDotDotToken !== undefined || name === undefined) continue;
      const initial = isClass ? undefined : literalOf(element.initializer, k);
      reads.push(initial === undefined ? { name } : { name, initial });
    }
  };
  const isThisProps = (node: JsNode | undefined): boolean =>
    node?.kind === k.PropertyAccessExpression &&
    node.name?.text === 'props' &&
    node.expression?.kind === k.ThisKeyword;
  const binding = component.parameters?.[0]?.name;
  if (!isClass && binding?.kind === k.ObjectBindingPattern) destructured(binding);
  const parameter = !isClass && binding?.kind === k.Identifier ? binding.text : undefined;
  eachUnder(component, (node) => {
    const read = node.kind === k.PropertyAccessExpression ? node.name?.text : undefined;
    const owner = node.expression;
    if (read !== undefined && parameter !== undefined && isNamed(owner, k.Identifier, parameter)) {
      reads.push({ name: read });
    }
    if (!isClass) return;
    if (read !== undefined && isThisProps(owner)) reads.push({ name: read });
    if (node.kind === k.VariableDeclaration && node.name?.kind === k.ObjectBindingPattern) {
      if (isThisProps(node.initializer)) destructured(node.name);
    }
  });
  return reads;
}

function docOf(property: JsNode): string {
  const parts = property.jsDoc?.at(-1)?.comment ?? [];
  return parts
    .map((part) => part.text ?? '')
    .join('')
    .trim();
}

/**
 * The component a declaration of a JavaScript module holds and the props it declares or reads;
 * undefined when it holds no function, class or call of `forwardRef`/`memo` with one.
 */
export function runtimeComponent(declaration: JsNode, at: JsReading): RuntimeComponent | undefined {
  const k = at.kinds;
  const found = held(declaration, at, new Set(), 0);
  if (found === undefined) return undefined;
  const bound = propTypesNames(found.component.getSourceFile(), k);
  const reads = readNames(found.component, k);
  const defaults = new Map(
    entriesOf(declared(found, 'defaultProps', k), k).map(([key, property]) => [
      key,
      literalOf(property.initializer, k),
    ]),
  );
  const initialOf = (name: string): Literal | undefined =>
    defaults.get(name) ?? reads.find((read) => read.name === name)?.initial;
  const props = new Map<string, RuntimeProp>();
  const add = (prop: RuntimeProp): void => {
    if (props.has(prop.name)) return;
    const initial = initialOf(prop.name);
    props.set(prop.name, initial === undefined ? prop : { ...prop, default: initial });
  };
  for (const [name, property] of entriesOf(declared(found, 'propTypes', k), k)) {
    const value = property.initializer;
    if (value === undefined) continue;
    const required = value.kind === k.PropertyAccessExpression && value.name?.text === 'isRequired';
    const validator = validatorOf((required && value.expression) || value, bound, k);
    add({ name, validator, required, doc: docOf(property) });
  }
  for (const { name } of reads) add({ name, required: false, doc: '' });
  return { props: [...props.values()] };
}
