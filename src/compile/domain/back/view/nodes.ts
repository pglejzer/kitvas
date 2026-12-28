// The calls a component's view makes for its template nodes (`view.ts` writes the file around
// them): text, values, slots, tests, switches, loops, elements and nested components. A node's
// calls are written together here because each kind draws its children through the others.

import { CONTEXT, type IrComponent, type IrNode } from '../../ir.ts';
import { childLists, drawnFragments, partRefs } from '../../ir-walk.ts';
import { fit } from '../../selector.ts';
import { MADE, makesClass } from '../carried/carried.ts';
import { refusedIn } from '../in-place.ts';
import { each, slotProp } from '../names.ts';
import { chosenOption, fields, handed } from '../view-fields.ts';
import {
  AROUND,
  aside,
  type Emit,
  heldOf,
  js,
  key,
  madeOf,
  opens,
  PARENT,
  quote,
  test,
} from '../view-script.ts';

/** Several children as one value. */
export const group = (children: string[]): string =>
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

/**
 * The names a loop's template gives the elements each of its turns draws: none of a test or of a
 * loop inside it.
 */
const loopNames = (list: IrNode[]): string[] =>
  list.flatMap((node) =>
    node.kind === 'element' || node.kind === 'component'
      ? [
          ...(node.ref === undefined ? [] : [node.ref]),
          ...Object.keys(node.reads ?? {}),
          ...loopNames(node.children),
        ]
      : [],
  );

/** Every named fragment of a list, wherever it stands but in a loop: its turns define their own. */
const fragments = (list: IrNode[]): Extract<IrNode, { kind: 'fragment' }>[] =>
  list.flatMap((node) => [
    ...(node.kind === 'fragment' && node.name !== '' ? [node] : []),
    ...(node.kind === 'for' ? [node.empty] : childLists(node)).flatMap(fragments),
  ]);

/**
 * The function of each fragment of `list` (`fragments`), defined where the list is drawn: it reads
 * what stands there, as a loop's item. A fragment nothing draws by name or reads as a value (one
 * drawn in place with a context) gets none. One that draws itself, or that the class keeps, takes the
 * context each of its outlets calls it with; the class the copy makes finds it (`fragmentOf`).
 */
export function defined(emit: Emit, list: IrNode[]): string[] {
  const byName = drawnFragments(emit.component.template);
  return fragments(list)
    .filter(({ name }) => byName.has(name))
    .map((fragment) => {
      const drawn = group(nodes(emit, fragment.children, '    ', []));
      const local = `const $${fragment.name}`;
      if (!drawn.includes(CONTEXT)) return `${local} = (): ReactNode => ${drawn};`;
      const draws = `(${CONTEXT}?: unknown): ReactNode => ${drawn}`;
      if (!makesClass(emit.component)) return `${local} = ${draws};`;
      // Its type is written, as one that draws itself names itself in its own value.
      const type = `(${CONTEXT}?: unknown) => ReactNode`;
      return `${local}: ${type} = fragmentOf(${MADE}, ${quote(fragment.name)}, ${draws});`;
    });
}

/**
 * The call of a node that is given, or binds to an input of a directive on it, the instance of a part
 * by the name the template gives that part: drawn once the part stands (`awaited`), as the framework
 * makes the whole view before it binds. In a loop, a name of its own turn is read as before; the part
 * drawn in place of the host (`emit.host`) is the copy's own element, which never waits.
 */
function waiting(emit: Emit, node: IrNode, calls: string[]): string[] {
  if (node.kind !== 'element' && node.kind !== 'component') return calls;
  if (node === emit.host || !makesClass(emit.component)) return calls;
  const given = [
    ...(node.kind === 'component'
      ? node.bound.flatMap((one) => (one.target === 'property' ? [one.value] : []))
      : []),
    ...Object.values(node.directives ?? {}).flatMap((inputs) => Object.values(inputs)),
  ];
  const read = new Set<string>();
  for (const expr of given)
    each(expr, (inner) => {
      if (inner.kind === 'read' && inner.from === 'open') read.add(inner.name);
    });
  const names = [...new Set(partRefs(emit.component.template))].filter(
    (name) => read.has(name) && !emit.looped.has(name),
  );
  if (names.length === 0) return calls;
  const values = names.map((name) => `named(${MADE}, ${quote(name)}, 0)`).join(', ');
  return [`awaited(${MADE}, [${values}], ${group(calls)})`];
}

