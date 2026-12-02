// An IR component as `components/<Name>.tsx`: the source's elements in the source's order (W37),
// props, slots, `...rest` on the root, and each open member read from the behaviour file.

import type { IrBinding, IrComponent, IrExpr, IrListener, IrNode } from '../ir.ts';
import { childLists, placesOf } from '../ir.ts';
import { fit } from '../selector.ts';
import { refusedIn, TABLE_PARTS } from './in-place.ts';
import type { Measured } from './measured.ts';
import type { Catalog } from './names.ts';
import {
  eventName,
  IDENTIFIER,
  openMembers,
  propNames,
  reactAttribute,
  reactEvent,
  slotProp,
} from './names.ts';

type Emit = {
  component: IrComponent;
  props: Map<string, string>;
  events: Map<string, string>;
  open: Map<string, { called: boolean }>;
  catalog: Catalog;
  /** Names of the components the view draws. */
  draws: Set<string>;
  /** What the package's own render held on an element beyond the source: the root, or a node. */
  fact: (item: Bound) => Measured['nodes'][number] | undefined;
};

/** Before each class or attribute a fact gives. */
const MEASURED = "/* Measured in the package's own render. */";

const quote = (value: string): string => JSON.stringify(value);
const key = (name: string): string => (IDENTIFIER.test(name) ? name : quote(name));
const aside = (text: string): string =>
  text.replace(/\s+/g, ' ').replaceAll('*/', '* /').slice(0, 80);

/** An expression as a test: a literal is cast so the checker does not call the branch dead. */
const test = (emit: Emit, expr: IrExpr): string =>
  expr.kind === 'literal' ? `(${js(emit, expr)} as unknown)` : js(emit, expr);

function read(emit: Emit, expr: Extract<IrExpr, { kind: 'read' }>): string {
  if (expr.from === 'prop') return emit.props.get(expr.name) ?? 'undefined';
  if (expr.from === 'event') return emit.events.get(expr.name) ?? 'undefined';
  if (expr.from === 'local') return expr.name;
  if (expr.from === 'tag') {
    const tags = emit.component.host.tags;
    return tags.length === 1 ? quote(tags[0] ?? 'div') : 'tag';
  }
  return emit.open.has(expr.name)
    ? `self.${expr.name}`
    : `undefined /* open: ${aside(expr.name)} */`;
}

function call(emit: Emit, expr: Extract<IrExpr, { kind: 'call' }>): string {
  const args = expr.args.map((arg) => js(emit, arg));
  const callee = expr.callee;
  // `changed.emit(value)` calls the callback prop.
  if (
    callee.kind === 'member' &&
    callee.name === 'emit' &&
    callee.object.kind === 'read' &&
    callee.object.from === 'event'
  )
    return `${js(emit, callee.object)}?.(${args.join(', ')})`;
  if (callee.kind === 'read' && callee.from === 'open' && emit.open.has(callee.name))
    return `self.${callee.name}(${args.join(', ')})`;
  // A method keeps its receiver: `position.indexOf('below')` is called on `position`.
  if (callee.kind === 'member')
    return `send(${[js(emit, callee.object), quote(callee.name), ...args].join(', ')})`;
  return `call(${[js(emit, callee), ...args].join(', ')})`;
}

function js(emit: Emit, expr: IrExpr): string {
  if (expr.kind === 'literal') return JSON.stringify(expr.value);
  if (expr.kind === 'read') return read(emit, expr);
  if (expr.kind === 'member') return `get(${js(emit, expr.object)}, ${quote(expr.name)})`;
  if (expr.kind === 'call') return call(emit, expr);
  if (expr.kind === 'unary') {
    if (expr.op === '!') return `!${test(emit, expr.arg)}`;
    // `-x` is `0 - x`; `+x` is `1 * x`, a number as `Number(x)` is.
    return expr.op === '-'
      ? `math('-', 0, ${js(emit, expr.arg)})`
      : `math('*', 1, ${js(emit, expr.arg)})`;
  }
  if (expr.kind === 'binary') {
    const left = js(emit, expr.left);
    const right = js(emit, expr.right);
    if (expr.op === '&&' || expr.op === '||' || expr.op === '??')
      return `((${left} as unknown) ${expr.op} ${right})`;
    if (expr.op === '===' || expr.op === '!==')
      return `((${left} as unknown) ${expr.op} (${right} as unknown))`;
    if (expr.op === '==') return `loose(${left}, ${right})`;
    if (expr.op === '!=') return `!loose(${left}, ${right})`;
    if (expr.op === '+') return `add(${left}, ${right})`;
    return `math(${quote(expr.op)}, ${left}, ${right})`;
  }
  if (expr.kind === 'conditional')
    return `(${test(emit, expr.test)} ? ${js(emit, expr.yes)} : ${js(emit, expr.no)})`;
  return `undefined /* not read: ${aside(expr.source)} */`;
}

