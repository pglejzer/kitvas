// The fonts of the operating systems. A stack that opens with one is meant to look like the system it
// is on, so no check calls it missing.

/**
 * The families an operating system ships and the generic ones, in lower case: a stack lists those of
 * several systems, and no machine has them all.
 */
const SYSTEM_FAMILIES = new Set([
  ...['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'math', 'emoji', 'fangsong'],
  ...['system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded'],
  ...['-apple-system', 'blinkmacsystemfont', 'segoe ui', 'helvetica neue', 'helvetica', 'arial'],
  ...['pingfang sc', 'hiragino sans gb', 'microsoft yahei', 'ubuntu', 'cantarell', 'oxygen'],
  ...['sfmono-regular', 'sf mono', 'menlo', 'monaco', 'consolas', 'liberation mono'],
  ...['courier new', 'courier', 'georgia', 'times new roman', 'times', 'tahoma', 'verdana'],
  ...['apple color emoji', 'segoe ui emoji', 'segoe ui symbol', 'noto color emoji'],
]);

/** Whether `family` is one of them, in any letter case. */
export const isSystemFont = (family: string): boolean => SYSTEM_FAMILIES.has(family.toLowerCase());
