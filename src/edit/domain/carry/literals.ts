// A detached copy of a part of a list row (a copy of one drawn row, not of the template): each
// place of the subtree that reads a name the board cannot bind gets the value the pressed copy
// had there, written as code, and the copy remembers what it replaced (`Recorded`). A place is
// an attribute's `{…}` or a child `{…}`, the outermost first. A place with no value, and a part of
// a value that names an element nothing of the file or the kit has, is written as `null`: the copy
// draws without that piece, and is never refused for it. Put back gives each literal still equal
// to the value written its expression back (`restoreReads`). The values come from the frame,
// which is not trusted: `literalText` is the only place a value becomes code.
// Pure: text in, text out.

import { MAX_EXPRESSION, type ReadValue, type Recorded } from '../../../shared/index.ts';
import { aroundOf } from '../list/nest.ts';
import { bindingOf } from '../list/scope.ts';
import { type ChildKind, childrenOf } from '../structure/subtree.ts';
import { elementEnd, openAt, openingTags } from '../tsx/tsx-reader.ts';
import type { Refusal, Span } from '../types.ts';
import { readNeeds } from './reads.ts';

/** A value the pressed copy had: `at` is the `<` of its element in the text. */
export type PlaceRead = { at: number; slot: string | number; value: ReadValue };

/** A `{…}` of an element, or a child: `slot` is the attribute's name or the child's index. */
type Slotted = { span: Span; slot: string | number; kind: ChildKind; text: string };

