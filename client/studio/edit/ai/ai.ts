// The Chat tab (spec 4d, goals 1 and 2; plan 17, task B): the listening status, the talk with the
// tool and the composer. This file is the wiring: it fills `store.requests` and `store.listening`
// (read on start, on each `requests` event of this draft, after a change of its files, and, while a
// session is seen, now and then), draws the talk (`talk/message.ts`, from the models of
// `talk/models.ts`), runs the previews of the variants, and offers the control (`control.ts`) that
// the ask bar, the pills and the marks on the canvas work through.

import type { EditOp } from '../../../../src/edit/index.ts';
import type { NewRequest } from '../../../../src/studio/api/requests/request-schemas.ts';
import type { Opening } from '../../draft/opening.ts';
import type { Frame } from '../../frames.ts';
import { sourceOf } from '../../live/job-events.ts';
import { onStudioEvent } from '../../live/live.ts';
import { confirmDialog } from '../../trash/confirm.ts';
import { focusAsk } from '../ask/focus.ts';
import type { EditorContext } from '../context.ts';
import { leadAddress } from '../insert/images/image-grid.ts';
import { el } from '../props/controls/controls.ts';
import { stillIn } from '../select/selection.ts';
import { setAiName, text } from '../texts.ts';
import { toast } from '../toast.ts';
import { clearRequests, dropRequest, getRequests, postRequest } from './api.ts';
import { type AiControl, setAiControl } from './control.ts';
import { chosenOf, type Foot } from './foot.ts';
import { layOutRequest, refOfCard } from './lay-out-run.ts';
import { mountMarks } from './marks.ts';
import { presenceOf } from './names.ts';
import {
  createVariantPreview,
  measuringFrame,
  type Previewable,
  type VariantPreview,
} from './preview.ts';
import { requestsSlugOf, variantRefs } from './requests.ts';
import { createSender } from './send.ts';
import { createStatus, LISTEN_RECHECK_MS, recheckLater } from './status.ts';
import { type CardModel, type CardParts, drawCheck, reasonWords, stateKeyOf } from './tab.ts';
import { createTalkActions } from './talk/actions.ts';
import { decide } from './talk/change-api.ts';
import { createComposer } from './talk/composer.ts';
import { type MessageHandlers, renderTalk, wordsOf } from './talk/message.ts';
import { createModels } from './talk/models.ts';
import { stickToEnd } from './talk/stick.ts';
import { followingOf, talksNow } from './talk/talk.ts';
import { createWorkView } from './work/work.ts';

export { blockedOf, namesOf, presenceOf } from './names.ts';

/** Inspect answers that come close together are drawn once. */
const DRAW_MS = 16;

type Drawn = { model: CardModel; parts: CardParts; request: string; index: number };

