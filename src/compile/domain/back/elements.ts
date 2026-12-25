// A component's element in the source's own markup, as a run of the package stands it: its opening
// for a tag, the bindings that give its inputs script literals, a text in each attribute that names
// one of its inputs, the components its inputs take beside it, and the template a definition stands
// on. Shared by the mount (`mount.ts`) and
// the rows a table draws from definitions (`rows.ts`).

import type { IrComponent } from '../ir.ts';
import { fit } from '../selector.ts';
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

/** The opening the stand of `one` writes for `tag`: its first when it has no such tag, on `tag` when it names none. */
export function openingOf({ host, stand }: IrComponent, tag: string): string {
  const opening = stand.opens[Math.max(0, host.tags.indexOf(tag))] ?? `<${tag}`;
  return host.tags.length === 0 ? opening.replace(/^<[\w-]+/, () => `<${tag}`) : opening;
}

/**
 * Whether an attribute an opening of `one` writes (`whole`, of the name `name`) names one of its
 * inputs and has no value.
 */
function bareInput(one: IrComponent): (whole: string, name: string) => boolean {
  const inputs = new Set(Object.values(one.stand.gives).map(([before]) => before));
  return (whole, name) => !whole.includes('=') && inputs.has(` [${name}]="`);
}

/**
 * That opening for an example given `more`: where the inputs given there answer an alternative of
 * the selector by themselves, the bare inputs its own alternative asks for are left out, as the
 * example's user writes the one form and not both.
 */
export function formOf(one: IrComponent, tag: string, more: string): string {
  const opening = openingOf(one, tag);
  const given = [...more.matchAll(GIVEN)].map(([, name = '']) => name);
  if (fit(one.selector, tag, given, []) === 0) return opening;
  const bare = bareInput(one);
  return opening.replace(ATTRIBUTE, (whole, name: string) => (bare(whole, name) ? '' : whole));
}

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

/** The directives of the package a tag of `one` alone matches: they stand on its element with it. */
export const onTag = (
  one: IrComponent,
  all: Pick<ReadonlyMap<string, IrComponent>, 'get'>,
): IrComponent[] =>
  [
    ...new Set([
      ...Object.keys(one.host.directives ?? {}),
      ...Object.values(one.host.onTag ?? {}).flat(),
    ]),
  ]
    .flatMap((name) => all.get(name) ?? [])
    .filter(
      (other) =>
        other.exported && one.host.tags.some((tag) => fit(other.selector, tag, [], []) > 0),
    );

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
  const bare = bareInput(one);
  return [...(one.stand.opens[0] ?? '').matchAll(ATTRIBUTE)]
    .flatMap(([whole, name = '']) => (bare(whole, name) ? [` ${name}="${label(one.name)}"`] : []))
    .join('');
}
