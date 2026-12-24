// The part of the swap's ports (`frame-swaps.ts`) that is the same on every page with a canvas: the
// clock, the messages to a frame, and how much of a card shows.

import { sendLeave, sendSwap } from '../../frames.ts';
import type { SwapIo } from './frame-swaps.ts';

export const swapPorts = {
  after: (ms, fn) => {
    const timer = setTimeout(fn, ms);
    return () => clearTimeout(timer);
  },
  swap: sendSwap,
  leave: sendLeave,
  visible: (frame) => {
    const canvas = document.querySelector('[data-canvas="scroll"]')?.getBoundingClientRect();
    if (!canvas) return 1;
    const box = frame.element.getBoundingClientRect();
    const width = Math.min(canvas.right, box.right) - Math.max(canvas.left, box.left);
    const height = Math.min(canvas.bottom, box.bottom) - Math.max(canvas.top, box.top);
    return width > 0 && height > 0 ? width * height : 0;
  },
} satisfies Partial<SwapIo>;
