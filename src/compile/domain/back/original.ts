// `originals/<Name>.<n>.html`: the source's template filled with an example's values, with the
// marks of W54. A second reading of the IR, apart from the view's: where the two disagree, the
// judge's step `original` says so.

import type { IrBinding, IrComponent, IrExpr, IrNode } from '../ir.ts';
import { childLists } from '../ir.ts';
import { fit } from '../selector.ts';
import { shownNothing } from './in-place.ts';
import type { Catalog } from './names.ts';
import { nestedTag } from './view.ts';

/** A part of an example whose value would be a guess: the example has no original. */
class NotCompared extends Error {}

/** A value the values file gives an open member; null is one not filled yet. */
export type Value = string | number | boolean | null;

export type Filled = {
  /** By the class member's name. */
  values: Record<string, unknown>;
  /** The root's tag when the selector leaves a choice. */
  tag: string | null;
  /** HTML passed in: the default slot's and each named slot's. */
  children: string;
  slots: Record<string, string>;
};

/** The original of one example, or null and why; `read`: the open members it needs values of. */
export type Original = { html: string | null; notCompared: string | null; read: string[] };

/** The reason of an example whose open members wait for their values. */
export const NOT_FILLED = 'open values not filled';

/** The example's own open members: the values given, and those read, in the order read. */
type Open = { given: Record<string, Value>; read: string[] };

type Env = {
  component: IrComponent;
  filled: Filled;
  locals: Record<string, unknown>;
  catalog: Catalog;
  /** Null inside a nested component: the values file names the example's own members only. */
  open: Open | null;
};

const VOID = new Set([
  'input',
  'img',
  'br',
  'hr',
  'area',
  'col',
  'embed',
  'source',
  'track',
  'wbr',
]);
/** The properties an element shows as an attribute. */
const REFLECTED: Record<string, string> = {
  id: 'id',
  tabIndex: 'tabindex',
  type: 'type',
  name: 'name',
  placeholder: 'placeholder',
  title: 'title',
  role: 'role',
  alt: 'alt',
};
const FLAGS = new Set([
  'disabled',
  'hidden',
  'checked',
  'required',
  'readOnly',
  'multiple',
  'selected',
]);

export const escapeText = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const attribute = (name: string, value: string): string =>
  ` ${name}="${escapeText(value).replaceAll('"', '&quot;')}"`;
const shown = (value: unknown): string =>
  value === null || value === undefined ? '' : String(value);

/** A prop's first value, from its text in the source. */
export function literal(text: string | null): unknown {
  if (text === null) return undefined;
  if (text === 'true' || text === 'false') return text === 'true';
  if (text === 'null') return null;
  return /^-?\d/.test(text) ? Number(text) : text.slice(1, -1);
}

function loose(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const empty = (value: unknown): boolean => value === null || value === undefined;
  if (empty(a) || empty(b)) return empty(a) && empty(b);
  return (typeof a === 'number' || typeof b === 'number') && Number(a) === Number(b);
}

/** Methods of a text, a number or a list that read it and change nothing: safe to call at rest. */
const PURE = new Set([
  'indexOf',
  'lastIndexOf',
  'includes',
  'startsWith',
  'endsWith',
  'toString',
  'toLowerCase',
  'toUpperCase',
  'trim',
  'slice',
  'substring',
  'charAt',
  'at',
  'join',
  'toFixed',
]);

/** An open member with no value at rest: the values file's, for the example's own component. */
function member(env: Env, name: string): unknown {
  if (env.open === null) throw new NotCompared(`open member ${name} of ${env.component.name}`);
  if (!env.open.read.includes(name)) env.open.read.push(name);
  return env.open.given[name] ?? undefined;
}

function binary(env: Env, expr: Extract<IrExpr, { kind: 'binary' }>): unknown {
  const left = value(env, expr.left);
  if (expr.op === '&&') return left ? value(env, expr.right) : left;
  if (expr.op === '||') return left ? left : value(env, expr.right);
  if (expr.op === '??') return left === null || left === undefined ? value(env, expr.right) : left;
  const right = value(env, expr.right);
  if (expr.op === '===') return left === right;
  if (expr.op === '!==') return left !== right;
  if (expr.op === '==') return loose(left, right);
  if (expr.op === '!=') return !loose(left, right);
  if (expr.op === '+')
    return typeof left === 'number' && typeof right === 'number'
      ? left + right
      : `${String(left)}${String(right)}`;
  const x = Number(left);
  const y = Number(right);
  if (expr.op === '-') return x - y;
  if (expr.op === '*') return x * y;
  if (expr.op === '/') return x / y;
  if (expr.op === '%') return x % y;
  if (expr.op === '<') return x < y;
  if (expr.op === '>') return x > y;
  if (expr.op === '<=') return x <= y;
  if (expr.op === '>=') return x >= y;
  throw new NotCompared(`the operator ${expr.op}`);
}

