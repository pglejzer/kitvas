// The editor's messages between the draft page and its current frame (plan 13, C4). Like the rest
// of the channel, every message is checked for its shape before it is used, on both sides, and
// nothing a frame sends is put into the page as markup. `protocol.ts` hands edit types to these
// parsers.
//
// The page owns the selection and the history; the frame only reports what the person did in it
// (a click, a key, a finished inline text) and draws what the page tells it (outlines, previews).

import { PROP_NAME } from '../../src/edit/domain/op-limits.ts';
import { isRecord as isObject } from '../../src/shared/values/guards.ts';
import { MAX_LIST_DEPTH, MAX_LIST_PLACE } from '../../src/shared/values/paths.ts';
import type { RowEvidence } from '../../src/shared/values/reads.ts';
import { MAX_PARTS } from '../../src/studio/api/requests/request-limits.ts';
import { isCount, isId, isText, itemUpTo } from './guards.ts';
import { rowEvidence } from './read-guards.ts';
import {
  isPath,
  parseStructureFrame,
  parseStructureStudio,
  STRUCTURE_FRAME_TYPES,
  STRUCTURE_STUDIO_TYPES,
  type StructureFrameMessage,
  type StructureStudioMessage,
} from './structure-protocol.ts';

const PROPERTY = /^[a-z][a-z-]{0,47}$/;
/** `CLASS_NAME` of `src/edit/domain/ops.ts`: BEM names such as `plans__card` too. */
const CLASS = /^[a-z][a-z0-9_-]{0,63}$/;

export const MAX_SELECTED = 200;
/**
 * One rendered copy of an element. `item`: its place among the elements that carry `id`, in
 * document order, from 0; left out when one element carries the id. `path`: its place in each
 * `.map` list around it, outer first (ADR 0060); left out when it stands in no list or the
 * frame cannot count one of them.
 */
export type CopyRef = { id: string; item?: number; path?: number[] };
/** The most copies one message names. */
export const MAX_COPIES = 200;
export const MAX_NODES = 2000;
export const MAX_NAME = 80;
/** The longest first class a tree node carries (plan 18f). */
export const MAX_CLASS = 40;
export const MAX_INLINE_TEXT = 2000;
export const MAX_STYLES = 40;
export const MAX_STYLE_VALUE = 200;
export const MAX_PREVIEW = 40;

/** A style or prop value a preview carries: short, nothing that ends a declaration or is markup. */
export const isPreviewValue = (value: unknown): value is string =>
  isText(value, MAX_STYLE_VALUE) && !/[;{}<>]/.test(value);

/** Keys the frame passes on while edit mode is on and focus is in the frame. */
export const EDIT_KEYS = [
  'clear',
  'parent',
  'child',
  'undo',
  'redo',
  // Structure (spec 4b): Delete, Ctrl+D, Ctrl+C, Ctrl+X, Ctrl+V, Alt+Up, Alt+Down, Ctrl+G,
  // Ctrl+Shift+G, Shift+F10 or the menu key.
  'delete',
  'duplicate',
  'copy',
  'cut',
  'paste',
  'move-up',
  'move-down',
  'wrap',
  'unwrap',
  'menu',
  // Ctrl or Cmd with A (ADR 0065): the siblings of the selected element, or the page's sections.
  'select-all',
  // Plan 19: Ctrl or Cmd with K puts the cursor in the ask bar; the left and right arrows flip
  // the variant on the canvas while its pill shows.
  'ask',
  'variant-prev',
  'variant-next',
] as const;
export type EditKey = (typeof EDIT_KEYS)[number];

/** One element of the layers tree, in document order. */
export type TreeNode = {
  id: string;
  /** The nearest enclosing `[data-ks]` element's id; `null` at the top. */
  parent: string | null;
  /** An explicit name (`aria-label`), else the first heading inside, else its text, else the tag. */
  name: string;
  /** Elements in the page with this id: more than 1 for an item of a mapped list. */
  count: number;
  /** The element's first class, cut to `MAX_CLASS` characters; `null` with none. Absent in older data. */
  cls?: string | null;
};

