// The directives of the package a copy's own tag brings, which stand on its element with its class:
// what they take and tell are props of the copy too, as a person writes them on that one element,
// and the copy hands each on to the directive (`directed` of the class runtime).

import type { IrComponent } from '../../ir.ts';
import { onTag } from '../elements.ts';
import { type Catalog, eventName, propNames, slotProp } from '../names.ts';
import { key, quote } from '../view-script.ts';

/** Those directives, in the package's order. */
export const broughtTo = (component: IrComponent, catalog: Catalog): IrComponent[] =>
  onTag(component, { get: catalog.component });

/** Each prop the copy takes for them alone, none its component has of its own, with its type. */
export function propsOnTag(component: IrComponent, catalog: Catalog): Map<string, string> {
  const own = new Set([
    ...propNames(component).values(),
    ...component.events.map((event) => eventName(event.source)),
    ...component.slots.flatMap(({ name }) => (name === null ? [] : [slotProp(name)])),
  ]);
  const taken = broughtTo(component, catalog).flatMap((one): [string, string][] => {
    const names = propNames(one);
    return [
      ...one.props.map(({ name, kind }): [string, string] => [names.get(name) ?? name, kind]),
      ...one.events.map(({ source }): [string, string] => [
        eventName(source),
        '(...args: unknown[]) => void',
      ]),
    ];
  });
  return new Map(taken.filter(([name]) => !own.has(name)));
}

/**
 * An entry for `member` where the copy is given `prop`, and none where it is not: the view that
 * draws the copy may hand the directive its own.
 */
const whereGiven = (prop: string, member: string, value: string): string =>
  `...(${quote(prop)} in given ? { ${key(member)}: ${value} } : {})`;

/** What the copy hands the inputs of `directive`, by member: the read of each prop it is given. */
export function inputsOnTag(directive: IrComponent): string[] {
  const names = propNames(directive);
  return directive.props.map(({ name }) => {
    const local = names.get(name) ?? name;
    return whereGiven(local, name, `() => given.${local}`);
  });
}

/** What hears the outputs of `directive`, by member: each callback the copy is given. */
export const heardOnTag = (directive: IrComponent): string[] =>
  directive.events.map(({ name, source }) => {
    const local = eventName(source);
    return whereGiven(local, name, `given.${local}`);
  });
