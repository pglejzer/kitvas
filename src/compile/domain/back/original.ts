// `originals/<Name>.<n>.html`: the source's template filled with an example's values, with the
// marks of W54. A second reading of the IR, apart from the view's: where the two disagree, the
// judge's step `original` says so.

import { MODEL } from '../form-model.ts';
import type { IrBinding, IrComponent, IrExpr, IrNode } from '../ir.ts';
import { CONTEXT, OPEN_PROP } from '../ir.ts';
import { fragmentNamed, placesOf } from '../ir-walk.ts';
import { fit } from '../selector.ts';
import { NeverCompared, NotCompared, type Open, type Scope, valueAtRest } from './at-rest.ts';
import { held, inTemplate, refusedIn, shownNothing } from './in-place.ts';
import { attributeValue, type Catalog } from './names.ts';
import { nestedTag } from './view/nodes.ts';

export type Filled = {
  /** By the class member's name. */
  values: Record<string, unknown>;
  /** The root's tag when the selector leaves a choice. */
  tag: string | null;
  /** HTML passed in: the default slot's and each named slot's. */
  children: string;
  slots: Record<string, string>;
};

/**
 * The original of one example, or null and why; `read`: the open members it needs values of;
 * `places`: the tag of the element each place of the default slot that drew the example's content
 * stands in, `''` where that is not known.
 */
export type Original = {
  html: string | null;
  notCompared: string | null;
  read: string[];
  places: string[];
};

/** The reason of an example whose open members wait for their values. */
export const NOT_FILLED = 'open values not filled';

/**
 * `parent`: the tag of the element the nodes stand in, null where another component puts them;
 * `places`: where the example's own component draws its default slot, null in a nested one;
 * `trace`: the place of each node of the example's own component in a traced drawing, null in
 * another drawing and in a nested one; `item`: the index of the row the nodes are drawn for in
 * their innermost loop, null outside a loop and in a fragment, which the copy draws apart from it.
 */
type Env = Scope & {
  filled: Filled;
  catalog: Catalog;
  parent: string | null;
  places: string[] | null;
  trace: ReadonlyMap<IrNode, number> | null;
  item: number | null;
};

/** The attribute on a component's own root, in an original and in a mount; its value is the name. */
export const SCOPE_MARK = 'data-kv-scope';

/**
 * The attribute on each element of a traced drawing that a node of the example's own component
 * draws; its value is the node's place (`placesOf`). In memory only: no kit file holds it.
 */
export const PLACE_MARK = 'data-kv-at';

/** Beside the place, on an element a loop draws: its row's index in the innermost loop. */
export const ITEM_MARK = 'data-kv-item';

