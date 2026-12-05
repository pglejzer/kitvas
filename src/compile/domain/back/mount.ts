// What a run of the package's own code needs of an example: the example in the source's own markup,
// the parts of the package it stands in (opened, when a trigger opens one) and those it holds, what
// a parent of the package gives it, the components its inputs take beside it, the template it
// stands on, the directive that opens it or the method the run calls, the component whose opening
// draws it, the service that draws it, what a page puts around it, and what to read on the mounted
// component (`reads.ts`).

import { type IrComponent, OPEN_PROP } from '../ir.ts';
import { alternatives, fit } from '../selector.ts';
import {
  bindingsOf,
  definedBy,
  elementOf,
  headOf,
  ITEM,
  namesOf,
  onTemplate,
  openingOf,
  scriptText,
} from './elements.ts';
import { placed } from './in-place.ts';
import { label } from './names.ts';
import { SCOPE_MARK, VOID } from './original.ts';
import { type CompiledRead, EACH, fieldsOf, readsFor } from './reads.ts';
import { columnMarkup, columnsGiven, rowsMarkup, standsAs, tagAround } from './rows.ts';

/** The attribute on the element the run presses to open the example's component. */
const PRESS_MARK = 'data-kv-press';
/** The attribute on the component the run opens by calling its method; its value is the method. */
const OPEN_MARK = 'data-kv-open';
/** The reference the source's markup gives the opened component to its trigger by. */
const OPENED = 'kvOpened';

export type CompiledMount = {
  /** The example in the source's own markup; its own element carries the scope mark. */
  markup: string;
  /**
   * The classes the markup uses, each once: the component, each part it holds (the definition that
   * draws one first; the column and each row's parts for a table), each part it stands in with the
   * others that part holds, the components beside it that an input takes, then the directive that
   * opens a part it stands in, and the one that opens it.
   */
  imports: { name: string; from: string }[];
  /**
   * What a page needs around the root where it stands (a row in a table); two empty texts mostly.
   */
  frame: [string, string];
  reads: CompiledRead[];
  /**
   * Only for the open example of a component a service draws (`stand.service`): the run calls the
   * service's method with the markup, as text or as the content of a component of its own, and
   * finds the component in what it drew; the markup stands nowhere.
   */
  service?: NonNullable<IrComponent['stand']['service']>;
  /**
   * Only for one that may be held (`stand.holder`): the example standing in that part, with the
   * classes it uses; and for the first example of one another component's template draws: that
   * component's example, no root marked (`examplesOf`). The run stands it so when alone it draws
   * nothing.
   */
  held?: Pick<CompiledMount, 'markup' | 'imports'>;
};

/** How many parts deep an example stands at most. */
const DEEPEST = 3;
/** Where the root stands in what `placed` puts around it. */
const ROOT = '\u0000';

const importOf = (one: IrComponent): { name: string; from: string } => ({
  name: one.name,
  from: one.stand.from,
});

/** True when the slot's selection `select` asks for the element `one`'s selector makes. */
export const asks = (select: string, one: IrComponent): boolean =>
  alternatives(one.selector).some(
    ({ tag, attributes, classes }) => fit(select, tag ?? 'div', attributes, classes) > 0,
  );

/**
 * The parts a component's content is made of: when it takes no content of its own (no default
 * slot), each named slot that asks for a part that must stand inside it, with that part, in the
 * slots' order. The run needs them there, and the copy draws them there too.
 */
export function partsHeld(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): { slot: string; part: IrComponent }[] {
  if (component.slots.some((slot) => slot.name === null)) return [];
  const inside = [...all.values()].filter((one) => one.stand.inside === component.name);
  return component.slots.flatMap(({ name, select }) => {
    const part = select === null ? undefined : inside.find((one) => asks(select, one));
    return name === null || part === undefined ? [] : [{ slot: name, part }];
  });
}

/** What a parent of the package fills a component with: one part or three, each with its text. */
export type Given = {
  part: IrComponent;
  texts: string[];
  /** The part's text inputs the component's drawing reads of each part: each is given its text. */
  named: string[];
  /** The definition that draws the part for each item of a list; null: the parts stand as given. */
  definition: IrComponent | null;
};