function call(env: Env, expr: Extract<IrExpr, { kind: 'call' }>): unknown {
  const callee = expr.callee;
  // An open member called with nothing (`_focused()`): its value in this example is what it gives.
  if (callee.kind === 'read' && callee.from === 'open' && expr.args.length === 0)
    return value(env, callee);
  if (callee.kind === 'member') {
    const object = value(env, callee.object);
    // The source drew at rest, so a call on a missing optional parent was a safe one (`a?.b()`).
    if (object === null || object === undefined) return undefined;
    const method = Reflect.get(Object(object), callee.name);
    const plain =
      typeof object === 'string' ||
      typeof object === 'number' ||
      typeof object === 'boolean' ||
      Array.isArray(object);
    if (plain && PURE.has(callee.name) && typeof method === 'function')
      return Reflect.apply(
        method,
        object,
        expr.args.map((arg) => value(env, arg)),
      );
  }
  throw new NotCompared('a call at rest');
}

function value(env: Env, expr: IrExpr): unknown {
  if (expr.kind === 'literal') return expr.value;
  if (expr.kind === 'read') {
    if (expr.from === 'local') return env.locals[expr.name];
    if (expr.from === 'event') return undefined;
    if (expr.from === 'tag') return env.filled.tag ?? env.component.host.tags[0] ?? 'div';
    if (expr.from === 'open') return expr.rest === undefined ? member(env, expr.name) : expr.rest;
    if (expr.name in env.filled.values) return env.filled.values[expr.name];
    return literal(env.component.props.find((prop) => prop.name === expr.name)?.initial ?? null);
  }
  if (expr.kind === 'member') {
    const object = value(env, expr.object);
    return object === null || object === undefined
      ? undefined
      : Reflect.get(Object(object), expr.name);
  }
  if (expr.kind === 'unary') {
    const arg = value(env, expr.arg);
    if (expr.op === '!') return !arg;
    return expr.op === '-' ? -Number(arg) : Number(arg);
  }
  if (expr.kind === 'conditional') return value(env, value(env, expr.test) ? expr.yes : expr.no);
  if (expr.kind === 'binary') return binary(env, expr);
  if (expr.kind === 'call') return call(env, expr);
  throw new NotCompared(`not read: ${expr.source.slice(0, 60)}`);
}

/** The open members an expression reads with no value at rest, and the parts not read. */
function opened(expr: IrExpr, into: string[] = []): string[] {
  if (expr.kind === 'read') {
    if (expr.from === 'open' && expr.rest === undefined) into.push(expr.name);
  } else if (expr.kind === 'unknown') into.push(expr.source);
  else if (expr.kind === 'member') opened(expr.object, into);
  else if (expr.kind === 'call') {
    opened(expr.callee, into);
    for (const arg of expr.args) opened(arg, into);
  } else if (expr.kind === 'unary') opened(expr.arg, into);
  else if (expr.kind === 'binary') {
    opened(expr.left, into);
    opened(expr.right, into);
  } else if (expr.kind === 'conditional') {
    opened(expr.test, into);
    opened(expr.yes, into);
    opened(expr.no, into);
  }
  return into;
}

/**
 * Rule 11: a binding of a class or an attribute whose every open read is listed with `look: false`
 * sets something no sheet of the component names, so the original does not draw it.
 */
function unseen(env: Env, binding: IrBinding): boolean {
  if (binding.name === '' || binding.target === 'style') return false;
  const names = opened(binding.value);
  return (
    names.length > 0 &&
    names.every((name) =>
      env.component.open.some(
        (entry) =>
          entry.name === name &&
          entry.readBy === binding.target &&
          entry.sets === binding.name &&
          !entry.look,
      ),
    )
  );
}

type Bound = { attributes: Record<string, string>; bound: IrBinding[] };
type Shown = { classes: string[]; attributes: [string, string][] };