/**
 * A change shown in the frame at once, before the build confirms it (task E2). `item`: the copy
 * (its place among the elements that carry `id`, as in `select`'s `copies`) the change shows on,
 * and only on it; left out, every copy shows it. A prop is written on the tag, so it shows on
 * every copy whatever `item` says.
 */
export type PreviewChange = { id: string; item?: number } & (
  | { kind: 'text'; value: string }
  | { kind: 'style'; property: string; value: string }
  | { kind: 'class'; className: string; on: boolean }
  | { kind: 'prop'; name: string; value: string }
);

/**
 * One element Claude's mark goes on: every copy of `id`. `label`: the words on the mark's tag, the
 * studio's, never the frame's; empty for a mark without a tag.
 */
export type ClaudeMark = { id: string; motion: boolean; label: string; tone: number };
/** The most marks one message names. */
export const MAX_CLAUDE_MARKS = 200;

/** The keys held during a click, as a mouse event has them. */
export type ClickKeys = { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean };

/**
 * A click held with Shift, Ctrl or Cmd adds to the selection, or takes a selected element out:
 * a pick's `add`, in the frame and in the layers alike.
 */
export const addsToSelection = (click: ClickKeys): boolean =>
  click.shiftKey || click.ctrlKey || click.metaKey;

/** What a pick says of the click: the element, the add modifier, a double click. */
export type PickLike = { id: string | null; add: boolean; double: boolean };

/** The element a pick opens an inline text edit on: a double click's, never one with `add`. */
export const textEditOf = (pick: PickLike): string | null =>
  pick.double && !pick.add ? pick.id : null;

type Head = { kitvas: 1; channel: string };

export type EditFrameMessage =
  | StructureFrameMessage
  | (Head &
      /**
       * `item` (spec 4c, goal 9): which rendered copy of `id` was picked when several elements
       * carry it (a `.map`), counted in document order from 0; absent when only one does.
       * `path` (ADR 0065): the picked copy's place in each `.map` list around it, outer first, as
       * a `CopyRef` has it.
       */
      (
        | {
            type: 'pick';
            id: string | null;
            add: boolean;
            double: boolean;
            item?: number;
            path?: number[];
          }
        | { type: 'hovered'; id: string | null }
        | { type: 'key'; key: EditKey }
        | { type: 'tree'; request: number; nodes: TreeNode[] }
        | {
            type: 'inspected';
            request: number;
            id: string;
            found: boolean;
            styles: Record<string, string>;
          }
        /**
         * The end of an inline text edit; `value: null` when the person cancelled it. `before`:
         * the text the editor started from (ADR 0060), the `before` of the op that writes it.
         */
        | { type: 'text'; id: string; value: string | null; before?: string }
        /**
         * The answer to `locate-copy` (ADR 0060): the copy's place among the copies of each root,
         * outer first, and the text it shows. `path: null` when a root around it is not there;
         * `text: null` when the copy is not there or holds elements, so it cannot be typed in.
         */
        | {
            type: 'copy-located';
            request: number;
            id: string;
            path: number[] | null;
            text: string | null;
          }
        /** The answer to `read-row`: the row of a list the copy is in, `null` for none. */
        | { type: 'row-read'; request: number; id: string; row: RowEvidence | null }
      ));