/**
 * What a parent of the package fills `component` with: three of the part its definition draws for
 * each item of its list (`defines`), of the part whose members its drawing reads (`queried`), or,
 * for one a trigger opens, of the part its content query asks for (`asks`), each with its label
 * numbered; else one of the part its class cannot start without (`requires`), with no text. Null
 * for any other, and for one whose part or definition is none of the package's components.
 */
export function partsGiven(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): Given | null {
  const { defines, asks, trigger, queried, requires } = component.stand;
  const definition = defines === undefined ? null : all.get(defines.definition);
  const three = defines?.part ?? queried?.part ?? (trigger ? asks : undefined);
  const part = all.get(three ?? requires ?? '');
  if (part === undefined || definition === undefined) return null;
  const read = fieldsOf(component, 'open').get(queried?.member ?? '') ?? [];
  const named = part.props.flatMap(({ name, kind }) =>
    kind === 'string' && read.some((path) => path[0] === EACH && path[1] === name) ? [name] : [],
  );
  const texts = three === undefined ? [''] : [1, 2, 3].map((at) => `${label(part.name)} ${at}`);
  return { part, texts, named, definition };
}

/**
 * The parts a parent gives, in the source's own markup: the part on the template of its
 * definition, which draws it for each item of the list and hands it the item; else the parts, each
 * with its text, in itself and in each input `named`.
 */
function givenMarkup({ part, texts, named, definition }: Given): string {
  const inputs = (text: string): string =>
    named.map((name) => part.stand.gives[name]?.join(scriptText(text)) ?? '').join('');
  if (definition === null) return texts.map((text) => elementOf(part, text, inputs(text))).join('');
  return definedBy(definition, elementOf(part, `{{ ${ITEM} }}`), true);
}

/** The reference the source's markup gives a component that stands beside the example. */
const referenceOf = (name: string): string => `kv${name}`;

/**
 * What gives `one` each component of the package its class needs (`stand.refers`): the bindings,
 * each to the reference of one that stands beside the example, and those components.
 */
function referred(
  one: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): { more: string; beside: IrComponent[] } {
  const refers = Object.entries(one.stand.refers ?? {});
  return {
    more: bindingsOf(
      one,
      refers.map(([input, name]): [string, string] => [input, referenceOf(name)]),
    ),
    beside: refers.flatMap(([, name]) => all.get(name) ?? []),
  };
}

/**
 * What a parent of the package gives the component, by member, as script literals: the list its
 * definition draws a part for each item of (the parts' texts), the names of the columns a row's
 * definition draws (`columnsGiven`), then the value its class throws without when it starts.
 */
function fedOf(
  component: IrComponent,
  given: Given | null,
  all: ReadonlyMap<string, IrComponent>,
): Record<string, string> {
  const { defines, starts } = component.stand;
  const list =
    defines === undefined || given === null
      ? {}
      : { [defines.data]: `[${given.texts.map(scriptText).join(', ')}]` };
  return { ...list, ...columnsGiven(component, all), ...starts };
}

/**
 * What opens `component`, as the source's markup gives it the component: the directive, or the
 * component, holding the parts its content is made of; marked for the press unless the run calls
 * the component's own method (`stand.call`). The classes it uses, the trigger first, and the marks
 * the component's own element carries: the reference the trigger is given it by, and that method.
 */
function triggerIn(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): { uses: IrComponent[]; markup: string; marks: string } | null {
  const { trigger, call } = component.stand;
  const directive = trigger ? all.get(trigger.name) : undefined;
  const around = trigger ? directive?.stand.gives[trigger.input] : undefined;
  if (directive === undefined || around === undefined) return null;
  const pressed = call === undefined ? ` ${PRESS_MARK}` : '';
  const gives = `${around[0]}${OPENED}${around[1]}${pressed}`;
  const holds = partsHeld(directive, all).map(({ part }) => part);
  const inner = holds.map((one) => elementOf(one)).join('');
  const called = call === undefined ? '' : ` ${OPEN_MARK}="${call}"`;
  return {
    uses: [directive, ...holds],
    markup: elementOf(directive, inner, gives),
    marks: ` #${OPENED}${called}`,
  };
}

/** A variant of an example: its tag, its values by member, and its text as markup. */
type Variant = { tag: string | null; values: Record<string, string | boolean>; text: string };

