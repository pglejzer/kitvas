import { type RefObject, useEffect, useLayoutEffect } from 'react';
import { placeFloating } from '../place/place.ts';

/**
 * While `open`, calls `onDismiss` on Escape and on a press outside `root`. The caller decides what
 * closing means (a menu gives the focus back to its trigger on Escape).
 */
export function useDismiss(
  open: boolean,
  root: RefObject<HTMLElement | null>,
  onDismiss: (reason: 'escape' | 'outside') => void,
): void {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss('escape');
    };
    const onPress = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        onDismiss('outside');
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPress);
    };
  }, [open, root, onDismiss]);
}

/**
 * While `open`, shows `panel` (a `popover="manual"` element) in the top layer and places it by
 * `anchor`: under it or over it, kept inside the view. It is placed again on scroll and resize.
 * `matchWidth` makes the panel at least as wide as the anchor.
 */
export function useFloating(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  align: 'start' | 'end',
  matchWidth = false,
): void {
  useLayoutEffect(() => {
    const box = panel.current;
    const from = anchor.current;
    if (!open || !box || !from) return;
    box.showPopover();
    const place = () => {
      const target = from.getBoundingClientRect();
      box.style.minWidth = matchWidth ? `${target.width}px` : '';
      const placed = placeFloating({
        anchor: target,
        panel: { width: box.offsetWidth, height: box.scrollHeight },
        view: {
          width: document.documentElement.clientWidth,
          height: document.documentElement.clientHeight,
        },
        align,
      });
      box.style.left = `${placed.left}px`;
      box.style.top = `${placed.top}px`;
      box.style.maxHeight = `${placed.maxHeight}px`;
    };
    place();
    const resized = new ResizeObserver(place);
    resized.observe(box);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      resized.disconnect();
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      if (box.matches(':popover-open')) box.hidePopover();
    };
  }, [open, anchor, panel, align, matchWidth]);
}