export type EditStudioMessage =
  | StructureStudioMessage
  | (Head &
      (
        | { type: 'edit'; on: boolean }
        /** A message is at work: nothing is picked, dragged or outlined, and the page scrolls. */
        | { type: 'held'; on: boolean }
        /**
         * `copies` (ADR 0065): an id with entries is outlined only on those rendered copies of it
         * (`item`: the copy's place among the elements that carry the id); an id without one is
         * outlined on every copy.
         */
        | { type: 'select'; ids: string[]; copies?: { id: string; item: number }[] }
        | { type: 'hover'; id: string | null }
        | { type: 'tree'; request: number }
        | { type: 'inspect'; request: number; id: string }
        /**
         * Starts an inline text edit of the element; the frame answers with `text`. `item`: that
         * rendered copy of it (ADR 0060), else the chosen one.
         */
        | { type: 'edit-text'; id: string; item?: number }
        /**
         * ADR 0060: where copy `item` of `id` stands in the lists whose root elements are `roots`
         * (outer first): for each root, the place of the copy of it around the element among that
         * root's copies inside the copy of the root before it. The frame answers `copy-located`.
         */
        | { type: 'locate-copy'; request: number; id: string; item?: number; roots: string[] }
        /**
         * The row of a list copy `item` of `id` is in (the first copy without `item`), for a
         * change in that row only. The frame answers `row-read`.
         */
        | { type: 'read-row'; request: number; id: string; item?: number }
        /** ADR 0060: the last inline edit of `id` was not written, so its old text comes back. */
        | { type: 'text-back'; id: string }
        | { type: 'preview'; changes: PreviewChange[] }
        /** Takes every preview back: a refused edit, or a build that replaced the page. */
        | { type: 'unpreview' }
        /** The elements of Claude's open talks, marked on the canvas (spec 18e, D). */
        | { type: 'claude-marks'; marks: ClaudeMark[] }
      ));

export const EDIT_FRAME_TYPES = new Set([
  'pick',
  'hovered',
  'key',
  'tree',
  'inspected',
  'text',
  'copy-located',
  'row-read',
  ...STRUCTURE_FRAME_TYPES,
]);
export const EDIT_STUDIO_TYPES = new Set([
  'edit',
  'held',
  'select',
  'hover',
  'tree',
  'inspect',
  'edit-text',
  'locate-copy',
  'read-row',
  'text-back',
  'preview',
  'unpreview',
  'claude-marks',
  ...STRUCTURE_STUDIO_TYPES,
]);

type Loose = Record<string, unknown>;

const isIdOrNull = (value: unknown): value is string | null => value === null || isId(value);
/** A list item's place (spec 4c): the same bound as the edit ops' `item`. */
const isItem = itemUpTo(MAX_LIST_PLACE);

/** One chosen copy of a `select`: the id and the copy's place among the elements carrying it. */
function chosenCopy(value: unknown): { id: string; item: number } | undefined {
  if (!isObject(value)) return undefined;
  const { id, item } = value;
  return isId(id) && isItem(item) ? { id, item } : undefined;
}

function node(value: unknown): TreeNode | undefined {
  if (!isObject(value)) return undefined;
  const { id, parent, name, count, cls } = value;
  if (!isId(id) || !isIdOrNull(parent) || !isText(name, MAX_NAME) || !isCount(count))
    return undefined;
  if (cls === undefined) return { id, parent, name, count };
  if (cls !== null && !isText(cls, MAX_CLASS)) return undefined;
  return { id, parent, name, count, cls };
}

function styles(value: unknown): Record<string, string> | undefined {
  if (!isObject(value)) return undefined;
  const entries = Object.entries(value);
  if (entries.length > MAX_STYLES) return undefined;
  const out: Record<string, string> = {};
  for (const [property, text] of entries) {
    if (!PROPERTY.test(property) || !isText(text, MAX_STYLE_VALUE)) return undefined;
    out[property] = text;
  }
  return out;
}

