// What the talk shows of each request: its elements by name, the talk it is while it is open, and a
// card per variant. A variant is built from its elements as the server describes them now, read
// here once until the files change (`forget`).

import type {
  NewRequest,
  RequestView,
} from '../../../../../src/studio/api/requests/request-schemas.ts';
import { inspect } from '../../api.ts';
import { changeChips, opChips } from '../../history/chips.ts';
import type { EditorState } from '../../store.ts';
import { blockedOf, missing, namesOf, presenceOf } from '../names.ts';
import { showsLater } from '../preview.ts';
import { againRequest, listedRequests, variantKey, variantsOf } from '../requests.ts';
import type { CardModel } from '../tab.ts';
import { type BuiltVariant, buildVariant, type ElementView, variantIds } from '../variants.ts';
import { type Talk, talksNow } from './talk.ts';

export type RequestModel = {
  request: RequestView;
  /** The elements it is about, by their layer names. */
  names: string;
  /** The open talk it is; `null`: decided, gone on from, or no message of the talk. */
  talk: Talk | null;
  cards: CardModel[];
  /** "Ask again" of an out-of-date request; `null`: its elements are gone; `undefined`: none. */
  again: NewRequest | null | undefined;
};

export type Models = {
  /** The requests the tab lists, the oldest first. */
  of(state: EditorState): RequestModel[];
  /** The draft's files changed: every element is read again. */
  forget(): void;
};

/** `applied`: the variant applied from this page, by request. `changed`: an element was read. */
export function createModels(
  slug: string,
  applied: ReadonlyMap<string, number>,
  changed: () => void,
): Models {
  const views = new Map<string, ElementView>();
  const reading = new Set<string>();
  let generation = 0;

  function want(ids: readonly string[]): void {
    const mine = generation;
    for (const id of ids) {
      if (views.has(id) || reading.has(id)) continue;
      reading.add(id);
      void inspect(slug, id).then((answer) => {
        // The files changed meanwhile: the answer describes an element that is not so now.
        if (mine !== generation) return;
        reading.delete(id);
        views.set(id, answer.ok ? answer.body : missing(answer.status));
        changed();
      });
    }
  }

  function buildOf(request: RequestView, index: number, state: EditorState): BuiltVariant {
    const variant = variantsOf(request)[index];
    if (!variant) return { kind: 'loading', ids: [] };
    if (state.edit === null) return { kind: 'loading', ids: variantIds(variant) };
    return buildVariant(variant, {
      views,
      format: state.edit.format,
      context: request.context,
      tokens: state.edit.tokens,
      locked: state.locked,
    });
  }

  function cardsOf(
    request: RequestView,
    state: EditorState,
    nameOf: (id: string) => string,
  ): CardModel[] {
    const variants = variantsOf(request);
    const done = applied.get(request.id);
    const outdated = request.stale || done !== undefined;
    // Only variants that may still be applied need their elements read.
    if (!outdated) want(variants.flatMap(variantIds));
    const blocked = blockedOf(state);
    const cards = variants.map((variant, index): CardModel => {
      const made = buildOf(request, index, state);
      return {
        key: variantKey(request.id, index),
        label: variant.label,
        number: index + 1,
        changes: variant.changes.length,
        chips: made.kind === 'ready' ? opChips(made.ops) : changeChips(variant.changes),
        built: made,
        outdated: outdated && done !== index,
        applied: done === index,
        blocked,
        later: made.kind === 'ready' && showsLater(made.ops),
        nameOf,
      };
    });
    // Once one is applied, the others have nothing more to say.
    return done === undefined ? cards : cards.filter((card) => card.applied);
  }

  return {
    of(state) {
      const nameOf = namesOf(state);
      const talks = talksNow(state);
      return listedRequests(state.requests).map((request) => ({
        request,
        names: request.elements.map(nameOf).join(', '),
        talk: talks.find((talk) => talk.id === request.id) ?? null,
        cards: cardsOf(request, state, nameOf),
        // Ask again once nothing of it was applied here.
        again:
          request.stale && !applied.has(request.id) && variantsOf(request).length > 0
            ? againRequest(request, presenceOf(state.tree))
            : undefined,
      }));
    },
    forget() {
      generation += 1;
      views.clear();
      reading.clear();
    },
  };
}
