/** The template of columns in the proportions of `parts`: `[8, 4]` is two columns, two to one. */
export function gridColumns(parts: readonly number[]): string {
  return parts.map((part) => `minmax(0, ${Math.max(0, part)}fr)`).join(' ');
}