/** The class names and the other attributes an element has at rest. */
function shownOn(env: Env, item: Bound, skip: (binding: IrBinding) => boolean): Shown {
  const classes = (item.attributes.class ?? '').split(/\s+/).filter(Boolean);
  const attributes: [string, string][] = Object.entries(item.attributes).filter(
    ([name]) => name !== 'class',
  );
  const styles: string[] = [];
  for (const binding of item.bound) {
    if (skip(binding) || unseen(env, binding)) continue;
    // A property that is no attribute (a directive's input, `value`) draws nothing in the markup.
    const name = binding.name;
    const drawn = FLAGS.has(name) || /^aria[A-Z]/.test(name) || REFLECTED[name] !== undefined;
    if (binding.target === 'property' && !drawn) continue;
    const bound = value(env, binding.value);
    if (binding.target === 'class') {
      if (binding.name === '') classes.push(...shown(bound).split(/\s+/).filter(Boolean));
      else if (bound) classes.push(binding.name);
    } else if (bound === null || bound === undefined) continue;
    else if (binding.target === 'attribute') attributes.push([binding.name, String(bound)]);
    else if (binding.target === 'style') styles.push(`${binding.name}: ${String(bound)}`);
    else if (FLAGS.has(name)) {
      if (bound) attributes.push([name.toLowerCase(), '']);
    } else if (/^aria[A-Z]/.test(name))
      attributes.push([`aria-${name.slice(4).toLowerCase()}`, String(bound)]);
    else attributes.push([REFLECTED[name] ?? name, String(bound)]);
  }
  if (styles.length > 0) attributes.push(['style', styles.join('; ')]);
  return { classes, attributes };
}

/** W53: an outside address has `#` in an original. */
const address = ([name, text]: [string, string]): [string, string] =>
  (name === 'href' || name === 'src') && /^(?:https?:)?\/\//.test(text)
    ? [name, '#']
    : [name, text];

function tagHtml(
  tag: string,
  classes: string[],
  attributes: [string, string][],
  inner: string,
): string {
  const own = attributes
    .filter(([name]) => !name.startsWith('on'))
    .map(address)
    .map(([name, text]) => attribute(name, text))
    .join('');
  const head = `<${tag}${classes.length > 0 ? attribute('class', classes.join(' ')) : ''}${own}>`;
  return VOID.has(tag) ? head : `${head}${inner}</${tag}>`;
}

