// The rules of the layout sweep (`scripts/layout-sweep.ts`): what a page drew, as boxes, held to
// "no two controls overlap, none leaves the window, the document does not scroll sideways".
// They know nothing of a browser.

export type Box = { x: number; y: number; width: number; height: number };

/** A control as the page drew it: `hit` when `elementFromPoint` at its centre is it or inside it;
 *  `within` the indexes of the controls that hold it in the DOM; `over` when it is in an open
 *  menu or the panel over the canvas, which cover what lies under them by design. */
export type Control = {
  index: number;
  label: string;
  box: Box;
  hit: boolean;
  within: readonly number[];
  over: boolean;
};

export type Drawn = {
  controls: readonly Control[];
  view: { width: number; height: number };
  scrollWidth: number;
};

export type Problem = { rule: 'overlap' | 'outside' | 'side-scroll'; detail: string };

/** Pixels two boxes may share, or a box may pass the window, before it counts (rounding, borders). */
export const SLACK = 2;

/** The boxes share more than `slack` px both across and down. */
export function crosses(a: Box, b: Box, slack: number = SLACK): boolean {
  const across = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const down = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return across > slack && down > slack;
}

export function layoutProblems(drawn: Drawn): Problem[] {
  const { controls, view, scrollWidth } = drawn;
  const problems: Problem[] = [];
  const shown = controls.filter((one) => one.hit);
  for (const [at, a] of shown.entries()) {
    for (const b of shown.slice(at + 1)) {
      if (a.within.includes(b.index) || b.within.includes(a.index)) continue;
      if (a.over !== b.over || !crosses(a.box, b.box)) continue;
      const across = Math.round(
        Math.min(a.box.x + a.box.width, b.box.x + b.box.width) - Math.max(a.box.x, b.box.x),
      );
      problems.push({ rule: 'overlap', detail: `${a.label} and ${b.label} cross by ${across} px` });
    }
    // Past the window's side only: one below the fold is in a scroller, reached by scrolling.
    const { x, width } = a.box;
    if (x < -SLACK || x + width > view.width + SLACK) {
      problems.push({ rule: 'outside', detail: `${a.label} leaves the window` });
    }
  }
  if (scrollWidth > view.width) {
    problems.push({
      rule: 'side-scroll',
      detail: `the document is ${scrollWidth} px wide in ${view.width}`,
    });
  }
  return problems;
}