/** A string an attribute can hold in quotes as it is: no entity, no brace, no tag, one line. */
const PLAIN = /^[^"&\\<>{}\r\n]*$/;
/** A `{…}` that holds nothing but comments makes no child. */
const EMPTY = /^\{(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*)*\}$/;

/** `value` as an expression: JSON for a plain value, `[…]`, `{…}` and `<Name …>` for the rest. */
function codeOf(value: ReadValue): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(codeOf).join(', ')}]`;
  if ('fields' in value) {
    const fields = Object.entries(value.fields).map(
      ([name, one]) => `${JSON.stringify(name)}: ${codeOf(one)}`,
    );
    return `{${fields.join(', ')}}`;
  }
  const attrs = Object.entries(value.props).map(
    ([name, one]) => ` ${name}=${literalText(name, one)}`,
  );
  const open = `<${value.element}${attrs.join('')}`;
  const children = value.children.map((one) => literalText(0, one)).join('');
  return children === '' ? `${open} />` : `${open}>${children}</${value.element}>`;
}

/** How `value` is written at `slot`: a plain attribute string in quotes, anything else as code. */
export function literalText(slot: string | number, value: ReadValue): string {
  return typeof slot === 'string' && typeof value === 'string' && PLAIN.test(value)
    ? `"${value}"`
    : `{${codeOf(value)}}`;
}

/** `value` with each element `named` does not take written as `null`, at any depth. */
function known(value: ReadValue, named: (name: string) => boolean): ReadValue {
  if (value === null || typeof value !== 'object') return value;
  const each = (one: ReadValue): ReadValue => known(one, named);
  const all = (from: { [name: string]: ReadValue }): { [name: string]: ReadValue } =>
    Object.fromEntries(Object.entries(from).map(([name, one]) => [name, each(one)]));
  if (Array.isArray(value)) return value.map(each);
  if ('fields' in value) return { fields: all(value.fields) };
  if (!named(value.element)) return null;
  return { element: value.element, props: all(value.props), children: value.children.map(each) };
}

/** A JSX text as its children array holds it: lines trimmed at their joins, blank lines dropped. */
function jsxText(raw: string): string {
  const lines = raw.split(/\r\n|\n|\r/);
  let last = 0;
  lines.forEach((line, i) => {
    if (/[^ \t]/.test(line)) last = i;
  });
  let out = '';
  lines.forEach((line, i) => {
    let part = line.replace(/\t/g, ' ');
    if (i > 0) part = part.replace(/^ +/, '');
    if (i < lines.length - 1) part = part.replace(/ +$/, '');
    if (part !== '') out += i === last ? part : `${part} `;
  });
  return out;
}

/** The children of the element at `at` as its children array counts them, each with its index. */
function childSlots(text: string, at: number): Slotted[] {
  const open = openAt(text, at);
  const end = elementEnd(text, at);
  if (open === null || open.selfClosing || end < 0) return [];
  const close = text.lastIndexOf('</', end - 1);
  const slots: Slotted[] = [];
  let from = open.end;
  const run = (to: number): void => {
    const cleaned = jsxText(text.slice(from, to));
    const span = { start: from, end: to };
    if (cleaned !== '') slots.push({ span, slot: slots.length, kind: 'text', text: cleaned });
  };
  for (const child of childrenOf(text, at) ?? []) {
    if (child.kind === 'text') continue;
    run(child.span.start);
    const written = text.slice(child.span.start, child.span.end);
    if (child.kind === 'element' || !EMPTY.test(written)) {
      slots.push({ span: child.span, slot: slots.length, kind: child.kind, text: written });
    }
    from = child.span.end;
  }
  run(close);
  return slots;
}

/** The written values of the attributes of the element at `at`, by name. */
function attrValues(text: string, at: number): Slotted[] {
  return (openAt(text, at)?.attrs ?? []).flatMap((attr) => {
    if (attr.value === null) return [];
    const written = text.slice(attr.value.start, attr.value.end);
    return [{ span: attr.value, slot: attr.name, kind: 'expr' as const, text: written }];
  });
}

/** A place to write: the `<` of its element, its span, the literal, and what it records. */
type Chosen = {
  tag: number;
  span: Span;
  literal: string;
  slot: string | number;
  value: ReadValue;
};

/**
 * The subtree `span` of `text` with each place that reads a name nothing brings (`readNeeds` of
 * that place alone answers `scope`) written as the value `reads` give for it, with only the
 * elements whose name the file binds, the kit has or is a tag, and that then come along. A place
 * with no value, a child whose neighbouring texts are not the copy's, and a value whose names
 * cannot come are written as `null`. An expression too long to remember, or any other refusal,
 * refuses. `element` of each record counts the opening tags of the new source.
 */
export function literalize(input: {
  text: string;
  span: Span;
  reads: readonly PlaceRead[];
  path: readonly number[] | undefined;
  kitNames: ReadonlySet<string>;
  drawnWith: readonly string[];
}): { text: string; span: Span; source: string; replaced: Recorded[] } | { refused: Refusal } {
  const { text, span, reads, path, kitNames, drawnWith } = input;
  const tags = openingTags(text).filter((at) => span.start <= at && at < span.end);
  const chosen: Chosen[] = [];
  const inChosen = (at: number): boolean =>
    chosen.some((one) => one.span.start <= at && at < one.span.end);
  const readAt = (tag: number, slot: string | number): PlaceRead | undefined =>
    reads.find((read) => read.at === tag && read.slot === slot);
  /**
   * `value` as `place` of the element at `tag` can hold it: what it names is bound there and
   * comes along, else `null`.
   */
  const bound = (tag: number, place: Slotted, value: ReadValue): ReadValue => {
    if (value === null || typeof value !== 'object') return value;
    const { start, end } = place.span;
    const regions = aroundOf(text, tag)?.regions ?? [];
    const named = (name: string): boolean =>
      /^[a-z]/.test(name) || kitNames.has(name) || bindingOf(regions, name, start) !== null;
    const written = known(value, named);
    const literal = literalText(place.slot, written);
    const trial = readNeeds({
      text: text.slice(0, start) + literal + text.slice(end),
      span: { start, end: start + literal.length },
      path,
      kitNames,
      drawnWith,
    });
    return 'refused' in trial ? null : written;
  };
  for (const tag of tags) {
    if (inChosen(tag)) continue;
    const children = childSlots(text, tag);
    // A child's index is the copy's only when every text beside it is the copy's too.
    const aligned = children.every((one) => {
      const read = one.kind === 'text' ? readAt(tag, one.slot) : undefined;
      return read === undefined || read.value === one.text;
    });
    const places = [...attrValues(text, tag), ...children].filter(
      (one) => one.kind === 'expr' && one.text.startsWith('{'),
    );
    for (const place of places) {
      const trial = readNeeds({ text, span: place.span, path, kitNames, drawnWith });
      if (!('refused' in trial)) continue;
      if (trial.refused !== 'scope') return trial;
      // What the record cannot hold, Put back could not give back.
      if (place.text.length > MAX_EXPRESSION) return { refused: 'scope' };
      const read = typeof place.slot === 'number' && !aligned ? undefined : readAt(tag, place.slot);
      const value = read === undefined ? null : bound(tag, place, read.value);
      const literal = literalText(place.slot, value);
      chosen.push({ tag, span: place.span, literal, slot: place.slot, value });
    }
  }
  let next = text;
  for (const one of [...chosen].sort((a, b) => b.span.start - a.span.start)) {
    next = next.slice(0, one.span.start) + one.literal + next.slice(one.span.end);
  }
  const end = span.end + next.length - text.length;
  const source = next.slice(span.start, end);
  /** Where `at` of `text` is in `next`: moved by each literal written before it. */
  const nowAt = (at: number): number =>
    chosen
      .filter((one) => one.span.end <= at)
      .reduce((to, one) => to + one.literal.length - (one.span.end - one.span.start), at);
  // A literal may hold tags of its own, so the ordinals are read from the new source.
  const now = openingTags(next).filter((at) => span.start <= at && at < end);
  const replaced = chosen.map((one) => ({
    element: now.indexOf(nowAt(one.tag)),
    slot: one.slot,
    expression: text.slice(one.span.start, one.span.end),
    value: one.value,
  }));
  return { text: next, span: { start: span.start, end }, source, replaced };
}

/**
 * `source` with each recorded place whose text is still the literal written there given its
 * expression back, from the last element to the first so that a restored expression holding tags
 * moves no ordinal still to come. A place changed since, or not found, is left as it is.
 */
export function restoreReads(source: string, restore: readonly Recorded[]): string {
  let text = source;
  for (const one of [...restore].sort((a, b) => b.element - a.element)) {
    const at = openingTags(text)[one.element];
    if (at === undefined) continue;
    const places = typeof one.slot === 'string' ? attrValues(text, at) : childSlots(text, at);
    const place = places.find((candidate) => candidate.slot === one.slot);
    if (place === undefined) continue;
    const { start, end } = place.span;
    if (text.slice(start, end) !== literalText(one.slot, one.value)) continue;
    text = text.slice(0, start) + one.expression + text.slice(end);
  }
  return text;
}
