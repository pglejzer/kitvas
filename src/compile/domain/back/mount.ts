// What a run of the package's own code needs of an example: the example in the source's own markup,
// the parts of the package it stands in (opened, when a trigger opens one) and those it holds, what
// a parent of the package gives it, the components its inputs take beside it, the template it
// stands on, the directive that opens it or the method the run calls, the component whose opening
// draws it, the service that draws it, what a page puts around it, and what to read on the mounted
// component (`reads.ts`).

import { type IrComponent, OPEN_PROP } from '../ir.ts';
import { itemsOf } from './at-rest.ts';
import {
  bindingsOf,
  definedBy,
  elementOf,
  emptyOf,
  fedMark,
  headOf,
  namesOf,
  onTemplate,
  openingOf,
  referenceOf,
  referred,
  scriptText,
} from './elements.ts';
import { inPlaceOfOwn, onNamed, placed } from './in-place.ts';
import { label } from './names.ts';
import { escapeText, SCOPE_MARK, VOID } from './original.ts';
import { type Given, givenMarkup, partsGiven, partsHeld } from './parts-given.ts';
import { type CompiledRead, readsFor } from './reads.ts';
import { columnMarkup, columnsGiven, rowsMarkup, standsAs, tagAround } from './rows.ts';
import { takesChildren } from './view.ts';
import { shownBy } from './within.ts';

/** The attribute on the element the run presses to open the example's component. */
const PRESS_MARK = 'data-kv-press';
/** The attribute on the component the run opens by calling its method; its value is the method. */
const OPEN_MARK = 'data-kv-open';
/** Beside that mark, on one whose method takes a person's event: the run makes one on it. */
const EVENT_MARK = 'data-kv-event';
/** The reference the source's markup gives the opened component to its trigger by. */
const OPENED = 'kvOpened';
/** The framework's module of the form model a form control stands with (`stand.controlled`). */
const FORMS = { name: 'FormsModule', from: '@angular/forms' };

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
   * Only when a class the markup uses takes a service an application gives (`stand.provides`):
   * each, once. The component the run makes for the example gives them.
   */
  provides?: NonNullable<IrComponent['stand']['provides']>;
  /**
   * Only for the open example of a component a service draws (`stand.service`): the run calls the
   * service's method with the markup, as text or as the content of a component of its own, and
   * finds the component in what it drew; the markup stands nowhere.
   */
  service?: NonNullable<IrComponent['stand']['service']>;
  /**
   * Only for one that may be held (`stand.holder`): the example standing in that part, with the
   * classes it uses and the services an application gives them; and for the first example of one
   * another component's template draws: that component's example, no root marked (`examplesOf`),
   * with the service that draws it when one does;
   * and for one that stands in a part that takes text: the example behind that part's name as text
   * (`fillerOf`). The run stands it so when it draws no area where it stands, or throws there.
   */
  held?: Pick<CompiledMount, 'markup' | 'imports' | 'provides' | 'service'>;
};

/** How many parts deep an example stands at most. */
const DEEPEST = 3;
/** Where the root stands in what `placed` puts around it. */
const ROOT = '\u0000';

const importOf = (one: IrComponent): { name: string; from: string } => ({
  name: one.name,
  from: one.stand.from,
});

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
 * is that component's example (its open one when it opens, given the template it draws its parts
 * from, `namedMarkup`) with no root marked, the part's classes first and each class once: the run
 * finds the part in what that component drew, and reads it there; in a view that draws such a
 * template, that stand is also its `held`, so the run holds it whole. Any other stands where it
 * stands (`standing`); one that may be held also stands in the part that may hold it, and one in a
 * part that takes text behind that part's name (`fillerOf`), in `held`.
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
    const { holder } = component.stand;
    const filler = fillerOf(component, all);
    if (holder === undefined && filler === '') return alone;
    const { markup, imports, provides } =
      holder === undefined
        ? standing(component, variant, all, filler)
        : standing(heldIn(component, all), variant, all);
    return { ...alone, held: { markup, imports, ...providedTo(provides ?? []) } };
  }
  const values = viewValues(parent, component);
  // The view draws what its own example draws: the template it draws its parts from, given.
  const drawn = standing(parent, { tag: null, values, text: namedMarkup(parent) }, all);
  const markup = drawn.markup.replace(` ${SCOPE_MARK}="${parent.name}"`, () => '');
  const imports = [
    importOf(component),
    ...drawn.imports.filter((one) => one.name !== component.name),
  ];
  const provided = providedTo([...(component.stand.provides ?? []), ...(drawn.provides ?? [])]);
  // In a view that draws such a template the run holds it whole, as its copy stands there too.
  const held = namedGiven(parent) === null ? {} : { held: { markup, imports, ...provided } };
  const reads = readsFor(component, new Set(), false, all);
  return { markup, imports, frame: drawn.frame, reads, ...provided, ...held };
}