function find(list: IrNode[], name: string): IrNode[] | undefined {
  for (const node of list) {
    if (node.kind === 'fragment' && node.name === name) return node.children;
    for (const children of childLists(node)) {
      const found = find(children, name);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/** A nested component: the values the source binds on it are its props, its children its slots'. */
function nestedHtml(
  env: Env,
  node: Extract<IrNode, { kind: 'component' }>,
  nested: IrComponent,
  mark: [string, string][],
): string {
  const values: Record<string, unknown> = {};
  const input = (source: string): string | undefined =>
    nested.props.find((prop) => prop.source === source)?.name;
  for (const [name, text] of Object.entries(node.attributes)) {
    const prop = input(name);
    if (prop !== undefined) values[prop] = text;
  }
  for (const binding of node.bound) {
    const prop = binding.target === 'property' ? input(binding.name) : undefined;
    if (prop !== undefined) values[prop] = value(env, binding.value);
  }
  const attributes = Object.fromEntries(
    Object.entries(node.attributes).filter(([name]) => input(name) === undefined),
  );
  const on = shownOn(
    env,
    { attributes, bound: node.bound },
    (binding) => binding.target === 'property',
  );
  const slots: Record<string, string> = {};
  const rest: IrNode[] = [];
  for (const child of node.children) {
    const slot =
      child.kind === 'element' || child.kind === 'component'
        ? nested.slots.find(
            (one) =>
              one.select !== null &&
              fit(
                one.select,
                child.tag,
                Object.keys(child.attributes),
                (child.attributes.class ?? '').split(/\s+/),
              ) > 0,
          )
        : undefined;
    if (slot?.name)
      slots[slot.name] = `${slots[slot.name] ?? ''}${nodes(env, [child], env.component.name)}`;
    else rest.push(child);
  }
  const filled: Filled = {
    values,
    tag: nestedTag(nested, node.tag),
    children: nodes(env, rest, env.component.name),
    slots,
  };
  return rootHtml(nested, filled, env.catalog, null, {
    classes: on.classes,
    attributes: [...on.attributes, ...mark],
  });
}

/** `mark` is the passing component's name, for the top elements it passes into another (W54). */
function nodes(env: Env, list: IrNode[], mark: string | null): string {
  return list
    .map((node): string => {
      if (node.kind === 'text') return escapeText(node.value);
      if (node.kind === 'value') return escapeText(shown(value(env, node.expr)));
      if (node.kind === 'slot') {
        const passed =
          node.name === null ? env.filled.children : (env.filled.slots[node.name] ?? '');
        return passed === '' ? nodes(env, node.fallback, mark) : passed;
      }
      if (node.kind === 'fragment') return '';
      if (node.kind === 'draw') {
        const fragment = find(env.component.template, node.fragment);
        if (fragment === undefined) throw new NotCompared(`no fragment ${node.fragment}`);
        return nodes(env, fragment, mark);
      }
      if (node.kind === 'unknown') throw new NotCompared(`not read: ${node.source.slice(0, 60)}`);
      if (node.kind === 'if') {
        const taken = node.branches.find(
          (branch) => branch.test === null || value(env, branch.test),
        );
        return taken === undefined ? '' : nodes(env, taken.children, mark);
      }
      if (node.kind === 'switch') {
        const on = value(env, node.on);
        const taken =
          node.cases.find((one) => one.test !== null && value(env, one.test) === on) ??
          node.cases.find((one) => one.test === null);
        return taken === undefined ? '' : nodes(env, taken.children, mark);
      }
      if (node.kind === 'for') {
        const of = value(env, node.of);
        const rows = Array.isArray(of) ? of : [];
        if (rows.length === 0) return nodes(env, node.empty, mark);
        return rows
          .map((row: unknown, index) => {
            const locals = {
              ...env.locals,
              [node.item]: row,
              $index: index,
              $count: rows.length,
              $first: index === 0,
              $last: index === rows.length - 1,
              $even: index % 2 === 0,
              $odd: index % 2 === 1,
            };
            return nodes({ ...env, locals }, node.children, mark);
          })
          .join('');
      }

      const slotMark: [string, string][] = mark === null ? [] : [['data-kv-slot', mark]];
      const nested = node.kind === 'component' ? env.catalog.component(node.name) : undefined;
      if (nested !== undefined && node.kind === 'component')
        return nestedHtml(env, node, nested, slotMark);
      const open = (binding: IrBinding): boolean =>
        binding.target === 'property' &&
        env.component.open.some(
          (entry) => entry.name === binding.name && entry.readBy === 'property',
        );
      const on = shownOn(env, node, open);
      const inner = nodes(env, node.children, null);
      return tagHtml(node.tag, on.classes, [...on.attributes, ...slotMark], inner);
    })
    .join('');
}

function rootHtml(
  component: IrComponent,
  filled: Filled,
  catalog: Catalog,
  open: Open | null,
  extra: Shown,
): string {
  const env: Env = { component, filled, locals: {}, catalog, open };
  const { attributes, bound } = component.host;
  const on = shownOn(env, { attributes, bound }, () => false);
  // A directive has no template: what stands inside its element is its content.
  const inner =
    component.origin.kind === 'directive' ? filled.children : nodes(env, component.template, null);
  const tag = filled.tag ?? component.host.tags[0] ?? 'div';
  const classes = [...component.host.classes, ...on.classes, ...extra.classes];
  const named = on.attributes.map(([name]) => name);
  // Only the example's own element: a part another draws is compared as it stands in it.
  const nothing =
    open === null
      ? null
      : shownNothing(component, catalog, { tag, classes, attributes: named, inner });
  if (nothing !== null) throw new NotCompared(nothing);
  return tagHtml(
    tag,
    classes,
    [...on.attributes, ...extra.attributes, ['data-kv-scope', component.name]],
    inner,
  );
}

/**
 * The original of one example of `component`. `given` holds the values file's values for this
 * example; an open member read with none, or with `null`, leaves the example without an original.
 */
export function originalOf(
  component: IrComponent,
  filled: Filled,
  catalog: Catalog,
  given: Record<string, Value>,
): Original {
  const open: Open = { given, read: [] };
  let html: string | null = null;
  let notCompared: string | null = null;
  try {
    html = rootHtml(component, filled, catalog, open, { classes: [], attributes: [] });
  } catch (error) {
    // A fragment that draws itself, or a call out of range, is this example's failure alone.
    if (error instanceof RangeError) notCompared = 'a part draws itself or a value is out of range';
    else if (error instanceof NotCompared) notCompared = error.message;
    else throw error;
  }
  const missing = open.read.some((name) => (given[name] ?? null) === null);
  if (missing) return { html: null, notCompared: NOT_FILLED, read: open.read };
  return { html, notCompared, read: open.read };
}
