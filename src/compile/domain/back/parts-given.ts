// The parts a component holds in its content and the parts a parent of the package gives it, in the
// source's own markup (`mount.ts` stands an example with them).

import type { IrComponent } from '../ir.ts';
import { alternatives, fit } from '../selector.ts';
import { itemsOf } from './at-rest.ts';
import { definedBy, elementOf, ITEM, scriptText } from './elements.ts';
import { label } from './names.ts';
import { EACH, fieldsOf } from './reads.ts';
import { takesChildren } from './view.ts';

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
  /** The tag the part stands on, when it is not its first (`tagIn`). */
  tag: string | null;
};

/**
 * The tag of `part` a slot of `component` that asks for a part by its tag takes, when that is not
 * the part's first, which no slot takes then; null for a part that stands on its first.
 */
function tagIn(component: IrComponent, part: IrComponent): string | null {
  const taken = alternatives(part.selector).find(({ tag, attributes, classes }) =>
    component.slots.some(
      ({ select }) => select !== null && fit(select, tag ?? 'div', attributes, classes) > 0,
    ),
  );
  return taken === undefined || taken.tag === part.host.tags[0] ? null : taken.tag;
}

/**
 * The first component whose every match a content query of `component` keeps (`finds`) that stands
 * in it, or may be held in it, and goes into its content: no slot of its own asks for it. Undefined
 * when none, and for one given a list of items (`itemsOf`), which holds those.
 */
function keptIn(component: IrComponent, all: ReadonlyMap<string, IrComponent>): string | undefined {
  if (!takesChildren(component) || Object.keys(itemsOf(component)).length > 0) return undefined;
  return component.stand.finds?.find((name) => {
    const part = all.get(name);
    return (
      part !== undefined &&
      (part.stand.inside ?? part.stand.holder) === component.name &&
      !component.slots.some(({ select }) => select !== null && asks(select, part))
    );
  });
}

/**
 * What a parent of the package fills `component` with: three of the part its definition draws for
 * each item of its list (`defines`), of the part whose members its drawing reads (`queried`), of
 * the part whose template of its content it draws (`drawsTemplatesOf`), or, for one a trigger
 * opens, of the part its content query asks for (`asks`), each with its label numbered; else one of
 * the part its class cannot start without (`requires`), with no text; else three of the part a
 * content query keeps that stands in it (`keptIn`). Null for any other, and for one whose part or
 * definition is none of the package's components.
 */
export function partsGiven(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): Given | null {
  const { defines, asks, trigger, queried, requires, drawsTemplatesOf } = component.stand;
  const definition = defines === undefined ? null : all.get(defines.definition);
  const three =
    defines?.part ??
    queried?.part ??
    drawsTemplatesOf ??
    (trigger ? asks : undefined) ??
    (requires === undefined ? keptIn(component, all) : undefined);
  const part = all.get(three ?? requires ?? '');
  if (part === undefined || definition === undefined) return null;
  const read = fieldsOf(component, 'open').get(queried?.member ?? '') ?? [];
  const named = part.props.flatMap(({ name, kind }) =>
    kind === 'string' && read.some((path) => path[0] === EACH && path[1] === name) ? [name] : [],
  );
  const texts = three === undefined ? [''] : [1, 2, 3].map((at) => `${label(part.name)} ${at}`);
  return { part, texts, named, definition, tag: tagIn(component, part) };
}

/**
 * The parts a parent gives, in the source's own markup: the part on the template of its
 * definition, which draws it for each item of the list and hands it the item; else the parts, each
 * with its text, in itself and in each input `named`, on the tag it stands on (`tag`).
 */
export function givenMarkup({ part, texts, named, definition, tag }: Given): string {
  const inputs = (text: string): string =>
    named.map((name) => part.stand.gives[name]?.join(scriptText(text)) ?? '').join('');
  if (definition === null)
    return texts.map((text) => elementOf(part, text, inputs(text), tag ?? undefined)).join('');
  return definedBy(definition, elementOf(part, `{{ ${ITEM} }}`), true);
}