/**
 * The example of `component` in the source's own markup. An example of one a service draws (each is
 * open) stands nowhere: the run hands the service its text, the component's name as text. An example
 * of one its parent draws from a definition for each item of a list (`drawnFor`) stands in that
 * parent, on the definition, its root marked: the parent's code writes on it what its place among
 * the others gives it, so the run holds it whole, with the parent, and its copy stands there too.
 * An example that sets nothing, of any other one another component's code draws (`stand.within`),
 * is that component's example (its open one when it opens) with no root marked, the part's classes
 * first and each class once: the run finds the part in what that component drew, and reads it
 * there. Any other stands
 * where it stands (`standing`); one that may be held also stands in the part that may hold it
 * (`held`).
 */
export function mountOf(
  component: IrComponent,
  variant: Variant,
  all: ReadonlyMap<string, IrComponent>,
): CompiledMount {
  const { service, within } = component.stand;
  if (service !== undefined) {
    const reads = readsFor(component, new Set(Object.keys(variant.values)), true, all);
    const own = [importOf(component)];
    return { markup: label(component.name), imports: own, frame: ['', ''], reads, service };
  }
  if (drawnFor(component, all) !== null) return standing(heldIn(component, all), variant, all);
  const parent = all.get(within ?? '');
  if (parent === undefined || variant.tag !== null || Object.keys(variant.values).length > 0) {
    const alone = standing(component, variant, all);
    if (component.stand.holder === undefined) return alone;
    const { markup, imports } = standing(heldIn(component, all), variant, all);
    return { ...alone, held: { markup, imports } };
  }
  const values = parent.stand.trigger ? { [OPEN_PROP]: true } : {};
  const drawn = standing(parent, { tag: null, values, text: '' }, all);
  return {
    markup: drawn.markup.replace(` ${SCOPE_MARK}="${parent.name}"`, ''),
    imports: [importOf(component), ...drawn.imports.filter((one) => one.name !== component.name)],
    frame: drawn.frame,
    reads: readsFor(component, new Set(), false, all),
  };
}

/**
 * A part of the package an example stands in, with the definition it draws the one inside it from
 * for each item of its list; null when it holds that one as it is.
 */
type Up = { part: IrComponent; definition: IrComponent | null };

/**
 * The definition a container draws what stands in it from, when it takes no content (what stands
 * inside its element is never drawn) and draws a part for each item of its list (`defines`, with
 * no rows); null for any other.
 */
function drawingOf(
  container: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): IrComponent | null {
  const { defines } = container.stand;
  const content = container.slots.some(({ name, outlet }) => name === null && outlet !== true);
  if (defines === undefined || defines.rows !== undefined || content) return null;
  return all.get(defines.definition) ?? null;
}

/**
 * What a part an example stands in stands in itself: the part its stand names (on that one's
 * definition, `drawingOf`, unless it stands on a template of its own), else the component whose
 * content query keeps it among the parts it holds (`queried`), or draws rows from it, its column
 * (`defines.column`), else the component that draws it for each item of its list (`defines`).
 * Null when none: it stands alone.
 */
export function upOf(one: IrComponent, all: ReadonlyMap<string, IrComponent>): Up | null {
  const inside = all.get(one.stand.inside ?? '');
  if (inside !== undefined)
    return { part: inside, definition: one.stand.template ? null : drawingOf(inside, all) };
  const others = [...all.values()];
  const keeper = others.find(
    (other) => other.stand.queried?.part === one.name || other.stand.defines?.column === one.name,
  );
  if (keeper !== undefined) return { part: keeper, definition: null };
  const definer = others.find((other) => other.stand.defines?.part === one.name);
  const definition = all.get(definer?.stand.defines?.definition ?? '') ?? null;
  return definer === undefined ? null : { part: definer, definition };
}

/** The element an opening (`stand.forms`) makes, holding nothing. */
function emptyOf(opening: string): string {
  const tag = /^<([\w-]+)/.exec(opening)?.[1] ?? 'div';
  return VOID.has(tag) ? `${opening}>` : `${opening}></${tag}>`;
}

/**
 * The parent whose code draws `component` (`stand.within`) for each item of its list, from the
 * definition its content holds (`drawingOf`); null for any other.
 */