function changeBody(value: unknown): PreviewChange | undefined {
  if (!isObject(value) || !isId(value.id)) return undefined;
  const { id, kind } = value;
  if (kind === 'text' && isText(value.value, MAX_INLINE_TEXT))
    return { id, kind, value: value.value };
  if (kind === 'style' && typeof value.property === 'string' && PROPERTY.test(value.property)) {
    return isPreviewValue(value.value)
      ? { id, kind, property: value.property, value: value.value }
      : undefined;
  }
  if (kind === 'prop' && typeof value.name === 'string' && PROP_NAME.test(value.name)) {
    return isPreviewValue(value.value)
      ? { id, kind, name: value.name, value: value.value }
      : undefined;
  }
  if (kind === 'class' && typeof value.className === 'string' && CLASS.test(value.className)) {
    return typeof value.on === 'boolean'
      ? { id, kind, className: value.className, on: value.on }
      : undefined;
  }
  return undefined;
}

/** A change with its copy: a place that is no whole number refuses the change. */
function change(value: unknown): PreviewChange | undefined {
  const body = changeBody(value);
  if (!body || !isObject(value) || value.item === undefined) return body;
  return isItem(value.item) ? { ...body, item: value.item } : undefined;
}

/** One mark of `claude-marks`: an element id, its motion and words. */
function claudeMark(value: unknown): ClaudeMark | undefined {
  if (!isObject(value)) return undefined;
  const { id, motion, label, tone } = value;
  if (!isId(id) || typeof motion !== 'boolean' || !isText(label, MAX_NAME)) return undefined;
  if (typeof tone !== 'number' || !Number.isInteger(tone) || tone < 0 || tone > MAX_PARTS) {
    return undefined;
  }
  return { id, motion, label, tone };
}

/** An edit message from the frame, already known to be on `channel`; `undefined` for a bad one. */
export function parseEditFrame(message: Loose, channel: string): EditFrameMessage | undefined {
  const head: Head = { kitvas: 1, channel };
  switch (message.type) {
    case 'pick': {
      const { id, add, double } = message;
      if (!isIdOrNull(id) || typeof add !== 'boolean' || typeof double !== 'boolean')
        return undefined;
      const { item, path } = message;
      if (!(item === undefined || isItem(item))) return undefined;
      if (!(path === undefined || isPath(path))) return undefined;
      return {
        ...head,
        type: 'pick',
        id,
        add,
        double,
        ...(item === undefined ? {} : { item }),
        ...(path === undefined ? {} : { path: [...path] }),
      };
    }
    case 'hovered':
      return isIdOrNull(message.id) ? { ...head, type: 'hovered', id: message.id } : undefined;
    case 'key': {
      const key = EDIT_KEYS.find((name) => name === message.key);
      return key ? { ...head, type: 'key', key } : undefined;
    }
    case 'tree': {
      const { request, nodes } = message;
      if (!isCount(request) || !Array.isArray(nodes) || nodes.length > MAX_NODES) return undefined;
      const parsed = nodes.map(node);
      if (parsed.some((item) => item === undefined)) return undefined;
      return { ...head, type: 'tree', request, nodes: parsed as TreeNode[] };
    }
    case 'inspected': {
      const { request, id, found } = message;
      const read = styles(message.styles);
      if (!isCount(request) || !isId(id) || typeof found !== 'boolean' || !read) return undefined;
      return { ...head, type: 'inspected', request, id, found, styles: read };
    }
    case 'text': {
      const { id, value, before } = message;
      if (!isId(id) || !(value === null || isText(value, MAX_INLINE_TEXT))) return undefined;
      if (before === undefined) return { ...head, type: 'text', id, value };
      return isText(before, MAX_INLINE_TEXT)
        ? { ...head, type: 'text', id, value, before }
        : undefined;
    }
    case 'copy-located': {
      const { request, id, path, text } = message;
      if (!isCount(request) || !isId(id)) return undefined;
      if (!(path === null || isPath(path))) return undefined;
      if (!(text === null || isText(text, MAX_INLINE_TEXT))) return undefined;
      const place = path === null ? null : [...path];
      return { ...head, type: 'copy-located', request, id, path: place, text };
    }
    case 'row-read': {
      const { request, id } = message;
      const row = rowEvidence(message.row);
      if (!isCount(request) || !isId(id) || row === undefined) return undefined;
      return { ...head, type: 'row-read', request, id, row };
    }
    default:
      return parseStructureFrame(message, channel);
  }
}