/**
 * What the run sets on the view whose code draws `part` (`stand.within`) to draw it: open, when a
 * trigger opens the view, and each input the view tests before it draws the part (`shownBy`).
 */
export function viewValues(view: IrComponent, part: IrComponent): Record<string, boolean> {
  const shown = Object.fromEntries(shownBy(view, part.name).map((prop) => [prop, true]));
  return { ...(view.stand.trigger ? { [OPEN_PROP]: true } : {}), ...shown };
}

/**
 * The text an example of `component` stands behind in the part it stands in, when that part takes
 * text: that part's name, as the part's own example holds it, which gives the part the height a
 * part out of flow takes from it. Nothing for any other, nor for one that stands for a column
 * (`stand.asColumn`): the package draws no element of it, so no text beside it gives it an area.
 */
export function fillerOf(component: IrComponent, all: ReadonlyMap<string, IrComponent>): string {
  const part = all.get(component.stand.inside ?? '');
  const drawn = component.stand.asColumn === undefined;
  return drawn && part !== undefined && takesChildren(part) ? label(part.name) : '';
}

/**
 * The template its user gives a component by a reference name, when its view draws nothing but it
 * (`stand.named`) and draws nothing of its own in its place (`inPlaceOfOwn`): the slot it is given
 * in, and what it holds, the component's name as text in the parts the element around its outlet
 * holds text in (`onNamed`: a row with one cell in a table's head or body). A content query finds
 * it only once given, and a loop of its view draws it for each item. Null for any other.
 */
export function namedGiven(component: IrComponent): { slot: string; held: string } | null {
  const slot = component.slots.find(
    (one) =>
      one.template !== undefined &&
      one.template === component.stand.named &&
      !inPlaceOfOwn(component, one.name),
  )?.name;
  if (slot == null) return null;
  return { slot, held: onNamed(component, escapeText(label(component.name))) };
}

/** That template (`namedGiven`) in the source's own markup; nothing for any other component. */
export function namedMarkup(component: IrComponent): string {
  const given = namedGiven(component);
  return given === null ? '' : `<ng-template #${component.stand.named}>${given.held}</ng-template>`;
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
 * then each that one stands in (`upOf`), then each other it takes from (`stand.around`) that is
 * not among those, three deep at most.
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
  const more = (component.stand.around ?? []).flatMap((name) => all.get(name) ?? []);
  const others = more.filter((one) => !parts.includes(one));
  return [...parts, ...others].slice(0, DEEPEST);
}

