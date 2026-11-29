// Fast Refresh of the render a frame shows (ADR 0103). A draft script that runs on the vendor part
// and the entry of the page registered its components with React Refresh while it ran
// (`src/render/domain/refresh.ts`); this has React draw the render again with them, in place. A
// component keeps its state while its hooks stay the same, and every other one starts again.

type Scope = { __KITVAS_VENDOR__?: { refresh?: { performReactRefresh?: () => unknown } } };

/** What is read of `#root`: whether React left anything in it. */
type Root = { readonly firstChild: object | null };

/**
 * Draws the render in `root` again with the draft code that ran last. `thing` is the page's mark
 * on `<html>` (`data-thing`), none on a card's page. It throws when a thing's page does not show
 * its thing (the entry looked it up once, when its script ran, and only a mount writes the mark),
 * when the vendor part has no React Refresh, when the script registered nothing, or when the new
 * code left a root that showed something empty (a render that threw, which React took out): the
 * frame then takes the bundle whole.
 */
export function refreshRender(
  root: Root | null,
  thing: string | undefined,
  scope: object = globalThis,
): void {
  if (thing !== undefined && thing !== 'shown') {
    throw new Error('kitvas: the page does not show its thing');
  }
  const perform = (scope as Scope).__KITVAS_VENDOR__?.refresh?.performReactRefresh;
  if (typeof perform !== 'function') {
    throw new Error('kitvas: the vendor part has no React Refresh');
  }
  const drawn = root !== null && root.firstChild !== null;
  if (perform() === null) throw new Error('kitvas: the draft script registered no component');
  if (drawn && root?.firstChild === null) throw new Error('kitvas: the refreshed render is empty');
}