function forNode(
  emit: Emit,
  node: Extract<IrNode, { kind: 'for' }>,
  pad: string,
  parent: readonly string[],
): string {
  // A copy that carries its class reads such a name, inside the loop, at that turn of the loop.
  const names = makesClass(emit.component) ? loopNames(node.children) : [];
  const looped = new Map(
    names.map((name) => [name, `named(${MADE}, ${quote(name)}, $index)`] as const),
  );
  const turn = { ...emit, looped };
  const inner = nodes(turn, node.children, `${pad}    `, parent);
  const body = inner.join(', ');
  // A name the template gives one of the loop's own values is set from that value.
  const named = [
    ...Object.entries(node.named).map(([name, own]) => `const ${name} = ${own};`),
    ...defined(turn, node.children),
  ];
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
  if (emit.hands.has(node.name)) given.push(`${PARENT}: ${quote(emit.component.name)}`);
  const rest: IrNode[] = [];
  const named = new Map<string, IrNode[]>();
  const takenBy = (one: IrNode): string | null | undefined =>
    one.kind === 'fragment' && one.name !== ''
      ? nested.slots.find((slot) => slot.template === one.name)?.name
      : undefined;
  for (const child of node.children) {
    if (child.kind === 'if') {
      // A named template inside a condition goes to its slot in the same condition.
      const names = new Set(child.branches.flatMap((one) => one.children.map(takenBy)));
      for (const name of names) {
        if (!name) continue;
        const branches = child.branches.map((one) => ({
          test: one.test,
          children: one.children.flatMap((inner) =>
            inner.kind === 'fragment' && takenBy(inner) === name ? inner.children : [],
          ),
        }));
        named.set(name, [...(named.get(name) ?? []), { kind: 'if', branches }]);
      }
      const left = child.branches.map((one) => ({
        test: one.test,
        children: one.children.filter((inner) => !takenBy(inner)),
      }));
      if (names.size === 0 || left.some((one) => one.children.length > 0))
        rest.push({ kind: 'if', branches: left });
      continue;
    }
    // A named template written inside it goes to the slot that takes a template by that name.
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
        : child.kind === 'fragment' && child.name !== ''
          ? nested.slots.find((one) => one.template === child.name)
          : undefined;
    const passed = child.kind === 'fragment' ? child.children : [child];
    if (slot?.name) named.set(slot.name, [...(named.get(slot.name) ?? []), ...passed]);
    else rest.push(child);
  }
  // What it passes stands where the nested one draws it: no parent known here.
  const inside = { ...emit, inPart: true };
  for (const [slot, passed] of named)
    given.push(`${key(slotProp(slot))}: ${group(nodes(inside, passed, `${pad}  `, []))}`);
  const children = nodes(inside, rest, `${pad}  `, []);
  return called(`part(${node.name}, { ${given.join(', ')} }`, children, pad);
}

/** Whether a node is text: a written one, or a value written into it. */
const isText = (node: IrNode | undefined): boolean =>
  node?.kind === 'text' || node?.kind === 'value';

/**
 * The calls of a list of nodes; `parent` holds the tags their element may stand as. Texts and
 * values that stand together are one text, as the source writes them. The node the package's code
 * moves once open stands at its place only while shut (`emit.moved`).
 */
export function nodes(
  emit: Emit,
  list: IrNode[],
  pad: string,
  parent: readonly string[],
): string[] {
  return list.flatMap((node, at) => {
    if (isText(node)) {
      if (isText(list[at - 1])) return [];
      const end = list.findIndex((one, index) => index > at && !isText(one));
      const run = list.slice(at, end === -1 ? undefined : end);
      return [run.flatMap((one) => nodeOf(emit, one, pad, parent)).join(' + ')];
    }
    const drawn = waiting(emit, node, nodeOf(emit, node, pad, parent));
    return node === emit.moved?.node ? [`(${opens(emit)} ? null : ${group(drawn)})`] : drawn;
  });
}

/**
 * The calls of one node; an element HTML moves out of its parent (`parent`) is drawn `beside` a
 * template there: always when every tag refuses it, by the prop `tag` when some do.
 */