/**
 * Whether the front end left this binding open as an input of a directive it does not know: an
 * entry named `[name]`, which no member is.
 */
const directiveInput = (emit: Emit, binding: IrBinding): boolean =>
  binding.target === 'property' &&
  emit.component.open.some(
    (entry) => entry.name === `[${binding.name}]` && entry.readBy === 'property',
  );

type Bound = {
  tag: string;
  attributes: Record<string, string>;
  bound: IrBinding[];
  listeners: IrListener[];
};

/** The fields of an element's props object; `extra.classes` go after the element's own. */
function fields(
  emit: Emit,
  item: Bound,
  nested: IrComponent | undefined,
  extra: { classes: string[] },
): string[] {
  const out: string[] = [];
  const fact = emit.fact(item);
  const classes = [
    ...(item.attributes.class ? [quote(item.attributes.class)] : []),
    ...item.bound
      .filter((binding) => binding.target === 'class')
      .map((binding) =>
        binding.name === ''
          ? js(emit, binding.value)
          : `when(${js(emit, binding.value)}, ${quote(binding.name)})`,
      ),
    ...(fact?.classes ?? []).map((name) => `${MEASURED} ${quote(name)}`),
    ...extra.classes,
  ];
  if (classes.length > 0) out.push(`className: cx(${classes.join(', ')})`);

  const nestedProps = nested === undefined ? new Map<string, string>() : propNames(nested);
  const nestedProp = (source: string): string | undefined => {
    const prop = nested?.props.find((one) => one.source === source);
    return prop === undefined ? undefined : nestedProps.get(prop.name);
  };

  const attributes: string[] = [];
  for (const [name, value] of Object.entries(item.attributes)) {
    if (name === 'class') continue;
    const prop = nestedProp(name);
    if (prop !== undefined) out.push(`${key(prop)}: ${quote(value)}`);
    else attributes.push(`${key(reactAttribute(item.tag, name))}: ${quote(value)}`);
  }
  for (const binding of item.bound)
    if (binding.target === 'attribute')
      attributes.push(`${key(reactAttribute(item.tag, binding.name))}: ${js(emit, binding.value)}`);
  for (const [name, value] of Object.entries<string>(fact?.attributes ?? {}))
    attributes.push(`${MEASURED} ${key(reactAttribute(item.tag, name))}: ${quote(value)}`);
  if (attributes.length > 0) out.push(`...attrs({ ${attributes.join(', ')} })`);

  const properties: string[] = [];
  for (const binding of item.bound) {
    if (binding.target !== 'property') continue;
    const prop = nestedProp(binding.name);
    if (prop !== undefined) out.push(`${key(prop)}: ${js(emit, binding.value)}`);
    else if (!directiveInput(emit, binding))
      properties.push(`${key(binding.name)}: ${js(emit, binding.value)}`);
  }
  if (properties.length > 0) out.push(`...props(${quote(item.tag)}, { ${properties.join(', ')} })`);

  const style = item.bound.filter((binding) => binding.target === 'style' && binding.name !== '');
  if (style.length > 0) {
    const pairs = style.map((binding) => `${quote(binding.name)}: ${js(emit, binding.value)}`);
    out.push(`style: styles({ ${pairs.join(', ')} })`);
  }

  for (const listener of item.listeners) {
    const output = nested?.events.find((one) => one.source === listener.event);
    const handler = output === undefined ? reactEvent(listener.event) : eventName(output.source);
    if (handler !== null)
      out.push(`${handler}: ($event: unknown) => {\n      ${js(emit, listener.handler)};\n    }`);
  }
  return out;
}