function drawnFor(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): IrComponent | null {
  const parent = all.get(component.stand.within ?? '');
  const draws = parent?.stand.defines?.part === component.name && drawingOf(parent, all) !== null;
  return parent !== undefined && draws ? parent : null;
}

/**
 * `component` standing in the part that may hold it (`stand.holder`), when it stands alone, or in
 * the parent that draws it from a definition (`drawnFor`).
 */
export function heldIn(component: IrComponent, all: ReadonlyMap<string, IrComponent>): IrComponent {
  const { stand } = component;
  const inside = stand.inside ?? stand.holder ?? drawnFor(component, all)?.name ?? null;
  return { ...component, stand: { ...stand, inside } };
}

/**
 * The parts an example of `component` stands in, the one inside first: the part its stand names,
 * then each that one stands in (`upOf`), three deep at most.
 */
export function standsIn(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): IrComponent[] {
  const parts: IrComponent[] = [];
  let part = all.get(component.stand.inside ?? '');
  while (part !== undefined && parts.length < DEEPEST) {
    parts.push(part);
    part = upOf(part, all)?.part;
  }
  return parts;
}

/**
 * `markup`, the example of `component`, wrapped in each part it stands in (`standsIn`), with the
 * classes those use. Each part is given what a parent of the package
 * gives it (`fedOf`; no item when the one inside it is the row drawn only when the list is empty),
 * a text in each attribute that names one of its inputs (`namesOf`) and the components its inputs
 * take (`referred`); it holds the part its class cannot start without (`requires`), unless that is
 * the one inside it, and the others it holds in their slots beside the one inside it; the example
 * of a part of other forms stands beside one of each in place of that (`stand.forms`). A container
 * that draws rows from definitions, and its column, hold all of theirs, the one inside in its place
 * (`rowsMarkup`, `columnMarkup`). A part a definition draws stands on the definition's template, as
 * does one in a container that takes no content (`upOf`).
 * A part a trigger opens stands opened, marked as `triggerIn` marks it, its trigger before it all,
 * as the package draws what stands in it only then; the part the example stands in first is given
 * true in the input that shows the example (`stand.shownWhen`). The components the inputs take,
 * those of the example's own (`beside`) first, stand after it all, then the triggers. Around an
 * example whose own element, of `tag`, HTML keeps only in a table, each part stands in the table
 * part it has (`tagAround`). With the tag of the outermost element.
 */
function wrapped(
  component: IrComponent,
  markup: string,
  tag: string,
  beside: IrComponent[],
  all: ReadonlyMap<string, IrComponent>,
): { markup: string; uses: IrComponent[]; tag: string } {
  const uses: IrComponent[] = [];
  const opening: IrComponent[] = [];
  const after = new Map(beside.map((one): [string, IrComponent] => [one.name, one]));
  const { shownWhen } = component.stand;
  let triggers = '';
  let shown = markup;
  let below = component;
  let outer = tag;
  for (const part of standsIn(component, all)) {
    const inner = below.name;
    const definition = upOf(below, all)?.definition ?? null;
    if (definition !== null) shown = definedBy(definition, shown, true);
    const own = { name: inner, markup: shown };
    outer = tagAround(part, tag);
    const rows = rowsMarkup(part, all, outer, own);
    // The others the part holds stand beside the one inside it, each in its own slot.
    const row = partsHeld(part, all).map((one) => one.part);
    const slotted = row.some((one) => one.name === inner) ? row : [];
    const held =
      rows?.markup ??
      columnMarkup(part, all, own, tag) ??
      (slotted.length === 0
        ? shown
        : slotted.map((one) => (one.name === inner ? shown : elementOf(one))).join(''));
    // The example beside its other forms is what the part takes in place of the one it requires.
    const forms = below === component ? (component.stand.forms ?? []) : [];
    const required = forms.length > 0 ? undefined : all.get(part.stand.requires ?? '');
    const needs = required === undefined || required.name === inner ? [] : [required];
    const refers = referred(part, all);
    const given = partsGiven(part, all);
    const fed = fedOf(part, given !== null && rows?.empty ? { ...given, texts: [] } : given, all);
    const alike = forms.map(emptyOf).join('');
    const holds = `${needs.map((one) => elementOf(one)).join('')}${held}${alike}`;
    const shows: [string, string][] =
      inner === component.name && shownWhen !== undefined ? [[shownWhen, 'true']] : [];
    const bound = bindingsOf(part, [...Object.entries(fed), ...shows]);
    const opened = triggerIn(part, all);
    const more = `${namesOf(part)}${bound}${refers.more}${opened?.marks ?? ''}`;
    shown = elementOf(part, holds, more, outer);
    if (opened !== null) {
      triggers = `${opened.markup}${triggers}`;
      opening.push(...opened.uses);
    }
    if (definition !== null) uses.push(definition);
    uses.push(part, ...slotted.filter((one) => one.name !== inner), ...needs);
    uses.push(...(rows?.uses ?? []));
    for (const one of refers.beside) after.set(one.name, one);
    below = part;
  }
  const others = [...after.values()];
  const named = others.map((one) => elementOf(one, '', ` #${referenceOf(one.name)}`));
  return {
    markup: `${triggers}${shown}${named.join('')}`,
    uses: [...uses, ...others, ...opening],
    tag: outer,
  };
}

