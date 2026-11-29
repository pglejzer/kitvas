// The Claude tab (spec 4d, goals 1 and 2; plan 17, task B): the listening status, the draft's
// requests and their variants (preview on hover, checks, apply as one gesture). Fills
// `store.requests` and `store.listening`: read on start, on each `requests` event of this draft,
// after a change of its files (a request goes out of date) and, while a session is seen, now and
// then (`status.ts`). The decisions are in the pure files beside it: `requests.ts` (data and
// order), `variants.ts` (changes to ops), `preview.ts` (preview and checks), `names.ts`,
// `status.ts`, `tab.ts` and `foot.ts` (what is drawn). Plan 18, task D: the pane scrolls between
// its content and the foot, where Apply and Discard act on the chosen card.
//
// Plan 19, task 4 (redesign spec, goals 10 and 11): the tab has no field of its own; the ask bar
// under the canvas sends through the tab's control (`control.ts`, sending in `send.ts`), and the
// variant pill on the selection shows, holds and applies the variants through it.

import type { EditOp } from '../../../../src/edit/index.ts';
import type {
  NewRequest,
  RequestView,
} from '../../../../src/studio/api/requests/request-schemas.ts';
import type { Frame } from '../../frames.ts';
import { sourceOf } from '../../live/job-events.ts';
import { onStudioEvent } from '../../live/live.ts';
import { isMac, shortcutHint } from '../../shell/shortcuts.ts';
import { inspect } from '../api.ts';
import type { EditorContext } from '../context.ts';
import { changeChips, opChips } from '../history/chips.ts';
import { el } from '../props/controls/controls.ts';
import type { EditorState } from '../store.ts';
import { text } from '../texts.ts';
import { toast } from '../toast.ts';
import { dropRequest, getRequests, postRequest } from './api.ts';
import { type AiControl, setAiControl } from './control.ts';
import { isEarlier } from './earlier.ts';
import { chosenOf, createFoot } from './foot.ts';
import { layOutRequest, refOfCard } from './lay-out-run.ts';
import { mountMarks } from './marks.ts';
import { blockedOf, missing, namesOf, presenceOf } from './names.ts';
import {
  createVariantPreview,
  measuringFrame,
  type Previewable,
  showsLater,
  type VariantPreview,
} from './preview.ts';
import {
  againRequest,
  orderRequests,
  requestsSlugOf,
  variantKey,
  variantRefs,
  variantsOf,
} from './requests.ts';
import { createSender } from './send.ts';
import { createStatus, LISTEN_RECHECK_MS, openCount, recheckLater } from './status.ts';
import {
  type CardModel,
  type CardParts,
  drawCheck,
  type RequestModel,
  reasonWords,
  renderRequests,
  stateKeyOf,
} from './tab.ts';
import { type BuiltVariant, buildVariant, type ElementView, variantIds } from './variants.ts';

export { blockedOf, namesOf, presenceOf } from './names.ts';

/** Inspect answers that come close together are drawn once. */
const DRAW_MS = 16;

type Drawn = { model: CardModel; parts: CardParts; request: string; index: number };

