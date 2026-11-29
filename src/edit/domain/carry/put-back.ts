// Put back (plan 31, FX4): an element carried out of one copy of a `.map` (`reads.ts`, mode
// `row`) has its copy's item as `const item = <entry>;` in the body of its thing. Moved to a place
// inside the `.map` callback that binds `item`, or beside the row it returns, it is that copy
// again: the entry goes back into the array at the copy's place, byte for byte as
// `removeItemText` took it, and no element is written there, as the template already renders it.
// Pure: text in, text out.

import { insertItemText } from '../list/items.ts';
import { aroundOf, innerArrayAt, type Level } from '../list/nest.ts';
import { elementSpan } from '../structure/subtree.ts';
import {
  endsLine,
  indentAt,
  lineEndOf,
  lineStartOf,
  newlineOf,
  reindent,
  startsLine,
  withNewline,
} from '../tsx/format.ts';
import { type Splice, spliced } from '../tsx/import-edit.ts';
import { codeNames } from '../tsx/kit-imports.ts';
import { openingTags } from '../tsx/tsx-reader.ts';
import type { OffsetMap, Refusal, Span } from '../types.ts';
import { canonical } from './bring.ts';
import { bodyPieces, type Piece } from './reads.ts';
import { paramText, textOf } from './statements.ts';

/** The target with the entry back; `dropped`: the statements of the source it was bound by. */
export type PutBack = { text: string; moved: OffsetMap; dropped: Piece[] };

type Match = { level: number; param: number; piece: Piece };

/** The template at `root` writes `element`, whatever their indentation. */
function inTemplate(text: string, root: number, element: string): boolean {
  const span = elementSpan(text, root);
  if (span === null) return false;
  const wanted = canonical(element);
  return openingTags(text).some((tag) => {
    if (tag < span.start || tag >= span.end) return false;
    const own = elementSpan(text, tag);
    return own !== null && canonical(text.slice(own.start, own.end)) === wanted;
  });
}

/** The body statements of the element's function that bind what a list's parameter binds. */
function matchesOf(pieces: readonly Piece[], levels: readonly Level[]): Match[] {
  const matched: Match[] = [];
  for (const piece of pieces) {
    if (piece.bound === null) continue;
    const pattern = canonical(piece.bound.pattern);
    for (const [level, { regions, callback }] of levels.entries()) {
      const region = regions[regions.length - 1];
      for (const param of [0, 1]) {
        const written = region === undefined ? null : paramText(region, callback.params, param);
        const same = region !== undefined && written !== null;
        if (same && canonical(textOf(region, written)) === pattern) {
          matched.push({ level, param, piece });
        }
      }
    }
  }
  return matched;
}

/**
 * The put back of the element `from` (its file's text and its span there) to the element at `at`
 * in `text` (inside it or beside it alike), for the copy at `path`: `null` when no `.map` there
 * binds a name a statement of the element's function body binds (no put back: the move goes on
 * as any other). Refused: `scope` when the innermost list there binds no item that body holds,
 * its template does not write the element or no `path` says the copy, and the list readers'
 * refusals for a `path` that names none.
 */
export function putBack(input: {
  text: string;
  at: number;
  from: { text: string; span: Span };
  path: readonly number[] | undefined;
}): PutBack | { refused: Refusal } | null {
  const { text, at, from, path } = input;
  const levels = aroundOf(text, at)?.levels ?? [];
  const matched = matchesOf(bodyPieces(from.text, from.span.start), levels);
  if (matched.length === 0) return null;
  const inner = levels.length - 1;
  const item = matched.find((one) => one.level === inner && one.param === 0)?.piece;
  const root = levels[inner]?.root;
  const bound = item?.bound ?? null;
  if (item === undefined || bound === null || root === undefined) return { refused: 'scope' };
  const element = from.text.slice(from.span.start, from.span.end);
  if (!inTemplate(text, root, element) || path === undefined) return { refused: 'scope' };
  if (path.length !== levels.length) return { refused: 'not-found' };
  const array = innerArrayAt(levels, path.slice(0, -1));
  if (typeof array === 'string') return { refused: array };
  const spot = path[inner] ?? 0;
  const neighbour = array.items[spot] ?? array.items[spot - 1];
  const indent = neighbour === undefined ? item.indent : indentAt(text, neighbour.span.start);
  const value = withNewline(reindent(bound.value, item.indent, indent), newlineOf(text));
  const back = insertItemText(text, array, spot, value);
  if (back === null) return { refused: 'list-item-gone' };
  return { ...back, dropped: [...new Set(matched.map((one) => one.piece))] };
}

/** The statement from `start` to `end`, with its line when it stands alone on one. */
function lineOf(text: string, start: number, end: number): Splice {
  if (!startsLine(text, start) || !endsLine(text, end)) return { start, end, text: '' };
  const lineEnd = lineEndOf(text, end);
  const after = text.startsWith('\r\n', lineEnd) ? 2 : lineEnd < text.length ? 1 : 0;
  return { start: lineStartOf(text, start), end: lineEnd + after, text: '' };
}

/**
 * `text` without the statements `pieces` (each at its `at`) whose names nothing else of it reads;
 * one that is no longer at its place stays, as does one another statement still reads.
 */
export function dropUnread(
  text: string,
  pieces: readonly Piece[],
): { text: string; moved: OffsetMap } {
  const names = codeNames(text);
  const own = pieces.filter((piece) => text.startsWith(piece.text, piece.at));
  const inOwn = (at: number): boolean =>
    own.some((piece) => piece.at <= at && at < piece.at + piece.text.length);
  const splices = own
    .filter((piece) => !names.some((one) => piece.declares.includes(one.name) && !inOwn(one.at)))
    .map((piece) => lineOf(text, piece.at, piece.at + piece.text.length));
  return spliced(text, splices);
}