/**
 * The example of `component` with a variant's values, its tag, and its text as markup, where it
 * stands in the source's own markup: given what a parent of the package gives it (`partsGiven`,
 * `fedOf`) where the example sets nothing, and the components its inputs take (`referred`),
 * holding the parts its content is made of, or the rows it draws from definitions (`rowsMarkup`),
 * and wrapped in each part it stands in (`wrapped`). One that takes its template stands on a
 * template, what it holds in an element of its own, which carries the scope mark. Its open example
 * stands after what opens it (`triggerIn`), which the run presses, or marked with the method the
 * run calls (`stand.call`). It asks what `readsFor` asks. Each class it uses is imported once.
 */
function standing(
  component: IrComponent,
  variant: Variant,
  all: ReadonlyMap<string, IrComponent>,
): CompiledMount {
  const { stand } = component;
  const tag = variant.tag ?? component.host.tags[0] ?? 'div';
  const opening = openingOf(component, tag);
  const given = partsGiven(component, all);
  const literals = [
    ...Object.entries(variant.values).map(([member, value]): [string, string] => [
      member,
      typeof value === 'boolean' ? String(value) : scriptText(value),
    ]),
    ...Object.entries(fedOf(component, given, all)).filter(
      ([member]) => !Object.hasOwn(variant.values, member),
    ),
  ];
  const open = variant.values[OPEN_PROP] === true;
  const trigger = open ? triggerIn(component, all) : null;
  const refers = referred(component, all);
  const shownTag = stand.template ? 'ng-template' : tag;
  const tagged = stand.template ? onTemplate(opening) : opening;
  const own = headOf(tagged, `${bindingsOf(component, literals)}${refers.more}`);
  const mark = ` ${SCOPE_MARK}="${component.name}"`;
  const head = `${own}${trigger?.marks ?? ''}${stand.template ? '' : mark}>`;
  const holds = partsHeld(component, all).map(({ part }) => part);
  const rows = given === null ? null : rowsMarkup(component, all, tag, null);
  const parts = rows?.markup ?? (given === null ? '' : givenMarkup(given));
  const content = `${holds.map((one) => elementOf(one)).join('')}${parts}${variant.text}`;
  const body = stand.template ? `<div${mark}>${content}</div>` : content;
  const around = wrapped(
    component,
    VOID.has(shownTag) ? head : `${head}${body}</${shownTag}>`,
    standsAs(component, tag),
    refers.beside,
    all,
  );
  let markup = around.markup;
  const fromParent =
    rows?.uses ??
    (given === null ? [] : [...(given.definition === null ? [] : [given.definition]), given.part]);
  const uses = [component, ...holds, ...fromParent, ...around.uses];
  if (trigger !== null) {
    markup = `${trigger.markup}${markup}`;
    uses.push(...trigger.uses);
  }
  const imports = [...new Map(uses.map((one) => [one.name, importOf(one)] as const)).values()];
  const [before = '', after = ''] = placed(around.tag, ROOT).split(ROOT);
  const set = new Set(literals.map(([member]) => member));
  return { markup, imports, frame: [before, after], reads: readsFor(component, set, open, all) };
}
