// An IR component as `components/<Name>.tsx`: the source's elements in the source's order (W37),
// props, slots, `...rest` on the root, and each open member read from the behaviour file, or from
// the package's own class code its copy carries, but the one its code fills with the parts it is
// given, read from its children (and from their instances, drawn off the page, where it makes its
// class). Where it makes its class, its outlet draws what the outlet's directive draws there
// (`outlet`), and a name its template gives an element of a loop is read, inside that loop, at that
// turn (`named`). A template its user gives by a slot's prop (`slots[].template`) is drawn where
// its outlet stands, one given as a function called with the outlet's context. Opened, a component a trigger opens draws its parts in place of its root, the
// first taking what the root is given, and what the package's instance held once opened answers
// ahead of the behaviour file; an element its code moves once open stands where the code moved it.
// One whose root the package never draws (`stand.alone`) draws its parts so in every state. What a
// parent's render measured on the elements of a part it draws, and on the part's instance, the
// part draws only where that parent names itself to it. Each element's props are written by
// `view-fields.ts`, what the calls read by `view-script.ts`, the calls of each node by
// `view/nodes.ts`.

import { CONTEXT, type IrComponent, type IrNode } from '../ir.ts';
import { childLists, drawnFragments, placesOf } from '../ir-walk.ts';
import {
  carriedImports,
  carriedMembers,
  carriedSelf,
  MADE,
  selfMembers,
} from './carried/carried.ts';
import { TABLE_PARTS } from './in-place.ts';
import type { Measured } from './measured.ts';
import type { Catalog } from './names.ts';
import {
  CELL,
  cellParts,
  eventName,
  formAttributes,
  HELPERS,
  propNames,
  slotProp,
} from './names.ts';
import { group, nodes } from './view/nodes.ts';
import { fields, selfOf } from './view-fields.ts';
import { type Bound, type Emit, keptOf, opens, PARENT, quote } from './view-script.ts';
import type { Within } from './within.ts';

/**
 * Whether `nodes` hold the default slot inside a branch (`branched`: under one already), so the view
 * may not draw it now; never one inside a template, which something else may draw later.
 */
