// A run of arrow presses on selected things (plan 31, task 5): each press moves the figures at
// once through the board's view, and the stored places are written once, `NUDGE_MS` after the last
// press, so a run is one request and one undo step. Nothing here reads a layout.

import type { BoardView } from '../../board/board.ts';
import type { Point } from '../../canvas/zoom.ts';

/** The run of nudges is written this long after the last press. */
export const NUDGE_MS = 400;

const STEPS: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** The way an arrow key nudges: 1 px, with Shift 10 px; `null` for any other key. */
export function nudgeOf(code: string, shift: boolean): Point | null {
  const step = STEPS[code];
  if (step === undefined) return null;
  const by = shift ? 10 : 1;
  return { x: step.x * by, y: step.y * by };
}

export type NudgeDeps = {
  view(): BoardView | null;
  commit(places: ReadonlyMap<string, Point>): void;
  wait?: number;
};

export function createNudge(deps: NudgeDeps): {
  press(names: readonly string[], dx: number, dy: number): void;
  flush(): void;
} {
  /** The stored places of the run so far; the last of each thing is the one written. */
  let run = new Map<string, Point>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  function flush(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (run.size === 0) return;
    const places = run;
    run = new Map();
    deps.commit(places);
  }

  function press(names: readonly string[], dx: number, dy: number): void {
    const view = deps.view();
    if (view === null) return;
    const boxes = view.boxes();
    const drawn = new Map<string, Point>();
    for (const name of names) {
      const box = boxes.get(name);
      if (box !== undefined) drawn.set(name, { x: box.x + dx, y: box.y + dy });
    }
    if (drawn.size === 0) return;
    for (const [name, place] of view.placeDrawn(drawn)) run.set(name, place);
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(flush, deps.wait ?? NUDGE_MS);
  }

  return { press, flush };
}
