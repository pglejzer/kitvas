// What code opened above the page (`showPopover`, `showModal`): no markup opens it.

/** On such an element, in the markup a run of the package kept: `popover` or `modal`. */
export const LAYER_MARK = 'data-kv-layer';

/**
 * Runs in the page, and names nothing of this module: opens each element that carries the mark and
 * is not open, as one taken out of the page and put back is not. Focus stays where it was.
 */
export function openLayers(): void {
  const focused = document.activeElement;
  for (const one of document.querySelectorAll<HTMLElement>('[data-kv-layer]')) {
    if (one.matches(':popover-open, :modal')) continue;
    if (one.getAttribute('data-kv-layer') === 'popover') one.showPopover();
    else if (one instanceof HTMLDialogElement) {
      one.open = false;
      one.showModal();
    }
  }
  const now = document.activeElement;
  if (now !== focused && now instanceof HTMLElement) now.blur();
}