function nodeOf(emit: Emit, node: IrNode, pad: string, parent: readonly string[]): string[] {
  if (node.kind === 'text') return [quote(node.value)];
  if (node.kind === 'value') return [`text(${js(emit, node.expr)})`];
  if (node.kind === 'outlet') return [heldOf(emit, node.expr, node.context)];
  if (node.kind === 'slot') {
    const all = node.name === null ? 'children' : slotProp(node.name);
    // In a view made for each item of a list, the part of the content at that item's place.
    const given = node.each === undefined ? all : `contentAt(${all}, ${node.each}, $at)`;
    // What a slot of a copy that carries its class draws is its content: its queries look there.
    const prop = makesClass(emit.component) ? `projected(${MADE}, ${given})` : given;
    // Its outlet draws there what the outlet's directive draws, and until then its content.
    const outlet = emit.component.slots.some((slot) => slot.name === null && slot.outlet === true);
    if (all === given && node.name === null && outlet && makesClass(emit.component))
      return [`outlet(${MADE}, ${prop})`];
    if (node.fallback.length === 0) return [prop];
    return [`(${prop} ?? ${group(nodes(emit, node.fallback, pad, parent))})`];
  }
  if (node.kind === 'draw')
    return [`$${node.fragment}(${node.context === undefined ? '' : js(emit, node.context)})`];
  // A fragment is defined apart (`defined`); one without a name is drawn by the class, not here.
  if (node.kind === 'fragment') return [];
  if (node.kind === 'unknown') return [`null /* not read: ${aside(node.source)} */`];
  if (node.kind === 'views') {
    // A directive whose class no carried file holds draws nothing.
    if (emit.component.carried === undefined) return ['null'];
    // One shown elsewhere stands in no element known here.
    const into = node.elsewhere === undefined ? parent : [];
    const drawn = group(nodes(emit, node.children, `${pad}  `, into));
    const at = drawn.includes(`${node.given}, $at)`) ? ', $at: number' : '';
    const given = drawn.includes(node.given) ? `${node.given}: unknown${at}` : '';
    if (node.elsewhere !== undefined) {
      const { beside, listeners, reads } = node.elsewhere;
      const directives = { [node.directive]: node.inputs, ...beside };
      const [bound, heard] = handed(emit, directives, listeners, () => []);
      const names = JSON.stringify(reads);
      return [
        `elsewhere($carried, ${madeOf(emit)}, ${bound}, ${heard}, ${names}, (${given}) => ${drawn})`,
      ];
    }
    const inputs = Object.entries(node.inputs).map(
      ([name, expr]) => `${key(name)}: ${js(emit, expr)}`,
    );
    const read = `{ ${inputs.join(', ')} }`;
    // A template that calls what its context holds is given functions to call, not to draw; one it
    // is handed of its component's own (`fragments`) draws.
    const calls = node.fragments.length === 0 && drawn.includes(`send(${node.given}, `);
    const last = calls ? ', true' : '';
    return [`drawnBy($carried, ${quote(node.directive)}, ${read}, (${given}) => ${drawn}${last})`];
  }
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
  const chosen = node.tag === 'select' ? chosenOption(node.children) : undefined;
  if (chosen !== undefined) given.push(`defaultValue: ${quote(chosen)}`);
  const props = `${quote(node.tag)}, ${given.length === 0 ? 'null' : `{ ${given.join(', ')} }`}`;
  const refusing = parent.filter((one) => refusedIn(one, node.tag));
  const refused =
    refusing.length === parent.length ? 'true' : `${JSON.stringify(refusing)}.includes(tag)`;
  const head = refusing.length === 0 ? `el(${props}` : `beside(${refused}, ${props}`;
  const children = nodes(emit, node.children, `${pad}  `, [node.tag]);
  // Open, the node the package's code moves stands as the last child of the element it moved into.
  const { moved } = emit;
  if (moved !== null && node === moved.into) {
    const shown = group(nodeOf(emit, moved.node, `${pad}  `, [node.tag]));
    children.push(`(${opens(emit)} ? ${shown} : null)`);
  }
  const drawn = called(head, children, pad);
  // What it makes directives with asks the parts it is written in before the copy that draws it.
  return [
    given.some((one) => one.includes(AROUND))
      ? `inPart(${madeOf(emit)}, (${AROUND}) => ${drawn})`
      : drawn,
  ];
}
