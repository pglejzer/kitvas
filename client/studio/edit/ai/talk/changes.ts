// An AI tool changed the draft for a message of this page: the page takes the change as a step of
// its own history and tells the tool what is wrong on the page now and was not before. After a
// change the live checks measure the message's elements as after any edit. They know only what the
// person has edited, so the whole page is also measured once, when the message goes to work.

import type { ChangeFinding } from '../../../../../src/studio/api/requests/change-schemas.ts';
import { MEASURE_MS } from '../../../../../src/studio/requests/changes/measure-wait.ts';
import { MAX_LIVE_IDS } from '../../../../channel/live-protocol.ts';
import { onStudioEvent } from '../../../live/live.ts';
import type { StreamEvent } from '../../../live/sse.ts';
import type { EditorContext } from '../../context.ts';
import { coveredIds, frameItems } from '../../live/items.ts';
import type { EditorState, LiveItem } from '../../store.ts';
import { type Renames, renamed } from '../../sync/remap.ts';
import { TAB } from '../../sync/tab.ts';
import { messageAtWork } from './at-work.ts';
import { sendMeasured } from './change-api.ts';
import { changeOf } from './change-event.ts';

/** The most the studio takes at once. */
const MAX_FINDINGS = 20;

/** `items` under the ids their elements have after `renames`. */
const under = (items: readonly LiveItem[], renames: Renames): LiveItem[] =>
  items.map((item) => (item.id === null ? item : { ...item, id: renamed(renames, item.id) }));

/**
 * What the cards measured on `ids` and all in them that `before` did not have. A code finding is
 * left out: the studio finds those itself. `renames`: what the change named anew.
 */
export function newFindings(
  before: readonly LiveItem[],
  state: Pick<EditorState, 'live' | 'tree'>,
  ids: readonly string[],
  renames: Renames,
): ChangeFinding[] {
  const key = ({ rule, message, width }: LiveItem, id: string | null): string =>
    JSON.stringify([rule, message, width, id]);
  const known = new Set(under(before, renames).map((item) => key(item, item.id)));
  const near = coveredIds(ids, state.tree, []);
  return state.live
    .filter((item) => item.source === 'frame' && item.id !== null && near.has(item.id))
    .filter((item) => !known.has(key(item, item.id)))
    .slice(0, MAX_FINDINGS)
    .map(({ rule, message, id, width }) => ({ rule, message, element: id, width }));
}

/** What hears the stream for `ctx`; `io` is replaceable in tests. */
export function createAiChanges(
  { slug, store, history, bridge }: Pick<EditorContext, 'slug' | 'store' | 'history' | 'bridge'>,
  io: { send: typeof sendMeasured; now(): number },
): (event: StreamEvent) => void {
  /** The question about the page as it was before the message now at work, and its answers. */
  let asked: { message: string; request: number } | null = null;
  let untouched: LiveItem[] = [];
  store.subscribe((state) => {
    const message = messageAtWork(state)?.id;
    if (!state.on || message === undefined || message === asked?.message) return;
    const ids = state.tree.filter((node) => node.parent === null).map((node) => node.id);
    // A page that opens at a message already at work has no tree yet: asked once it is there.
    if (ids.length === 0) return;
    asked = { message, request: bridge.nextRequest() };
    untouched = [];
    bridge.sendLive({
      type: 'measure-live',
      request: asked.request,
      ids: ids.slice(0, MAX_LIVE_IDS),
      expect: [],
    });
  });
  // The live checks hear only their own questions, so nothing of this shows in the Checks.
  bridge.onLive((_frame, answer) => {
    if (answer.type !== 'live-facts' || answer.request !== asked?.request) return;
    untouched = [...untouched, ...frameItems(answer.facts, answer.width)];
  });

  return (event) => {
    const change = changeOf(event);
    if (change?.slug !== slug || change.tab !== TAB) return;
    const at = io.now();
    const { on, live } = store.get();
    const before = [...live, ...untouched];
    // The message's next change is held against the same page, under the ids this one leaves.
    untouched = under(untouched, change.outcome.renames);
    const adopted = history.adopt(change);
    // Nobody waits for a measure of what was put back.
    if (change.undo) return;
    if (!on) {
      void io.send(change.request, []);
      return;
    }
    void adopted.then(() => {
      const { applied } = store.get();
      if (applied === null) return;
      const stop = store.subscribe((state) => {
        if (state.on && state.measured < applied.count) return;
        stop();
        // The studio waits no longer, and a late answer would be taken for a later change's.
        if (io.now() - at >= MEASURE_MS) return;
        const { renames } = change.outcome;
        const found = state.on ? newFindings(before, state, applied.ids, renames) : [];
        void io.send(change.request, found);
      });
    });
  };
}

export function mountAiChanges(ctx: EditorContext): void {
  onStudioEvent(createAiChanges(ctx, { send: sendMeasured, now: () => Date.now() }));
}