export function mountAi(ctx: EditorContext): void {
  const section = ctx.panel.querySelector('section[data-edit="ai"]');
  if (!(section instanceof HTMLElement)) return;
  const { store, bridge, slug, main, history } = ctx;

  /** Each element a variant names, as the server described it since the files last changed. */
  const views = new Map<string, ElementView>();
  const reading = new Set<string>();
  let generation = 0;
  /** The variant applied from this page, by request: its card says Applied, the others not. */
  const applied = new Map<string, number>();
  let applying: string | null = null;
  /** The card the foot acts on: the last one clicked, or chosen with Enter or Space. */
  let chosen: string | null = null;
  let dragging = false;
  let cards = new Map<string, Drawn>();
  let drawTimer: ReturnType<typeof setTimeout> | null = null;
  /** The tools on the canvas that hear the control (`onChange`). */
  const listeners = new Set<() => void>();
  /** The key that puts the cursor in the ask bar, for the line shown with no requests. */
  const askHint = shortcutHint('ask', isMac(navigator.platform), (key) => text(key));

  // No `k-pad`: the cards are inset by their own margin (`.k-card`), the status by the skin.
  const root = el('div', 'claude');
  const status = createStatus(slug, main);
  const list = el('div', 'claude-list');
  root.append(status.element, list);
  const scroll = el('div', 'k-scroll');
  scroll.append(root);
  const foot = createFoot({
    apply: (key) => void apply(key),
    discard: () => choose(null),
  });
  // C8: the part that scrolls, then the foot that stays in view.
  section.append(scroll, foot.element);

  const preview: VariantPreview = createVariantPreview({
    show: (changes, width) => {
      if (bridge.sendPreview) bridge.sendPreview(changes, width);
      else bridge.send({ type: 'preview', changes });
    },
    hide: () => bridge.send({ type: 'unpreview' }),
    measure: (ids, width) => {
      const source = bridge.cards;
      const widthOf = source ? (frame: Frame): number => source.widthOf(frame) : undefined;
      const frame = measuringFrame(bridge.frames(), widthOf, width);
      if (!frame) return null;
      const request = bridge.nextRequest();
      bridge.sendLive({ type: 'measure-live', request, ids, expect: [] }, frame);
      return request;
    },
    allowed: () => {
      const state = store.get();
      return state.on && !state.busy && state.viewing === null && !dragging;
    },
    find: (key) => previewableOf(key),
    shown: (key) => {
      const drawn = key === null ? undefined : cards.get(key);
      const next = drawn ? { request: drawn.request, index: drawn.index } : null;
      const now = store.get().variant;
      const same = now?.request === next?.request && now?.index === next?.index;
      if (!same) store.set({ variant: next });
    },
    checked: (key) => {
      const drawn = cards.get(key);
      if (drawn) drawCheck(drawn.parts.check, drawn.model, preview.check(key));
    },
  });

  function previewableOf(key: string): Previewable | null {
    const drawn = cards.get(key);
    if (!drawn) return null;
    const { model } = drawn;
    if (model.built.kind !== 'ready' || model.outdated || model.applied) return null;
    if (model.blocked !== null) return null;
    const request = store.get().requests.find((one) => one.id === drawn.request);
    return { ops: model.built.ops, ids: model.built.ids, width: request?.context.width ?? null };
  }

  // The requests: one read at a time; a change during it asks for one more.
  let readingRequests = false;
  let readAgain = false;
  let recheck: ReturnType<typeof setTimeout> | null = null;

  function read(): void {
    if (readingRequests) {
      readAgain = true;
      return;
    }
    readingRequests = true;
    void getRequests(slug).then((answer) => {
      readingRequests = false;
      if (answer) store.set({ requests: answer.requests, listening: answer.listening });
      if (recheck !== null) clearTimeout(recheck);
      const later = answer !== null && recheckLater(answer.listening);
      recheck = later ? setTimeout(read, LISTEN_RECHECK_MS) : null;
      if (readAgain) {
        readAgain = false;
        read();
      }
    });
  }

  const sender = createSender({
    state: () => store.get(),
    post: (body) => postRequest(slug, body),
    sent: read,
  });

  // The variants' elements, read as the server has them now.
  function forget(): void {
    generation += 1;
    views.clear();
    reading.clear();
    preview.reset();
  }

  function drawSoon(): void {
    if (drawTimer !== null) return;
    drawTimer = setTimeout(() => {
      drawTimer = null;
      draw();
    }, DRAW_MS);
  }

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
        drawSoon();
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

  function modelOf(
    request: RequestView,
    state: EditorState,
    nameOf: (id: string) => string,
  ): RequestModel {
    const variants = variantsOf(request);
    const done = applied.get(request.id);
    const outdated = request.stale || done !== undefined;
    // Only variants that may still be applied need their elements read.
    if (!outdated) want(variants.flatMap(variantIds));
    const blocked = blockedOf(state);
    const models = variants.map((variant, index): CardModel => {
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
    // Ask again once nothing of it was applied here.
    const again =
      request.stale && done === undefined && variants.length > 0
        ? againRequest(request, presenceOf(state.tree))
        : undefined;
    return {
      request,
      names: request.elements.map(nameOf).join(', '),
      cards: models,
      again,
      applied: done !== undefined,
    };
  }

  /** The tools on the canvas read the control again (plan 19): something they show changed. */
  function changed(): void {
    for (const listener of [...listeners]) listener();
  }

  /**
   * The foot and the chosen card's ring follow the store's `busy` without drawing the cards; each
   * card's state line says whether the canvas shows it now.
   */
  function syncButtons(): void {
    const { busy, variant } = store.get();
    for (const [key, { parts, model, request, index }] of cards) {
      parts.card.toggleAttribute('data-on', key === chosen);
      const onCanvas = variant?.request === request && variant.index === index;
      const words = stateKeyOf(model, onCanvas);
      parts.state.textContent = words === null ? '' : text(words);
    }
    const some = cards.size > 0;
    foot.render({ chosen: chosenOf(chosen, cards), busy: busy || applying !== null, some });
    changed();
  }

  function choose(key: string | null): void {
    chosen = key;
    syncButtons();
  }

  /** What has focus in the list, so the same control has it again after a redraw. */
  function focusMark(): string | null {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !list.contains(active)) return null;
    return active.dataset.aiFocus ?? null;
  }

  function draw(): void {
    const state = store.get();
    const mark = focusMark();
    const nameOf = namesOf(state.tree);
    const { selected, others } = orderRequests(state.requests, state.selection);
    const models = {
      selected: selected.map((request) => modelOf(request, state, nameOf)),
      others: others.map((request) => modelOf(request, state, nameOf)),
      latest: state.edit?.version ?? null,
      hint: askHint,
    };
    const byKey = new Map<string, Omit<Drawn, 'parts'>>();
    for (const model of [...models.selected, ...models.others]) {
      // Only an open request draws its cards: a finished one is a row under "Earlier".
      if (isEarlier(model.request, model.applied)) continue;
      model.cards.forEach((card, index) => {
        byKey.set(card.key, { model: card, request: model.request.id, index });
      });
    }
    const next = new Map<string, Drawn>();
    list.replaceChildren(
      ...renderRequests(models, handlers, (key, parts) => {
        const known = byKey.get(key);
        if (known) next.set(key, { ...known, parts });
      }),
    );
    cards = next;
    // A chosen card that is gone, or can no longer be applied, is chosen no more.
    if (chosenOf(chosen, cards) === null) chosen = null;
    for (const [key, drawn] of cards) {
      drawCheck(drawn.parts.check, drawn.model, preview.check(key));
    }
    syncButtons();
    if (mark !== null) {
      const same = [...list.querySelectorAll<HTMLElement>('[data-ai-focus]')].find(
        (one) => one.dataset.aiFocus === mark,
      );
      same?.focus();
    }
    // The card shown may be gone, or not ready any more.
    preview.refresh();
  }

  async function apply(key: string, also: readonly EditOp[] = []): Promise<boolean> {
    const drawn = cards.get(key);
    if (!drawn || applying !== null || store.get().busy) return false;
    const { model, request, index } = drawn;
    if (model.built.kind !== 'ready' || model.outdated || model.blocked !== null) return false;
    applying = key;
    syncButtons();
    // The history shows the same edits while it sends them; the build then replaces them.
    preview.handOver(key);
    const label = text('ai.variant.label', { label: model.label });
    const ops = [...model.built.ops, ...also];
    const outcome = await history.apply({ ops, label, flash: true });
    applying = null;
    const done = outcome?.outcome === 'applied';
    if (done) {
      applied.set(request, index);
      foot.applied();
    }
    draw();
    return done;
  }

  /**
   * Pointing at or focusing another card of the request the pill holds moves the hold there
   * (goal 11): the pill follows what the canvas shows. A card of another request does not.
   */
  function follow(key: string | null): void {
    const held = preview.held();
    if (key === null || held === null || key === held) return;
    if (cards.get(key)?.request !== cards.get(held)?.request) return;
    if (previewableOf(key) !== null) preview.hold(key);
  }

  const handlers = {
    choose: (key: string): void => choose(key),
    drop: (id: string): void => {
      void dropRequest(slug, id).then((dropped) => {
        if (dropped) read();
        else toast(main, text('ai.drop.failed'));
      });
    },
    again: (body: NewRequest): void => {
      void sender.post(body).then((sent) => {
        toast(main, text(sent ? 'ai.sent' : 'ai.sendFailed'));
      });
    },
    point: (key: string | null): void => {
      preview.point(key);
      follow(key);
    },
    focus: (key: string | null): void => {
      preview.focus(key);
      follow(key);
    },
  };

  const control: AiControl = {
    send: (words) => sender.send(words),
    improve: () => sender.improve(),
    variantsFor: (selection) =>
      variantRefs(store.get().requests, selection, applied, (key) => {
        const drawn = cards.get(key);
        if (!drawn) return undefined;
        const ready = previewableOf(key) !== null;
        return { ready, reason: ready ? null : reasonWords(drawn.model) };
      }),
    show: (key) => preview.hold(key),
    apply,
    refOf: (key) => refOfCard(key, cards.get(key), previewableOf(key) !== null),
    layOut: (id) => layOutRequest(ctx, id),
    onChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  setAiControl(control);

  function setDragging(on: boolean): void {
    if (dragging === on) return;
    dragging = on;
    preview.refresh();
  }

  // A drag holds every preview back: a handle in a frame, the layers tree, a file.
  bridge.on((message) => {
    if (message.type === 'handle') setDragging(!message.done);
    else if (message.type === 'drop') setDragging(false);
  });
  document.addEventListener('dragstart', () => setDragging(true), true);
  for (const type of ['dragend', 'drop'] as const) {
    window.addEventListener(type, () => setDragging(false), true);
  }

  bridge.onLive((_frame, message) => {
    if (message.type === 'live-facts') preview.facts(message.request, message.facts);
  });

  onStudioEvent((event) => {
    if (event.event === 'reset' || requestsSlugOf(event) === slug) {
      read();
      return;
    }
    // A change of the draft's files may put a request out of date (its `stale`); the board file
    // alone, which an event names with no file, changes no element.
    const source = sourceOf(event);
    if (source?.slug === slug && Object.keys(source.files).length > 0) read();
  });

  store.subscribe((state, previous) => {
    if (state.listening !== previous.listening || state.requests !== previous.requests) {
      status.render(state.listening, openCount(state.requests));
    }
    // The pill holds a variant for one selection (goal 11): another selection lets it go.
    if (state.selection !== previous.selection) preview.hold(null);
    const files = state.etags !== previous.etags || state.edit?.version !== previous.edit?.version;
    if (files) forget();
    // A new build in the cards has no preview in it.
    if (state.builds !== previous.builds) preview.lost();
    const redraw =
      files ||
      state.requests !== previous.requests ||
      state.selection !== previous.selection ||
      state.on !== previous.on ||
      state.viewing !== previous.viewing ||
      state.locked !== previous.locked ||
      state.tree !== previous.tree ||
      state.edit !== previous.edit;
    if (redraw) draw();
    else if (state.busy !== previous.busy) {
      syncButtons();
      preview.refresh();
    } else if (state.variant !== previous.variant) {
      // The canvas shows another card, or none: only the state lines change.
      syncButtons();
    }
  });

  // Claude's mark on the canvas: what the tab looks at, and what a request is about (marks.ts).
  mountMarks(section, store, bridge);

  status.render(store.get().listening, openCount(store.get().requests));
  draw();
  read();
}
