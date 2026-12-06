// What an example draws where it stands. An element hidden at rest shows nothing, and so does one
// of its own tag with nothing in it and nothing that styles it: that example is not compared, and
// says why. A table part stands only inside the table HTML keeps it in, and text, or a part on a
// template a table part draws, in a cell; an element HTML refuses in a table part stands there in
// a template, which both sides keep.

import type { IrComponent, IrExpr, IrNode } from '../ir.ts';
import { childLists } from '../ir-walk.ts';
import { headsOf, stylesHost } from '../owners.ts';
import { type Catalog, each } from './names.ts';

/** The example's own element as the original draws it. */
type Drawn = { tag: string; classes: string[]; attributes: [string, string][]; inner: string };

/** An at-rule's block with the rules in it: what it holds applies only where its condition does. */
const AT_RULE = /@[^{};]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g;

/**
 * Whether a rule of `css` outside any at-rule, whose selector is the element alone by its own tag
 * or a class, hides it.
 */
function hiddenBySheet(css: string, drawn: Drawn): boolean {
  const alone = new Set([
    ...(drawn.tag.includes('-') ? [drawn.tag] : []),
    ...drawn.classes.map((name) => `.${name}`),
  ]);
  let bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // An at-rule inside another is taken out first, then the one around it.
  for (let last = ''; last !== bare; ) {
    last = bare;
    bare = bare.replace(AT_RULE, '');
  }
  return [...bare.matchAll(/([^{};]*)\{([^{}]*)\}/g)].some(
    ([, selectors = '', block = '']) =>
      /(?:^|;)\s*display\s*:\s*none\s*(?:!important\s*)?(?:;|$)/i.test(block) &&
      selectors.split(',').some((selector) => alone.has(selector.trim())),
  );
}

/** Whether a style sets a property of the element itself; a custom property alone gives no box. */
const setsOwn = (style: string): boolean =>
  style.split(';').some((one) => one.includes(':') && !one.trim().startsWith('--'));

/** Why the example's own element shows nothing where it stands; null when it shows something. */
export function shownNothing(
  component: IrComponent,
  catalog: Catalog,
  drawn: Drawn,
): string | null {
  const names = drawn.attributes.map(([name]) => name);
  if (names.includes('hidden') || hiddenBySheet(component.styles.join('\n'), drawn))
    return 'its element is hidden where it stands';
  const styled =
    drawn.classes.length > 0 ||
    drawn.attributes.some(([name, value]) => name === 'style' && setsOwn(value)) ||
    catalog.owners(component).length > 0 ||
    stylesHost(headsOf(component.styles.join('\n')), component.host);
  return drawn.tag.includes('-') && drawn.inner.trim() === '' && !styled
    ? 'it draws nothing where it stands'
    : null;
}

/** The parts HTML keeps in each table part; it moves any other element out. */
const PARTS = new Map([
  ['table', ['caption', 'colgroup', 'thead', 'tbody', 'tfoot']],
  ['tbody', ['tr']],
  ['thead', ['tr']],
  ['tfoot', ['tr']],
  ['tr', ['td', 'th']],
]);

/** The table parts: each keeps only its own parts. */
export const TABLE_PARTS: readonly string[] = [...PARTS.keys()];

/** The elements HTML keeps where they stand, in a table part too. */
const ANYWHERE = new Set(['template', 'script', 'style']);

/** Whether HTML moves an element of `tag` out of a `parent` it stands in. */
export const refusedIn = (parent: string, tag: string): boolean =>
  !ANYWHERE.has(tag) && PARTS.get(parent)?.includes(tag) === false;

/**
 * An element HTML refuses where it stands, in a template there: the original's page puts what the
 * template holds before it (`IN_PLACE`), as the copy's runtime makes the element beside its own.
 */
export const IN_PLACE = 'data-kv-in-place';
export const inTemplate = (html: string): string => `<template ${IN_PLACE}>${html}</template>`;

/** The elements that hold nothing: no tag closes them. */
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));