/** `opening`: the screen waits for the first read, so the ask bar is never seen shut by mistake. */
export function mountAi(ctx: EditorContext, opening: Opening): void {
  const section = ctx.panel.querySelector('section[data-edit="ai"]');
  if (!(section instanceof HTMLElement)) return;
  const { store, bridge, slug, main, history } = ctx;
  const heard = opening.hold();

  /** The variant applied from this page, by request: its card says Applied, the others go. */
  const applied = new Map<string, number>();
  let applying: string | null = null;
  /** The card a foot acts on: the last one clicked, or chosen with Enter or Space. */
  let chosen: string | null = null;
  let dragging = false;
  let cards = new Map<string, Drawn>();
  /** The row with Discard and Apply under each message with variants to apply. */
  const feet = new Map<string, Foot>();
  let drawTimer: ReturnType<typeof setTimeout> | null = null;
  /** The tools on the canvas that hear the control (`onChange`). */
  const listeners = new Set<() => void>();
  const models = createModels(slug, applied, drawSoon);
  const workView = createWorkView(ctx);

  const status = createStatus(() => void clearChat());
  const list = el('div', 'claude-list');
  const scroll = el('div', 'k-scroll');
  scroll.append(list);
  // The newest step or choice, read out once: the list itself is drawn again too often for it.
  const news = el('p', 'k-sr');
  news.setAttribute('role', 'status');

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
      if (answer) {
        // Before the store: everything that hears it words the tool's name.
        setAiName(answer.listening.tool?.name ?? null);
        store.set({ requests: answer.requests, listening: answer.listening });
        // A tool that works with its own model has one agent, and no switch to turn off.
        if (answer.listening.tool?.picksModel === false) store.set({ team: false });
      }
      heard();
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
    sent: () => {
      // The next message goes to one agent again.
      store.set({ team: false });
      read();
    },
  });

  const actions = createTalkActions({
    decide,
    drop: (id) => dropRequest(slug, id),
    read,
    say: (key) => toast(main, text(key)),
  });

  async function clearChat(): Promise<void> {
    const yes = await confirmDialog({
      title: text('ai.clear.title'),
      body: text('ai.clear.body'),
      confirm: text('ai.clear'),
      cancel: text('ai.clear.cancel'),
    });
    if (!yes) return;
    if (!(await clearRequests(slug))) {
      toast(main, text('ai.clear.failed'));
      return;
    }
    read();
    // The button goes with the last message, so the focus goes where the next one is written.
    composer.focus();
  }

  function drawSoon(): void {
    if (drawTimer !== null) return;
    drawTimer = setTimeout(() => {
      drawTimer = null;
      draw();
    }, DRAW_MS);
  }

  /** The tools on the canvas read the control again (plan 19): something they show changed. */
  function changed(): void {
    for (const listener of [...listeners]) listener();
  }

  /**
   * The feet and the chosen card's ring follow the store's `busy` without drawing the cards; each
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
    const now = chosenOf(chosen, cards);
    const mine = now === null ? undefined : cards.get(now.key)?.request;
    for (const [id, foot] of feet) foot.render(id === mine ? now : null, busy || applying !== null);
    changed();
  }

  function choose(key: string | null): void {
    chosen = key;
    syncButtons();
  }

  /**
   * Takes the focus off the list before a redraw and says what had it, and in which message. A view
   * of the work that moves to the new list with the focus would lose it on the way: the browser then
   * lays out the old list without the views that left it already, and the talk scrolls away.
   */
  function takeFocus(): { control: string | undefined; message: string | undefined } | null {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !list.contains(active)) return null;
    active.blur();
    const message = active.closest<HTMLElement>('[data-message]')?.dataset.message;
    return { control: active.dataset.aiFocus, message };
  }

  /** The same control has the focus again; its message, when the control is gone. */
  function focusAgain({ control, message }: NonNullable<ReturnType<typeof takeFocus>>): void {
    const all = [...list.querySelectorAll<HTMLElement>('[data-ai-focus], [data-message]')];
    const same =
      all.find((one) => control !== undefined && one.dataset.aiFocus === control) ??
      all.find((one) => one.dataset.message === message);
    same?.focus({ preventScroll: true });
  }

  function draw(): void {
    const state = store.get();
    const had = takeFocus();
    const shown = models.of(state);
    const byKey = new Map<string, Omit<Drawn, 'parts'>>();
    for (const model of shown) {
      for (const card of model.cards) {
        byKey.set(card.key, { model: card, request: model.request.id, index: card.number - 1 });
      }
    }
    const next = new Map<string, Drawn>();
    feet.clear();
    const view = { models: shown, work: state, address: leadAddress(main), steps: workView };
    list.replaceChildren(
      ...renderTalk(view, handlers, {
        card(key, parts) {
          const known = byKey.get(key);
          if (known) next.set(key, { ...known, parts });
        },
        foot: (id, foot) => feet.set(id, foot),
      }),
    );
    cards = next;
    const newest = talksNow(state).find((talk) => talk.state !== 'waiting');
    const words = newest === undefined ? '' : wordsOf(newest);
    // The same words are not set again: they would be read out once more.
    if (news.textContent !== words) news.textContent = words;
    // A chosen card that is gone, or can no longer be applied, is chosen no more.
    if (chosenOf(chosen, cards) === null) chosen = null;
    for (const [key, drawn] of cards) {
      drawCheck(drawn.parts.check, drawn.model, preview.check(key));
    }
    syncButtons();
    if (had !== null) focusAgain(had);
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
    if (done) applied.set(request, index);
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

  /** Selects the elements of a talk; one that left the page is stood for by the one around it. */
  function selectTalk(id: string): void {
    const talk = control.talks().find((one) => one.id === id);
    if (!talk) return;
    store.set({ selection: stillIn([...talk.elements], presenceOf(store.get().tree), true) });
  }

  const handlers: MessageHandlers = {
    choose,
    apply: (key) => void apply(key),
    discard: () => choose(null),
    stop: (id) => void actions.stop(id),
    keep: (id) => void actions.keep(id),
    undo: (id) => void actions.undo(id),
    fix: (id) => {
      selectTalk(id);
      composer.focus();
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
    ...actions,
    send: (words, images) => sender.send(words, images),
    improve: () => sender.improve(),
    talks: () => talksNow(store.get()),
    following: () => {
      const { requests, selection, tree } = store.get();
      return followingOf(requests, selection, tree)?.id ?? null;
    },
    fix: (id) => {
      selectTalk(id);
      focusAsk();
    },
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

  const composer = createComposer(ctx, {
    send: control.send,
    from: () => {
      const id = control.following();
      const request = store.get().requests.find((one) => one.id === id);
      if (request === undefined) return null;
      return request.text.trim() || text(`ai.kind.${request.kind}`);
    },
  });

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
    const told = state.listening !== previous.listening || state.requests !== previous.requests;
    if (told) status.render(state);
    composer.render();
    // The pill holds a variant for one selection (goal 11): another selection lets it go.
    if (state.selection !== previous.selection) preview.hold(null);
    const files = state.etags !== previous.etags || state.edit?.version !== previous.edit?.version;
    if (files) {
      models.forget();
      preview.reset();
    }
    // A new build in the cards has no preview in it.
    if (state.builds !== previous.builds) preview.lost();
    const redraw =
      files ||
      told ||
      state.on !== previous.on ||
      state.viewing !== previous.viewing ||
      state.locked !== previous.locked ||
      state.tree !== previous.tree ||
      // The names of the selected are read from it too, and it may come after the tree.
      state.structure !== previous.structure ||
      state.edit !== previous.edit;
    if (redraw) draw();
    else if (state.busy !== previous.busy || state.selection !== previous.selection) {
      syncButtons();
      preview.refresh();
    } else if (state.variant !== previous.variant) {
      // The canvas shows another card, or none: only the state lines change.
      syncButtons();
    }
  });

  // The AI's mark on the canvas: what each open talk is about (marks.ts).
  mountMarks(store, bridge);

  // The status, the talk that scrolls between, then the composer that stays in view.
  section.append(status.element, scroll, news, composer.element);
  status.render(store.get());
  draw();
  stickToEnd(scroll, list);
  read();
}
