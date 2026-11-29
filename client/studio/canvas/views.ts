// The views of the canvas (plan 31, goal 9). Back returns to the view before the last jump: Fit,
// zoom to selection, Every width, a press on the minimap and a saved view are jumps; a pan, a
// scroll and a zoom by the wheel are not. Saved views keep a place and a zoom by name, per draft,
// in the browser (`kitvas.views.<slug>`), as the options row keeps its state: storage may be off
// or throw, and then there are none. A view is its centre in world pixels and the zoom. The rules
// are pure; `createJumps` keeps the trail for the canvas.

import { isRecord } from '../../../src/shared/values/guards.ts';

/** A view of the canvas: its centre in world pixels, and the zoom. */
export type View = { x: number; y: number; zoom: number };
export type SavedView = View & { name: string };

/** Back goes this many jumps back at most. */
export const MAX_TRAIL = 50;
export const MAX_SAVED = 20;
export const MAX_NAME = 40;

const same = (a: View, b: View): boolean => a.x === b.x && a.y === b.y && a.zoom === b.zoom;

/** The trail after a jump from `from`: pushed, the oldest dropped past `MAX_TRAIL`; one view once. */
export function jumped(trail: readonly View[], from: View): View[] {
  const last = trail[trail.length - 1];
  if (last && same(last, from)) return [...trail];
  return [...trail, from].slice(-MAX_TRAIL);
}

/** Back: the view before the last jump, and the trail without it; `null` with none. */
export function stepBack(trail: readonly View[]): { trail: View[]; to: View } | null {
  const to = trail[trail.length - 1];
  return to ? { trail: trail.slice(0, -1), to } : null;
}

/** The browser's storage. Any use of it may throw (storage off), so each is guarded where made. */
export const browserStorage: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};

const keyOf = (slug: string): string => `kitvas.views.${slug}`;
const isName = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 1 && value.length <= MAX_NAME;
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** A draft's saved views, at most `MAX_SAVED`; anything unreadable is none. */
export function readSaved(slug: string, storage: Pick<Storage, 'getItem'>): SavedView[] {
  let read: unknown;
  try {
    read = JSON.parse(storage.getItem(keyOf(slug)) ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(read)) return [];
  const saved: SavedView[] = [];
  for (const one of read.slice(0, MAX_SAVED)) {
    if (!isRecord(one)) continue;
    const { name, x, y, zoom } = one;
    if (isName(name) && isNumber(x) && isNumber(y) && isNumber(zoom) && zoom > 0) {
      saved.push({ name, x, y, zoom });
    }
  }
  return saved;
}

/** Keeps a draft's saved views, at most `MAX_SAVED`. */
export function writeSaved(
  slug: string,
  saved: readonly SavedView[],
  storage: Pick<Storage, 'setItem'>,
): void {
  const kept = saved.slice(0, MAX_SAVED).map(({ name, x, y, zoom }) => ({ name, x, y, zoom }));
  try {
    storage.setItem(keyOf(slug), JSON.stringify(kept));
  } catch {
    // Storage is off or full: the views last for this visit.
  }
}

/** The first of `nameOf(1)`, `nameOf(2)`, … that no saved view has ("View 1" by default). */
export function freeName(saved: readonly SavedView[], nameOf: (n: number) => string): string {
  for (let n = 1; ; n += 1) {
    const name = nameOf(n);
    if (!saved.some((one) => one.name === name)) return name;
  }
}

export type Jumps = {
  /** A jump is about to move the view: Back will come back to the view shown now. */
  jumping(): void;
  /** Back to the view before the last jump; nothing without one. */
  back(): void;
  /** Hears each jump, before it moves, with the view it leaves. */
  onJump(listener: (from: View) => void): () => void;
};

/** `go` shows a view (not a jump); `canBack` hears whether Back has a view to go to. */
export function createJumps(deps: {
  view(): View;
  go(to: View): void;
  canBack(on: boolean): void;
}): Jumps {
  let trail: View[] = [];
  const listeners = new Set<(from: View) => void>();
  return {
    jumping() {
      const from = deps.view();
      trail = jumped(trail, from);
      deps.canBack(true);
      for (const listener of [...listeners]) listener(from);
    },
    back() {
      const step = stepBack(trail);
      if (!step) return;
      trail = step.trail;
      deps.canBack(trail.length > 0);
      deps.go(step.to);
    },
    onJump(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