/** A comment, or a tag with its attributes: its `/` when it closes, and its name. */
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][^\s/>]*)(?:[^>"']|"[^"]*"|'[^']*')*>/g;

/**
 * Markup a page gave of its own elements (each closed by its own tag), with each element HTML
 * refuses where it stands put in a template there (`inTemplate`): read again, it stands where the
 * page drew it, not moved out before the table.
 */
export function keptInPlace(markup: string): string {
  const open: { tag: string; refused: boolean }[] = [];
  return markup.replace(TAG, (all: string, close?: string, name?: string) => {
    if (name === undefined) return all;
    if (close === '/') return open.pop()?.refused ? `${all}</template>` : all;
    const tag = name.toLowerCase();
    const refused = refusedIn(open.at(-1)?.tag ?? '', tag);
    if (VOID.has(tag)) return refused ? inTemplate(all) : all;
    open.push({ tag, refused });
    return refused ? `<template ${IN_PLACE}>${all}` : all;
  });
}

/** The parents HTML keeps a table part in, from the outside in. */
const AROUND = new Map([
  ['tbody', ['table']],
  ['thead', ['table']],
  ['tfoot', ['table']],
  ['tr', ['table', 'tbody']],
  ['td', ['table', 'tbody', 'tr']],
  ['th', ['table', 'tbody', 'tr']],
]);

/** The parts between a table part and the text it holds, from the outside in. */
const WITHIN = new Map([
  ['table', ['tbody', 'tr', 'td']],
  ['tbody', ['tr', 'td']],
  ['thead', ['tr', 'td']],
  ['tfoot', ['tr', 'td']],
  ['tr', ['td']],
]);

/** `inner` inside the elements `tags` names, the first outermost. */
const wrapped = (tags: string[], inner: string): string =>
  tags.reduceRight((html, tag) => `<${tag}>${html}</${tag}>`, inner);

/** An element of `tag`, as markup, inside the parents HTML keeps it in. */
export const placed = (tag: string, markup: string): string =>
  wrapped(AROUND.get(tag) ?? [], markup);

/**
 * Text, as markup, inside the parts an element of `tag` holds text in. Markup that opens with an
 * element `tag` keeps (a row's cell) needs none.
 */
export function held(tag: string, text: string): string {
  const first = /^<([\w-]+)/.exec(text)?.[1];
  const kept = first !== undefined && !refusedIn(tag, first);
  return kept ? text : wrapped(WITHIN.get(tag) ?? [], text);
}

/** True when `expr` reads what the slot `slot` of a template is given. */
function readsSlot(expr: IrExpr, slot: string | null | undefined): boolean {
  let found = false;
  each(expr, (one) => {
    found ||= one.kind === 'read' && one.from === 'slot' && one.name === slot;
  });
  return found;
}

/**
 * True when the view of `component` draws content of its own in place of the template its slot
 * `slot` is given: a condition of more than one branch tests that template, so without it another
 * branch draws.
 */
export function inPlaceOfOwn(component: IrComponent, slot: string | null): boolean {
  const inside = (nodes: IrNode[]): boolean =>
    nodes.some(
      (node) =>
        (node.kind === 'if' &&
          node.branches.length > 1 &&
          node.branches.some(({ test }) => test !== null && readsSlot(test, slot))) ||
        childLists(node).some(inside),
    );
  return inside(component.template);
}

/**
 * `markup`, what stands in `container` on the template it draws what stands in it from
 * (`stand.named`), inside the parts the element around that template's outlet holds text in
 * (`held`): a table part keeps only its own parts, on both sides.
 */
export function onNamed(container: IrComponent, markup: string): string {
  const { named } = container.stand;
  const slot = container.slots.find((one) => one.template !== undefined && one.template === named);
  const around = (nodes: IrNode[], parent: string): string | null => {
    for (const node of nodes) {
      if (node.kind === 'outlet' && readsSlot(node.expr, slot?.name)) return parent;
      const tag = node.kind === 'element' || node.kind === 'component' ? node.tag : parent;
      for (const children of childLists(node)) {
        const found = around(children, tag);
        if (found !== null) return found;
      }
    }
    return null;
  };
  return held(around(container.template, '') ?? '', markup);
}
