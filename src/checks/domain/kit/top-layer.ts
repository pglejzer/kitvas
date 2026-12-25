// What code opened above the page (`showPopover`, `showModal`): no markup opens it.

/**
 * On such an element, in the markup a run of the package kept: `modal`, or `popover` with its number
 * among those the page showed.
 */
export const LAYER_MARK = 'data-kv-layer';
/** On the element a popover was opened from, by which the browser places it: the popover's number. */
export const SOURCE_MARK = 'data-kv-source';

/**
 * Runs in the page, and names nothing of this module: opens each element that carries the mark and
 * is not open, as one taken out of the page and put back is not. Focus stays where it was.
 */
export function openLayers(): void {
  const focused = document.activeElement;
  for (const one of document.querySelectorAll<HTMLElement>('[data-kv-layer]')) {
    if (one.matches(':popover-open, :modal')) continue;
    const [kind, at] = one.getAttribute('data-kv-layer')?.split(' ') ?? [];
    const source = document.querySelector<HTMLElement>(`[data-kv-source="${at}"]`);
    if (kind === 'popover') one.showPopover(source === null ? {} : { source });
    else if (one instanceof HTMLDialogElement) {
      one.open = false;
      one.showModal();
    }
  }
  const now = document.activeElement;
  if (now !== focused && now instanceof HTMLElement) now.blur();
}