/** Several children as one value. */
const group = (children: string[]): string =>
  children.length === 0
    ? 'null'
    : children.length === 1
      ? (children[0] ?? 'null')
      : `frag(null, ${children.join(', ')})`;

/** An element's call: its head, then its children one to a line. */
const called = (head: string, children: string[], pad: string): string =>
  children.length === 0
    ? `${head})`
    : `${head},\n${pad}  ${children.join(`,\n${pad}  `)},\n${pad})`;

/**
 * The tag a nested component's root is drawn with, as a prop: the one the template draws it with,
 * when its selector leaves a choice. The original reads the same rule (`nestedTag`).
 */
export const nestedTag = (nested: IrComponent, tag: string): string | null => {
  const tags = nested.host.tags;
  return tags.length === 0 || (tags.length > 1 && tags.includes(tag)) ? tag : null;
};

function forNode(
  emit: Emit,
  node: Extract<IrNode, { kind: 'for' }>,
  pad: string,
  parent: readonly string[],
): string {
  const inner = nodes(emit, node.children, `${pad}    `, parent);
  const body = inner.join(', ');
  // A name the template gives one of the loop's own values is set from that value.
  const named = Object.entries(node.named).map(([name, own]) => `const ${name} = ${own};`);
  const read = [body, ...named].join(' ');
  const locals = [
    ['$count', '$all.length'],
    ['$first', '$index === 0'],
    ['$last', '$index === $all.length - 1'],
    ['$even', '$index % 2 === 0'],
    ['$odd', '$index % 2 === 1'],
  ].filter(([name]) => read.includes(name ?? ''));
  const setup = [...locals.map(([name, value]) => `const ${name} = ${value};`), ...named].join(' ');
  const all = locals.length > 0 ? ', $all: unknown[]' : '';
  const row = `frag($index${inner.length > 0 ? `, ${body}` : ''})`;
  const params = `(${node.item}: unknown, $index: number${all}) =>`;
  const rows = `list(${js(emit, node.of)}).map(${params} {${setup ? ` ${setup}` : ''} return ${row}; })`;
  if (node.empty.length === 0) return rows;
  const empty = group(nodes(emit, node.empty, pad, parent));
  return `(list(${js(emit, node.of)}).length === 0 ? ${empty} : ${rows})`;
}

function nestedNode(
  emit: Emit,
  node: Extract<IrNode, { kind: 'component' }>,
  nested: IrComponent,
  pad: string,
): string {
  // What the source passes into a nested component goes to the slot whose selector takes it.
  emit.draws.add(node.name);
  const given = fields(emit, node, nested, { classes: [] });
  const tag = nestedTag(nested, node.tag);
  if (tag !== null) given.push(`tag: ${quote(tag)}`);
  const rest: IrNode[] = [];
  const named = new Map<string, IrNode[]>();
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
    if (slot?.name) named.set(slot.name, [...(named.get(slot.name) ?? []), child]);
    else rest.push(child);
  }
  // What it passes stands where the nested one draws it: no parent known here.
  for (const [slot, passed] of named)
    given.push(`${key(slotProp(slot))}: ${group(nodes(emit, passed, `${pad}  `, []))}`);
  const children = nodes(emit, rest, `${pad}  `, []);
  return called(`part(${node.name}, { ${given.join(', ')} }`, children, pad);
}

/**
 * The calls of a list of nodes; `parent` holds the tags their element may stand as. An element HTML
 * moves out of that parent is drawn `beside` a template there: always when every tag refuses it,
 * by the prop `tag` when some do.
 */