/** The elements that have no closing tag. */
export const VOID = new Set([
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
export const REFLECTED: Record<string, string> = {
  id: 'id',
  htmlFor: 'for',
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

/** The open members an expression reads with no value at rest, and the parts not read. */
function opened(expr: IrExpr, into: string[] = []): string[] {
  if (expr.kind === 'read') {
    if (expr.from === 'open' && expr.rest === undefined) into.push(expr.name);
  } else if (expr.kind === 'unknown') into.push(expr.source);
  else if (expr.kind === 'member') opened(expr.object, into);
  else if (expr.kind === 'index') {
    opened(expr.object, into);
    opened(expr.key, into);
  } else if (expr.kind === 'math') for (const arg of expr.args) opened(arg, into);
  else if (expr.kind === 'sequence') for (const step of expr.steps) opened(step, into);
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
  } else if (expr.kind === 'object')
    for (const value of [...(expr.spreads ?? []), ...Object.values(expr.entries ?? {})])
      opened(value, into);
  else if (expr.kind === 'array') for (const { value } of expr.items) opened(value, into);
  return into;
}

/**
 * Rule 11: a binding of a class or an attribute whose every open read is listed with `look: false`
 * sets something no sheet of the component names, so the original asks no value for it.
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

/**
 * What a binding of rule 11 is at rest by the values the file already gives; undefined when they
 * do not give it: it changes no look, so it never costs the example its original.
 */
function known(env: Env, binding: IrBinding): unknown {
  const open = env.open;
  const given = (name: string): boolean => open !== null && Object.hasOwn(open.given, name);
  if (open === null || !opened(binding.value).every(given)) return undefined;
  try {
    // On a record of its own: what it reads asks nothing of the values file.
    const apart = { ...open, read: [] };
    return valueAtRest({ ...env, open: apart }, binding.value);
  } catch (error) {
    if (error instanceof NotCompared || error instanceof RangeError) return undefined;
    throw error;
  }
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
    if (skip(binding)) continue;
    // A property that is no attribute (a directive's input, `value`) draws nothing in the markup.
    const name = binding.name;
    const drawn = FLAGS.has(name) || /^aria[A-Z]/.test(name) || REFLECTED[name] !== undefined;
    if (binding.target === 'property' && !drawn) continue;
    const bound = unseen(env, binding) ? known(env, binding) : valueAtRest(env, binding.value);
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
  // A name a page cannot hold as it is (`(press)`, `two words`) is no attribute of it.
  const own = attributes
    .filter(([name]) => !name.startsWith('on') && /^[\w:.-]+$/.test(name))
    .map(address)
    .map(([name, text]) => attribute(name, text))
    .join('');
  const head = `<${tag}${classes.length > 0 ? attribute('class', classes.join(' ')) : ''}${own}>`;
  return VOID.has(tag) ? head : `${head}${inner}</${tag}>`;
}

/** A nested component: the values the source binds on it are its props, its children its slots'. */
function nestedHtml(
  env: Env,
  node: Extract<IrNode, { kind: 'component' }>,
  nested: IrComponent,
  mark: [string, string][],
): string {
  const values: Record<string, unknown> = {};
  const input = (source: string) => nested.props.find((prop) => prop.source === source);
  for (const [name, text] of Object.entries(node.attributes)) {
    const prop = input(name);
    if (prop !== undefined) values[prop.name] = attributeValue(prop, text);
  }
  for (const binding of node.bound) {
    // A form's value is written once the nested one is drawn: its drawing at rest reads none.
    if (binding.name === MODEL) continue;
    const prop = binding.target === 'property' ? input(binding.name) : undefined;
    if (prop !== undefined) values[prop.name] = valueAtRest(env, binding.value);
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
  // What it passes stands where the nested one puts it.
  const passing: Env = { ...env, parent: null };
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
      slots[slot.name] = `${slots[slot.name] ?? ''}${nodes(passing, [child], env.component.name)}`;
    else rest.push(child);
  }
  const filled: Filled = {
    values,
    tag: nestedTag(nested, node.tag),
    children: nodes(passing, rest, env.component.name),
    slots,
  };
  return rootHtml(
    nested,
    filled,
    env.catalog,
    null,
    null,
    { classes: on.classes, attributes: [...on.attributes, ...mark] },
    null,
  );
}

/**
 * What the default slot passes, where it stands: in the example's own component, its text inside
 * the parts its parent holds text in, the parent kept in `places`.
 */
function slotted(env: Env, passed: string): string {
  if (env.places === null) return passed;
  env.places.push(env.parent ?? '');
  return held(env.parent ?? '', passed);
}

/** `mark` is the passing component's name, for the top elements it passes into another (W54). */
function nodes(env: Env, list: IrNode[], mark: string | null): string {
  return list
    .map((node): string => {
      if (node.kind === 'text') return escapeText(node.value);
      if (node.kind === 'value') return escapeText(shown(valueAtRest(env, node.expr)));
      // A template its user gives, or one shown elsewhere once open, is none at rest. Any other node
      // a member holds is built by the class, a directive's views by the directive's: no value of
      // the values file draws them.
      if (node.kind === 'outlet' || node.kind === 'views') {
        if (node.kind === 'views' && node.elsewhere !== undefined) return '';
        if (node.kind === 'outlet' && node.expr.kind === 'read' && node.expr.from === 'slot')
          return '';
        throw new NeverCompared('content the class builds');
      }
      if (node.kind === 'slot') {
        const passed =
          node.name === null ? env.filled.children : (env.filled.slots[node.name] ?? '');
        if (passed === '') return nodes(env, node.fallback, mark);
        return node.name === null ? slotted(env, passed) : passed;
      }
      if (node.kind === 'fragment') return '';
      if (node.kind === 'draw') {
        const fragment = fragmentNamed(env.component.template, node.fragment);
        if (fragment === undefined) throw new NotCompared(`no fragment ${node.fragment}`);
        // One that draws itself reads the context this outlet calls it with.
        const locals =
          node.context === undefined
            ? env.locals
            : { ...env.locals, [CONTEXT]: valueAtRest(env, node.context) };
        return nodes({ ...env, locals, item: null }, fragment, mark);
      }
      if (node.kind === 'unknown') throw new NotCompared(`not read: ${node.source.slice(0, 60)}`);
      if (node.kind === 'if') {
        const taken = node.branches.find(
          (branch) => branch.test === null || valueAtRest(env, branch.test),
        );
        return taken === undefined ? '' : nodes(env, taken.children, mark);
      }
      if (node.kind === 'switch') {
        const on = valueAtRest(env, node.on);
        const taken =
          node.cases.find((one) => one.test !== null && valueAtRest(env, one.test) === on) ??
          node.cases.find((one) => one.test === null);
        return taken === undefined ? '' : nodes(env, taken.children, mark);
      }
      if (node.kind === 'for') {
        const of = valueAtRest(env, node.of);
        const rows = Array.isArray(of) ? of : [];
        if (rows.length === 0) return nodes(env, node.empty, mark);
        return rows
          .map((row: unknown, index) => {
            const own: Record<string, unknown> = {
              $index: index,
              $count: rows.length,
              $first: index === 0,
              $last: index === rows.length - 1,
              $even: index % 2 === 0,
              $odd: index % 2 === 1,
            };
            const named = Object.entries(node.named).map(([name, value]) => [name, own[value]]);
            const locals = {
              ...env.locals,
              [node.item]: row,
              ...own,
              ...Object.fromEntries(named),
            };
            return nodes({ ...env, locals, item: index }, node.children, mark);
          })
          .join('');
      }

      const marks: [string, string][] = mark === null ? [] : [['data-kv-slot', mark]];
      const at = env.trace?.get(node);
      if (at !== undefined) marks.push([PLACE_MARK, String(at)]);
      if (at !== undefined && env.item !== null) marks.push([ITEM_MARK, String(env.item)]);
      const nested = node.kind === 'component' ? env.catalog.component(node.name) : undefined;
      if (nested !== undefined && node.kind === 'component')
        return nestedHtml(env, node, nested, marks);
      // An input of a directive on the element is listed as `[name]`.
      const open = (binding: IrBinding): boolean =>
        binding.target === 'property' &&
        env.component.open.some(
          (entry) => entry.name === `[${binding.name}]` && entry.readBy === 'property',
        );
      const on = shownOn(env, node, open);
      const inner = nodes({ ...env, parent: node.tag }, node.children, null);
      const html = tagHtml(node.tag, on.classes, [...on.attributes, ...marks], inner);
      // An element HTML moves out of the table part it stands in stands there in a template.
      return env.parent !== null && refusedIn(env.parent, node.tag) ? inTemplate(html) : html;
    })
    .join('');
}

/** The parts an opened component draws, the first element carrying the mark. */
function openedHtml(component: IrComponent, inner: string): string {
  const head = /^<[^\s/>]+/.exec(inner)?.[0];
  if (head === undefined) throw new NotCompared('it draws nothing when opened');
  return `${head}${attribute(SCOPE_MARK, component.name)}${inner.slice(head.length)}`;
}

/**
 * `places` collects where the example's own component draws its default slot, and `trace` gives
 * the place of each of its nodes in a traced drawing; null in another component. Opened, a
 * component a trigger opens draws its parts where the trigger puts them, and its own element stays
 * out: the package's sheet may hide it where it stands. One whose element the package never draws
 * (`stand.alone`) is its parts in every state.
 */
function rootHtml(
  component: IrComponent,
  filled: Filled,
  catalog: Catalog,
  open: Open | null,
  places: string[] | null,
  extra: Shown,
  trace: ReadonlyMap<IrNode, number> | null,
): string {
  const tag = filled.tag ?? component.host.tags[0] ?? 'div';
  const env: Env = {
    component,
    filled,
    locals: {},
    catalog,
    open,
    parent: tag,
    places,
    trace,
    item: null,
  };
  const { attributes, bound } = component.host;
  const on = shownOn(env, { attributes, bound }, () => false);
  // A directive has no template: what stands inside its element is its content.
  const inner =
    component.origin.kind === 'directive'
      ? slotted(env, filled.children)
      : nodes(env, component.template, null);
  const opened = component.stand.trigger && filled.values[OPEN_PROP] === true;
  if (opened || component.stand.alone) return openedHtml(component, inner);
  const classes = [...component.host.classes, ...on.classes, ...extra.classes];
  // Only the example's own element: a part another draws is compared as it stands in it.
  const nothing =
    open === null
      ? null
      : shownNothing(component, catalog, { tag, classes, attributes: on.attributes, inner });
  if (nothing !== null) throw new NotCompared(nothing);
  return tagHtml(
    tag,
    classes,
    [...on.attributes, ...extra.attributes, [SCOPE_MARK, component.name]],
    inner,
  );
}

/**
 * The original of one example of `component`. `given` holds the values file's entries for this
 * example; an open member read with none leaves the example without an original. A part no entry
 * can make readable gives its own reason and asks for no value. A `traced` drawing marks the place
 * of each element a node of the component draws.
 */
export function originalOf(
  component: IrComponent,
  filled: Filled,
  catalog: Catalog,
  given: Record<string, unknown>,
  traced: boolean,
): Original {
  const open: Open = { given, read: [] };
  const places: string[] = [];
  const trace = traced ? placesOf(component) : null;
  const root: Shown = { classes: [], attributes: traced ? [[PLACE_MARK, '0']] : [] };
  let html: string | null = null;
  let notCompared: string | null = null;
  try {
    html = rootHtml(component, filled, catalog, open, places, root, trace);
  } catch (error) {
    // A fragment that draws itself, or a call out of range, is this example's failure alone.
    if (error instanceof RangeError) notCompared = 'a part draws itself or a value is out of range';
    else if (error instanceof NeverCompared)
      return { html: null, notCompared: error.message, read: [], places };
    else if (error instanceof NotCompared) notCompared = error.message;
    else throw error;
  }
  const missing = open.read.some((name) => !Object.hasOwn(given, name));
  if (missing) return { html: null, notCompared: NOT_FILLED, read: open.read, places };
  return { html, notCompared, read: open.read, places };
}