/** The services an application gives (`stand.provides`) of `each`, once: a mount's, when some. */
function providedTo(each: NonNullable<CompiledMount['provides']>): Pick<CompiledMount, 'provides'> {
  const provides = [...new Map(each.map((one) => [one.name, one] as const)).values()];
  return provides.length === 0 ? {} : { provides };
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
 * does one in a container that takes no content (`upOf`); what a part that draws only the templates
 * it asks for by name holds stands on a template of that name (`stand.named`), in the parts the
 * element around that template's outlet holds (`onNamed`).
 * A part a trigger opens stands opened, marked as `triggerIn` marks it, its trigger before it all,
 * as the package draws what stands in it only then; the part the example stands in first is given
 * true in the input that shows the example (`stand.shownWhen`), or marked with the method the run
 * opens it by (`stand.openedBy`), when no trigger opens it. The components the inputs take,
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
  const { shownWhen, openedBy } = component.stand;
  let triggers = '';
  let shown = markup;
  let below = component;
  let outer = tag;
  for (const part of standsIn(component, all)) {
    const inner = below.name;
    // A part it only takes from (`stand.around`) draws no definition of the one inside it.
    const up = upOf(below, all);
    const definition = up?.part === part ? up.definition : null;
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
    const from = part.stand.named;
    const drawn =
      from === undefined ? held : `<ng-template #${from}>${onNamed(part, held)}</ng-template>`;
    const holds = `${needs.map((one) => elementOf(one)).join('')}${drawn}${alike}`;
    const shows: [string, string][] =
      inner === component.name && shownWhen !== undefined ? [[shownWhen, 'true']] : [];
    const bound = bindingsOf(part, [...Object.entries(fed), ...shows]);
    const opened = triggerIn(part, all);
    const called =
      inner === component.name && openedBy !== undefined ? ` ${OPEN_MARK}="${openedBy}"` : '';
    const more = `${namesOf(part)}${bound}${refers.more}${opened?.marks ?? called}`;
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
 * run calls (`stand.call`); with no trigger, marked too as one the run gives a person's event made
 * on it. It asks what `readsFor` asks. Each class it uses is imported once. `before`: the text it
 * stands behind in the part it stands in first (`fillerOf`).
 */
function standing(
  component: IrComponent,
  variant: Variant,
  all: ReadonlyMap<string, IrComponent>,
  before = '',
): CompiledMount {
  const { stand } = component;
  const tag = variant.tag ?? component.host.tags[0] ?? 'div';
  const opening = openingOf(component, tag);
  const given = partsGiven(component, all);
  // A list the view iterates that holds nothing is given its items where no parent gives parts:
  // their texts are a name's words, with no quote, so the list is its JSON in single quotes.
  const items = Object.entries(given === null ? itemsOf(component) : {}).map(
    ([member, list]) => [member, JSON.stringify(list).replaceAll('"', () => "'")] as const,
  );
  const fed = { ...fedOf(component, given, all), ...Object.fromEntries(items) };
  const literals = [
    ...Object.entries(variant.values).map(([member, value]): [string, string] => [
      member,
      typeof value === 'boolean' ? String(value) : scriptText(value),
    ]),
    ...Object.entries(fed).filter(([member]) => !Object.hasOwn(variant.values, member)),
  ];
  const open = variant.values[OPEN_PROP] === true;
  const trigger = open ? triggerIn(component, all) : null;
  const refers = referred(component, all);
  const shownTag = stand.template ? 'ng-template' : tag;
  const tagged = stand.template ? onTemplate(opening) : opening;
  const model = stand.controlled ? ' ngModel' : '';
  const own = headOf(tagged, `${bindingsOf(component, literals)}${refers.more}${model}`);
  const mark = ` ${SCOPE_MARK}="${component.name}"`;
  // One a person's event opens, with no trigger: its method is called with an event made on it.
  const byEvent =
    open && !stand.trigger && stand.call !== undefined
      ? ` ${OPEN_MARK}="${stand.call}" ${EVENT_MARK}`
      : '';
  const head = `${own}${trigger?.marks ?? byEvent}${fedMark(component)}${stand.template ? '' : mark}>`;
  const holds = partsHeld(component, all).map(({ part }) => part);
  const rows = given === null ? null : rowsMarkup(component, all, tag, null);
  const parts = rows?.markup ?? (given === null ? '' : givenMarkup(given));
  const content = `${holds.map((one) => elementOf(one)).join('')}${parts}${variant.text}`;
  const body = stand.template ? `<div${mark}>${content}</div>` : content;
  const around = wrapped(
    component,
    `${before}${VOID.has(shownTag) ? head : `${head}${body}</${shownTag}>`}`,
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
  if (stand.controlled) imports.push(FORMS);
  const [frameStart = '', frameEnd = ''] = placed(around.tag, ROOT).split(ROOT);
  const set = new Set(literals.map(([member]) => member));
  const reads = readsFor(component, set, open, all);
  const taken = uses.flatMap((one) => one.stand.provides ?? []);
  return { markup, imports, frame: [frameStart, frameEnd], reads, ...providedTo(taken) };
}
