/** Whether the person asks for reduced motion: a script then scrolls at once. */
export const reducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