/** An edit message from the page, already known to be on `channel`; `undefined` for a bad one. */
export function parseEditStudio(message: Loose, channel: string): EditStudioMessage | undefined {
  const head: Head = { kitvas: 1, channel };
  switch (message.type) {
    case 'edit':
    case 'held':
      return typeof message.on === 'boolean'
        ? { ...head, type: message.type, on: message.on }
        : undefined;
    case 'select': {
      const { ids } = message;
      if (!Array.isArray(ids) || ids.length > MAX_SELECTED || !ids.every(isId)) return undefined;
      const { copies } = message;
      if (copies === undefined) return { ...head, type: 'select', ids: [...ids] };
      if (!Array.isArray(copies) || copies.length > MAX_COPIES) return undefined;
      const chosen = copies.map(chosenCopy);
      if (chosen.some((copy) => copy === undefined)) return undefined;
      return {
        ...head,
        type: 'select',
        ids: [...ids],
        copies: chosen as { id: string; item: number }[],
      };
    }
    case 'hover':
      return isIdOrNull(message.id) ? { ...head, type: 'hover', id: message.id } : undefined;
    case 'tree':
      return isCount(message.request)
        ? { ...head, type: 'tree', request: message.request }
        : undefined;
    case 'inspect':
      return isCount(message.request) && isId(message.id)
        ? { ...head, type: 'inspect', request: message.request, id: message.id }
        : undefined;
    case 'edit-text': {
      const { id, item } = message;
      if (!isId(id)) return undefined;
      if (item === undefined) return { ...head, type: 'edit-text', id };
      return isItem(item) ? { ...head, type: 'edit-text', id, item } : undefined;
    }
    case 'locate-copy': {
      const { request, id, item, roots } = message;
      if (!isCount(request) || !isId(id) || !Array.isArray(roots)) return undefined;
      if (roots.length > MAX_LIST_DEPTH || !roots.every(isId)) return undefined;
      const body = { ...head, type: 'locate-copy' as const, request, id, roots: [...roots] };
      if (item === undefined) return body;
      return isItem(item) ? { ...body, item } : undefined;
    }
    case 'read-row': {
      const { request, id, item } = message;
      if (!isCount(request) || !isId(id)) return undefined;
      const body = { ...head, type: 'read-row' as const, request, id };
      if (item === undefined) return body;
      return isItem(item) ? { ...body, item } : undefined;
    }
    case 'text-back':
      return isId(message.id) ? { ...head, type: 'text-back', id: message.id } : undefined;
    case 'preview': {
      const { changes } = message;
      if (!Array.isArray(changes) || changes.length > MAX_PREVIEW) return undefined;
      const parsed = changes.map(change);
      if (parsed.some((item) => item === undefined)) return undefined;
      return { ...head, type: 'preview', changes: parsed as PreviewChange[] };
    }
    case 'unpreview':
      return { ...head, type: 'unpreview' };
    case 'claude-marks': {
      const { marks } = message;
      if (!Array.isArray(marks) || marks.length > MAX_CLAUDE_MARKS) return undefined;
      const parsed = marks.map(claudeMark);
      if (parsed.some((mark) => mark === undefined)) return undefined;
      return { ...head, type: 'claude-marks', marks: parsed as ClaudeMark[] };
    }
    default:
      return parseStructureStudio(message, channel);
  }
}

type WithoutHead<M> = M extends unknown ? Omit<M, 'kitvas' | 'channel'> : never;
/** An edit message to a frame without its head; `sendEdit` (client/studio/frames.ts) adds it. */
export type EditStudioBody = WithoutHead<EditStudioMessage>;

/** Whether a checked frame message is one of the editor's. */
export function isEditFrameMessage(message: { type: string }): message is EditFrameMessage {
  return EDIT_FRAME_TYPES.has(message.type);
}