function nodes(emit: Emit, list: IrNode[], pad: string, parent: readonly string[]): string[] {
  return list.flatMap((node): string[] => {
    if (node.kind === 'text') return [quote(node.value)];
    if (node.kind === 'value') return [`text(${js(emit, node.expr)})`];
    // What a member holds is the node the class builds: drawn as it is.
    if (node.kind === 'outlet') return [`(${js(emit, node.expr)} as ReactNode)`];
    if (node.kind === 'slot') {
      const prop = node.name === null ? 'children' : slotProp(node.name);
      if (node.fallback.length === 0) return [prop];
      return [`(${prop} ?? ${group(nodes(emit, node.fallback, pad, parent))})`];
    }
    if (node.kind === 'draw') return [`$${node.fragment}()`];
    // A fragment is defined above the return; one without a name is drawn by the class, not here.
    if (node.kind === 'fragment') return [];
    if (node.kind === 'unknown') return [`null /* not read: ${aside(node.source)} */`];
    if (node.kind === 'if') {
      const closed = node.branches.some((branch) => branch.test === null);
      const chain = node.branches
        .map((branch) => {
          const drawn = group(nodes(emit, branch.children, `${pad}  `, parent));
          return branch.test === null ? drawn : `${test(emit, branch.test)} ? ${drawn} : `;
        })
        .join('');
      return [`(${chain}${closed ? '' : 'null'})`];
    }
    if (node.kind === 'switch') {
      const on = js(emit, node.on);
      const fallback = node.cases.find((one) => one.test === null);
      const chain = node.cases
        .filter((one) => one.test !== null)
        .map((one) => {
          const drawn = group(nodes(emit, one.children, `${pad}  `, parent));
          const value = js(emit, one.test ?? node.on);
          return `(${on} as unknown) === (${value} as unknown) ? ${drawn} : `;
        })
        .join('');
      const last =
        fallback === undefined ? 'null' : group(nodes(emit, fallback.children, `${pad}  `, parent));
      return [`(${chain}${last})`];
    }
    if (node.kind === 'for') return [forNode(emit, node, pad, parent)];

    const nested = node.kind === 'component' ? emit.catalog.component(node.name) : undefined;
    if (nested !== undefined && node.kind === 'component')
      return [nestedNode(emit, node, nested, pad)];
    const given = fields(emit, node, undefined, { classes: [] });
    const props = `${quote(node.tag)}, ${given.length === 0 ? 'null' : `{ ${given.join(', ')} }`}`;
    const refusing = parent.filter((one) => refusedIn(one, node.tag));
    const refused =
      refusing.length === parent.length ? 'true' : `${JSON.stringify(refusing)}.includes(tag)`;
    const head = refusing.length === 0 ? `el(${props}` : `beside(${refused}, ${props}`;
    return [called(head, nodes(emit, node.children, `${pad}  `, [node.tag]), pad)];
  });
}

/** Every named fragment of a template, wherever it stands. */
function fragments(list: IrNode[]): Extract<IrNode, { kind: 'fragment' }>[] {
  return list.flatMap((node) => [
    ...(node.kind === 'fragment' && node.name !== '' ? [node] : []),
    ...childLists(node).flatMap(fragments),
  ]);
}

const TYPES = {
  boolean: 'boolean',
  number: 'number',
  string: 'string',
  unknown: 'unknown',
} as const;
const HELPERS = [
  'el',
  'beside',
  'part',
  'frag',
  'cx',
  'when',
  'attrs',
  'props',
  'styles',
  'text',
  'get',
  'call',
  'send',
  'list',
  'add',
  'loose',
  'math',
];

export type View = { code: string; draws: string[] };

/** Whether a component takes what stands inside its element: a default slot, or a directive. */
export const takesChildren = (component: IrComponent): boolean =>
  component.slots.some((slot) => slot.name === null) || component.origin.kind === 'directive';

/**
 * The view of a component, named by its IR name; `sheets` are the style files it loads
 * (`Card.css`), `source` where it was compiled from, `measured` the facts of the package's own
 * render by place. The root's tag is the selector's own; a selector with several, or with none,
 * makes it the prop `tag`.
 */
