// A component's element in the source's own markup, as a run of the package stands it: its opening
// for a tag, the bindings that give its inputs script literals, a text in each attribute that names
// one of its inputs, the components its inputs take beside it, and the template a definition stands
// on. Shared by the mount (`mount.ts`) and
// the rows a table draws from definitions (`rows.ts`).

import type { IrComponent } from '../ir.ts';
import { ATTRIBUTE, label } from './names.ts';
import { VOID } from './original.ts';

/** The name a definition hands each item of the list by. */
export const ITEM = 'kvItem';

/**
 * A text as a single-quoted script literal. A double quote and an ampersand are written as escapes:
 * the first would close the attribute the literal stands in, the second could start an entity.
 */
export const scriptText = (text: string): string => {
  const inner = JSON.stringify(text).slice(1, -1);
  const safe = inner.replaceAll('\\"', '\\u0022').replaceAll('&', '\\u0026').replaceAll("'", "\\'");
  return `'${safe}'`;
};

/** What the source's markup gives an input, bound (` [name]="`) or as a text (` name="`): its name. */
const GIVEN = / \[?([\w$.-]+)\]?="/g;

/**
 * `opening` and `more` after it, without each attribute of the opening that `more` gives again:
 * the framework gives an input the text of the attribute of its name first, ahead of the binding,
 * and a bound name stands for the selector's attribute as well.
 */
export function headOf(opening: string, more: string): string {
  const bound = new Set([...more.matchAll(GIVEN)].map(([, name = '']) => name.toLowerCase()));
  const kept = opening.replace(ATTRIBUTE, (whole, name: string) =>
    bound.has(name.toLowerCase()) ? '' : whole,
  );
  return `${kept}${more}`;
}

/** The opening the stand of `one` writes for `tag`: its first when it has no such tag. */
export const openingOf = (one: IrComponent, tag: string): string =>
  one.stand.opens[Math.max(0, one.host.tags.indexOf(tag))] ?? `<${tag}`;

/**
 * A component's element as its stand opens it for `tag` (its first), `more` added to its opening,
 * holding `inner`.
 */
export function elementOf(
  one: IrComponent,
  inner = '',
  more = '',
  tag = one.host.tags[0] ?? 'div',
): string {
  const head = `${headOf(openingOf(one, tag), more)}>`;
  return VOID.has(tag) ? head : `${head}${inner}</${tag}>`;
}

/** An opening on a template: `<div wdRowDef` stands as `<ng-template wdRowDef`. */
export const onTemplate = (opening: string): string =>
  opening.replace(/^<[\w-]+/, () => '<ng-template');

/**
 * A definition on the template it takes, holding `inner`, `more` on its opening. One drawn for each
 * item of a list (`each`) hands what it holds the item (`ITEM`).
 */
export const definedBy = (
  definition: IrComponent,
  inner: string,
  each: boolean,
  more = '',
): string => {
  const given = `${each ? ` let-${ITEM}` : ''}${more}`;
  return `${headOf(onTemplate(definition.stand.opens[0] ?? '<div'), given)}>${inner}</ng-template>`;
};

/** The bindings that give `one` each script literal, by member; a member with no input gives none. */
export const bindingsOf = (one: IrComponent, literals: readonly [string, string][]): string =>
  literals
    .map(([member, literal]) => {
      const around = one.stand.gives[member];
      return around === undefined ? '' : `${around[0]}${literal}${around[1]}`;
    })
    .join('');

/** The element an opening (`stand.forms`) makes, holding nothing. */
export function emptyOf(opening: string): string {
  const tag = /^<([\w-]+)/.exec(opening)?.[1] ?? 'div';
  return VOID.has(tag) ? `${opening}>` : `${opening}></${tag}>`;
}

/**
 * The attribute on the component a run of the package feeds through a service's stream; its value
 * is what the run calls, as JSON.
 */
const FEED_MARK = 'data-kv-feed';

/**
 * The mark on the opening of one a service's stream feeds (`stand.fed`): the service, its method,
 * what the method is given and the example's text, in single quotes, as JSON holds none. Nothing
 * for any other.
 */
export const fedMark = (one: IrComponent): string =>
  one.stand.fed === undefined
    ? ''
    : ` ${FEED_MARK}='${JSON.stringify({ ...one.stand.fed, text: label(one.name) })}'`;

/** The reference the source's markup gives a component that stands beside the example. */
export const referenceOf = (name: string): string => `kv${name}`;

/**
 * What gives `one` each component of the package its class needs (`stand.refers`): the bindings,
 * each to the reference of one that stands beside the example, and those components.
 */
export function referred(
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
 * Each attribute the opening of `one` writes without a value that names one of its inputs, given
 * the component's name as its text. The framework sets such an input as it makes the element,
 * ahead of what the element holds, whose class may read it as it starts; a binding sets it later.
 */
export function namesOf(one: IrComponent): string {
  const bound = new Set(Object.values(one.stand.gives).map(([before]) => before));
  return [...(one.stand.opens[0] ?? '').matchAll(ATTRIBUTE)]
    .flatMap(([whole, name = '']) =>
      whole.includes('=') || !bound.has(` [${name}]="`) ? [] : [` ${name}="${label(one.name)}"`],
    )
    .join('');
}
