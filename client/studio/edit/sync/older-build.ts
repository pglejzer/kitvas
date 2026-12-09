// The mark in the version menu's button while the studio refuses the draft's builds: the frames
// show its last good build, and the mark's tooltip and name say so with the refusal's words, which
// name what fixes it. The words come from a `build` event that failed with them, and from the edit
// state when the page opens or reads it again; a build that succeeded hides the mark. A failed
// build never loads a frame or the page (`live-frame.ts`, `needsReload`).

import { buildOf } from '../../live/job-events.ts';
import { onStudioEvent } from '../../live/live.ts';
import type { StreamEvent } from '../../live/sse.ts';
import type { EditorContext } from '../context.ts';
import { text } from '../texts.ts';

/** Keeps the mark as the edit state and the build events say; returns what hears the events. */
export function createOlderBuild(
  ctx: Pick<EditorContext, 'slug' | 'store' | 'main'>,
): (event: StreamEvent) => void {
  const { slug, store, main } = ctx;
  // Drawn hidden, with no words, in the bar of a version the editor runs on (`editor-bar.ts`).
  const mark = main.querySelector<HTMLElement>('[data-older-build]');
  let reason: string | null = null;

  function take(next: string | null): void {
    if (next === reason || mark === null) return;
    reason = next;
    mark.hidden = reason === null;
    if (reason === null) return;
    const words = text('olderBuild', { reason });
    mark.title = words;
    mark.setAttribute('aria-label', words);
  }

  // Only new words of the state count: an answer that rewrites the state keeps the words it read
  // before, which a build heard since may have made old.
  store.subscribe((state, previous) => {
    const now = state.edit?.reason ?? null;
    if (now !== (previous.edit?.reason ?? null)) take(now);
  });

  return (event) => {
    const build = buildOf(event);
    if (build === undefined || build.slug !== slug) return;
    if (build.state === 'succeeded') take(null);
    else if (build.reason !== undefined) take(build.reason);
  };
}

export function mountOlderBuild(ctx: EditorContext): void {
  onStudioEvent(createOlderBuild(ctx));
}