function slotInBranch(nodes: IrNode[], branched = false): boolean {
  return nodes.some((node) => {
    if (node.kind === 'slot' && node.name === null) return branched;
    if (node.kind === 'fragment') return false;
    const inBranch = branched || node.kind === 'if' || node.kind === 'switch';
    return childLists(node).some((list) => slotInBranch(list, inBranch));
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

/** The type of the prop a template its user gives is taken by (`slots[].template`). */
const GIVEN_TEMPLATE = 'ReactNode | ((context: Record<string, unknown>) => ReactNode)';

export type View = { code: string; draws: string[] };

/** Whether a component takes what stands inside its element: a default slot, or a directive. */
export const takesChildren = (component: IrComponent): boolean =>
  component.slots.some((slot) => slot.name === null) || component.origin.kind === 'directive';

/**
 * The parts a component a trigger opens draws when open (`stand.trigger`: its template is those
 * parts inside a test of the open state); null for any other component.
 */
export function openedParts(component: IrComponent): IrNode[] | null {
  const [shut] = component.template;
  if (!component.stand.trigger || shut?.kind !== 'if') return null;
  return shut.branches[0]?.children ?? [];
}

/**
 * The view of a component, named by its IR name; `sheets` are the style files it loads
 * (`Card.css`), `source` where it was compiled from, `measured` the facts of the package's own
 * render by place (those of its open state drawn only while open), `opened` what its instance held
 * once opened (`openedOf`), `within` what each parent's render held on the elements and the
 * instance of each part it draws (`withinOf`). The root's tag is the selector's own; a selector
 * with several, or with none, makes it the prop `tag`.
 */
export function viewOf(
  component: IrComponent,
  catalog: Catalog,
  sheets: string[],
  source: string,
  measured: Measured | undefined,
  opened: Record<string, unknown>,
  within: Within[],
): View {
  const name = component.name;
  const tags = component.host.tags;
  const root: Bound = {
    tag: tags[0] ?? 'div',
    attributes: component.host.attributes,
    bound: component.host.bound,
    listeners: component.host.listeners,
    // Its host directives are made on its element.
    ...(component.host.directives === undefined ? {} : { directives: component.host.directives }),
    ...(component.host.motion === undefined ? {} : { motion: component.host.motion }),
  };
  const placed = placesOf(component);
  const places = new Map<object, number>([[root, 0], ...placed]);
  const nodeAt = (at: number): IrNode | undefined =>
    [...placed].find(([, place]) => place === at)?.[0];
  const move = measured?.moved;
  const moving = move && nodeAt(move.at);
  const into = move && nodeAt(move.into);
  // What its parents' renders held on its elements: each drawn only inside its parent.
  const parents = within.filter((one) => one.part === name);
  const emit: Emit = {
    component,
    props: propNames(component),
    events: new Map(component.events.map((event) => [event.name, eventName(event.source)])),
    open: selfMembers(component),
    catalog,
    draws: new Set(),
    fact: (item) => measured?.nodes.filter((fact) => fact.at === places.get(item)) ?? [],
    opened: (item) => measured?.opened?.filter((fact) => fact.at === places.get(item)) ?? [],
    parents: (item) =>
      parents.flatMap(({ parent, facts }) =>
        facts.filter((fact) => fact.at === places.get(item)).map((fact) => ({ parent, fact })),
      ),
    hands: new Set(within.filter((one) => one.parent === name).map((one) => one.part)),
    moved: moving && into ? { node: moving, into } : null,
    host: null,
    held: measured?.members ?? {},
    looped: new Map(),
  };
  const slots = component.slots.flatMap((slot) =>
    slot.name === null ? [] : [slotProp(slot.name)],
  );
  // A template its user gives is a node, or a function of the context its outlet gives.
  const templates = new Set(
    component.slots.flatMap(({ name, template }) =>
      name === null || template === undefined ? [] : [slotProp(name)],
    ),
  );

  const given = fields(emit, root, undefined, {
    classes: [...component.host.classes.map(quote), 'className'],
    ref: '("ref" in rest ? rest.ref : undefined)',
  });
  // A fragment nothing draws by name (one drawn in place with a context) gets no function. One that
  // draws itself takes the context each of its outlets calls it with.
  const byName = drawnFragments(component.template);
  const defined = fragments(component.template)
    .filter((fragment) => byName.has(fragment.name))
    .map((fragment) => {
      const drawn = group(nodes(emit, fragment.children, '    ', []));
      const takes = drawn.includes(CONTEXT) ? `${CONTEXT}?: unknown` : '';
      return `  const $${fragment.name} = (${takes}): ReactNode => ${drawn};`;
    });
  // A selector with no tag of its own stands as a block, or as the tag it is given: a table part too.
  const standsAs = tags.length === 0 ? ['div', ...TABLE_PARTS] : tags;
  // Opened, it draws its parts in place of its element, which the package's sheet may hide, the
  // first taking what the element is given; shut, its element holds none. Alone, always its parts.
  const { alone } = component.stand;
  const parts = alone ? component.template : openedParts(component);
  const shown = parts && nodes({ ...emit, host: parts[0] ?? null }, parts, '    ', []);
  const open = opens(emit);
  const whenOpen = shown && !alone ? [`  if (${open}) return ${group(shown)};`] : [];
  // A directive has no template: what stands inside its element is its content.
  const children =
    component.origin.kind === 'directive'
      ? ['children']
      : nodes(emit, parts ? [] : component.template, '    ', standsAs);

  // Asked for a cell (`CELL`), one that stands for a column draws that cell and no element.
  const cells = cellParts(component, catalog).map(([cell, one]) => {
    const held = group(nodes(emit, one, '  ', []));
    return `  if (${CELL} === ${quote(cell)}) return ${held};`;
  });
  const tagType = tags.length === 0 ? 'string' : tags.map(quote).join(' | ');
  const own = [
    ...component.props.map((prop) => `  ${emit.props.get(prop.name)}?: ${TYPES[prop.kind]};`),
    ...component.events.map(
      (event) => `  ${eventName(event.source)}?: (...args: unknown[]) => void;`,
    ),
    ...slots.map((slot) => `  ${slot}?: ${templates.has(slot) ? GIVEN_TEMPLATE : 'ReactNode'};`),
    ...(tags.length === 1 ? [] : [`  tag?: ${tagType};`]),
    // The attribute that makes its element another form of its selector goes to the root as given.
    ...formAttributes(component).map((attribute) => `  ${quote(attribute)}?: string;`),
    ...(cells.length === 0 ? [] : [`  ${CELL}?: string;`]),
    ...(parents.length === 0 ? [] : [`  ${PARENT}?: string;`]),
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
      // A default by the tag reads the tag given: the local `tag` is taken after it.
      const byTag = Object.entries(prop.byTag ?? {}).map(
        ([tag, value]) => `given.tag === ${quote(tag)} ? ${value} : `,
      );
      // A default holds only where the prop is not given: one given nothing holds nothing.
      const absent = `${quote(local)} in given ? undefined : `;
      return prop.initial === null ? local : `${local} = ${absent}${byTag.join('')}${prop.initial}`;
    }),
    ...component.events.map((event) => eventName(event.source)),
    ...slots,
    ...(tags.length === 1 ? [] : [`tag = ${quote(tags[0] ?? 'div')}`]),
    ...(parents.length === 0 ? [] : [PARENT]),
    ...(cells.length === 0 ? [] : [CELL]),
    'className',
    'children',
    '...rest',
  ];

  const tagValue = tags.length === 1 ? quote(tags[0] ?? 'div') : 'tag';
  // What the package's own class code answers in the copy; the skeleton holds only the rest.
  const carried = carriedSelf(component, measured?.members ?? {}, tagValue);
  const kept = keptOf(emit, carried === null ? null : MADE);
  // What it is given that no slot of its view draws now (the parts it keeps, the parts whose
  // templates it draws, what a slot inside an element not drawn takes, its children where a branch
  // holds its default slot) starts off the page as its content, where its class finds it. A
  // template its user gives is drawn only where its outlet draws it.
  const content = slots.filter((slot) => !templates.has(slot));
  const takesParts = kept !== null || component.stand.drawsTemplatesOf !== undefined;
  const offChildren = takesParts || slotInBranch(component.template);
  const off = carried === null ? [] : [...(offChildren ? ['children'] : []), ...content];
  const apart = `apart(${MADE}, [${off.join(', ')}])`;
  const inside = off.length === 0 ? children : [...children, apart];
  const drawn = inside.length > 0 ? `\n    ${inside.join(',\n    ')},` : '';
  const answered = carriedMembers(component);
  const skeleton = [...emit.open.keys()].some((member) => !answered.has(member));
  const rooted = `el(\n    ${tagValue},\n    { ...rest, ${given.join(', ')} },${drawn}\n  )`;
  const element = alone && shown ? group(shown) : rooted;
  const body = [
    ...(carried === null ? [] : [carried.made]),
    ...(emit.open.size > 0
      ? selfOf(name, open, opened, parents, emit.open, {
          skeleton,
          carried: carried?.fallback ?? null,
        })
      : []),
    ...(kept === null ? [] : [kept]),
    ...defined,
    ...cells,
    ...whenOpen,
    // The parts drawn inside a copy that carries its class find its instance as their parent.
    `  return ${carried === null ? element : `asParent(${MADE}, ${element})`};`,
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
    ...(skeleton ? [`import { use${name} } from './${name}.behaviour';`] : []),
    ...(component.carried === undefined ? [] : carriedImports(name, body)),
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
    // A copy given to another's class as a prop stands for its instance drawn on the page.
    ...(carried === null ? [] : [`${name}.$carried = $carried;`]),
    '',
  ].join('\n');
  return { code, draws: [...emit.draws].sort() };
}