export function viewOf(
  component: IrComponent,
  catalog: Catalog,
  sheets: string[],
  source: string,
  measured: Measured['nodes'],
): View {
  const name = component.name;
  const tags = component.host.tags;
  const root: Bound = {
    tag: tags[0] ?? 'div',
    attributes: component.host.attributes,
    bound: component.host.bound,
    listeners: component.host.listeners,
  };
  const places = new Map<object, number>([[root, 0], ...placesOf(component)]);
  const emit: Emit = {
    component,
    props: propNames(component),
    events: new Map(component.events.map((event) => [event.name, eventName(event.source)])),
    open: openMembers(component),
    catalog,
    draws: new Set(),
    fact: (item) => measured.find((fact) => fact.at === places.get(item)),
  };
  const slots = component.slots.flatMap((slot) =>
    slot.name === null ? [] : [slotProp(slot.name)],
  );

  const given = fields(emit, root, undefined, {
    classes: [...component.host.classes.map(quote), 'className'],
  });
  const defined = fragments(component.template).map(
    (fragment) =>
      `  const $${fragment.name} = (): ReactNode => ${group(nodes(emit, fragment.children, '    ', []))};`,
  );
  // A selector with no tag of its own stands as a block, or as the tag it is given: a table part too.
  const standsAs = tags.length === 0 ? ['div', ...TABLE_PARTS] : tags;
  // A directive has no template: what stands inside its element is its content.
  const children =
    component.origin.kind === 'directive'
      ? ['children']
      : nodes(emit, component.template, '    ', standsAs);

  const tagType = tags.length === 0 ? 'string' : tags.map(quote).join(' | ');
  const own = [
    ...component.props.map((prop) => `  ${emit.props.get(prop.name)}?: ${TYPES[prop.kind]};`),
    ...component.events.map(
      (event) => `  ${eventName(event.source)}?: (...args: unknown[]) => void;`,
    ),
    ...slots.map((slot) => `  ${slot}?: ReactNode;`),
    ...(tags.length === 1 ? [] : [`  tag?: ${tagType};`]),
    '  children?: ReactNode;',
  ];
  const taken = [
    ...component.props.map((prop) => emit.props.get(prop.name) ?? prop.name),
    ...component.events.map((event) => eventName(event.source)),
    ...slots,
    'children',
  ];
  const destructured = [
    ...component.props.map((prop) => {
      const local = emit.props.get(prop.name) ?? prop.name;
      return prop.initial === null ? local : `${local} = ${prop.initial}`;
    }),
    ...component.events.map((event) => eventName(event.source)),
    ...slots,
    ...(tags.length === 1 ? [] : [`tag = ${quote(tags[0] ?? 'div')}`]),
    'className',
    'children',
    '...rest',
  ];

  const tagValue = tags.length === 1 ? quote(tags[0] ?? 'div') : 'tag';
  const drawn = children.length > 0 ? `\n    ${children.join(',\n    ')},` : '';
  const body = [
    ...(emit.open.size > 0 ? [`  const self = use${name}(given);`] : []),
    ...defined,
    `  return el(\n    ${tagValue},\n    { ...rest, ${given.join(', ')} },${drawn}\n  );`,
  ].join('\n');
  // A helper call stands at the start, after a character no name holds, or after a spread's dots.
  const used = HELPERS.filter((helper) =>
    new RegExp(`(?:^|[^\\w.$]|\\.\\.\\.)${helper}\\(`).test(body),
  );
  const unusedChildren = !takesChildren(component) && !body.includes('children');

  const code = [
    `// Compiled from ${source.replace(/\s+/g, ' ')}. Written again on every run: change the source, or ${name}.behaviour.ts.`,
    "import type { HTMLAttributes, ReactNode } from 'react';",
    ...[...emit.draws].sort().map((drawnName) => `import { ${drawnName} } from './${drawnName}';`),
    ...(emit.open.size > 0 ? [`import { use${name} } from './${name}.behaviour';`] : []),
    `import { ${used.join(', ')} } from './compiled';`,
    ...sheets.map((sheet) => `import './${sheet}';`),
    '',
    `export interface ${name}Props extends Omit<HTMLAttributes<HTMLElement>, ${taken.map(quote).join(' | ')}> {`,
    ...own,
    '}',
    '',
    `export function ${name}(given: ${name}Props) {`,
    `  const { ${destructured.join(', ')} } = given;`,
    ...(unusedChildren ? ['  void children;'] : []),
    body,
    '}',
    '',
  ].join('\n');
  return { code, draws: [...emit.draws].sort() };
}
