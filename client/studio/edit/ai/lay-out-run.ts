// Claude's variants laid out on the board (plan 31, CC3), the part that talks to the editor: the
// things and a copy of the element in each are one request; the variants' changes on the copies,
// built against the copies' own elements once the first request's `created` names them, are the
// second, marked `join` so both are one undo step. The rules that need no page are in `lay-out.ts`.

import type { EditOp } from '../../../../src/edit/index.ts';
import type { EditOutcome } from '../../../../src/studio/api/edit/edit-schemas.ts';
import type { RequestView } from '../../../../src/studio/api/requests/request-schemas.ts';
import type { Point } from '../../canvas/zoom.ts';
import { getSubtree, inspect } from '../api.ts';
import { boardEditing } from '../board/board-edit.ts';
import { thingOfId } from '../board/board-ops.ts';
import type { EditorContext } from '../context.ts';
import { text } from '../texts.ts';
import { toast } from '../toast.ts';
import type { VariantRef } from './control.ts';
import { layOutOps, rowAt, variantOnCopy } from './lay-out.ts';
import { missing } from './names.ts';
import { variantsOf } from './requests.ts';
import { type CardModel, reasonWords } from './tab.ts';
import { buildVariant, type ElementView, type VariantEnv, variantIds } from './variants.ts';

/** What laying out reads and writes; the editor's own are made by `layOutRequest`. */
export type LayOutPorts = {
  /** Where the row of things starts, the width of the card they are taken at, the names in use. */
  start(): { at: Point; card: number; taken: string[] } | null;
  /** The element's top as a place y, from the lead card's top; `null` when it is not located. */
  top(id: string): Promise<number | null>;
  /** The element's code and the file it is in; `null` when it cannot be read. */
  subtree(id: string): Promise<{ source: string; file: string } | null>;
  /** The things, one request: the figures follow it. */
  lay(ops: EditOp[], label: string): Promise<EditOutcome | null>;
  /** The variants' changes: one more request of the same undo step. */
  join(ops: EditOp[], label: string): Promise<EditOutcome | null>;
  read(id: string): Promise<ElementView>;
  /** What variants are built with besides the request's context; `null` before the draft is read. */
  env(): Omit<VariantEnv, 'views' | 'context'> | null;
  say(words: string): void;
};

let locateTop: ((id: string) => Promise<number | null>) | null = null;

/**
 * The copy the first request put into the thing `name`: the created id inside it that is no top
 * element of its file. The answer lists those too (the thing's root, and the element of a
 * statement the copy brought), so a copy is never taken by its place in the list (ADR 0104).
 */
const copyIn = (created: readonly string[], name: string): string | undefined =>
  created.find((id) => thingOfId(id) === name && id.includes('/', id.indexOf(':')));

/** The page's way to read an element's top as a place y (it holds the canvas, the editor does not). */
export function provideTop(read: (id: string) => Promise<number | null>): void {
  locateTop = read;
}

/**
 * Lays out each variant of `request` as a thing beside the page. False when nothing was laid out:
 * the request is out of date, is about more than one element, a change names an element outside
 * it, or the first request was not applied. An element whose code uses values of its section
 * cannot lie on the board: the server refuses it (`scope`) and nothing is written.
 */
export async function layOutVariants(request: RequestView, ports: LayOutPorts): Promise<boolean> {
  const variants = variantsOf(request);
  const [id, ...more] = request.elements;
  const start = ports.start();
  const env = ports.env();
  if (request.stale || id === undefined || more.length > 0 || variants.length === 0) return false;
  if (start === null || env === null) return false;
  // A change outside the element cannot be carried to a copy of it.
  if (variants.some((variant) => variantOnCopy(variant, id, id) === null)) return false;
  const from = await ports.subtree(id);
  if (from === null) return false;
  const label = text('ai.layOut.label', { count: variants.length });
  const at = rowAt(start.at, await ports.top(id));
  const laid = layOutOps({ id, ...from }, variants, at, start.card, start.taken, request.id);
  const first = await ports.lay(laid, label);
  if (first?.outcome === 'refused') {
    if (first.refusals.some((one) => one.reason === 'scope')) {
      ports.say(text('board.variant.cannot'));
    }
    return false;
  }
  if (first?.outcome !== 'applied') return false;
  const names = laid.flatMap((op) => (op.op === 'addThing' ? [op.name] : []));
  const ops: EditOp[] = [];
  for (const [index, variant] of variants.entries()) {
    const copy = copyIn(first.created, names[index] ?? '');
    const moved = copy === undefined ? null : variantOnCopy(variant, id, copy);
    if (moved === null) continue;
    const views = new Map(
      await Promise.all(
        variantIds(moved).map(async (one) => [one, await ports.read(one)] as const),
      ),
    );
    const built = buildVariant(moved, { ...env, context: request.context, views });
    if (built.kind === 'ready') ops.push(...built.ops);
  }
  if (ops.length > 0) await ports.join(ops, label);
  return true;
}

/** The editor's `layOut`: the ports are the page's own. */
export function layOutRequest(ctx: EditorContext, id: string): Promise<boolean> {
  const { store, history, slug, main } = ctx;
  const request = store.get().requests.find((one) => one.id === id);
  if (request === undefined || store.get().busy) return Promise.resolve(false);
  const board = boardEditing(ctx);
  return layOutVariants(request, {
    start: () => board.rowStart(),
    top: async (element) => (await locateTop?.(element)) ?? null,
    async subtree(element) {
      const answer = await getSubtree(slug, element);
      return answer.ok ? { source: answer.body.source, file: answer.body.file } : null;
    },
    lay: (ops, label) => board.lay(ops, label),
    join: (ops, label) => history.apply({ ops, label, join: true }),
    async read(element) {
      const answer = await inspect(slug, element);
      return answer.ok ? answer.body : missing(answer.status);
    },
    env() {
      const { edit, locked } = store.get();
      return edit === null ? null : { format: edit.format, tokens: edit.tokens, locked };
    },
    say: (words) => toast(main, words),
  });
}

/** A card as the control names it: `null` for a key the tab holds no card of. */
export function refOfCard(
  key: string,
  drawn: { request: string; index: number; model: CardModel } | undefined,
  ready: boolean,
): VariantRef | null {
  if (drawn === undefined) return null;
  const { request, index, model } = drawn;
  const reason = ready ? null : reasonWords(model);
  return { key, request, index, label: model.label, ready, reason };
}
