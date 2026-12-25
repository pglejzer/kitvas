// Number helpers shared by `src/` and `client/`. Package-free: imports nothing.

/** `value` held between `low` and `high`. */
export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** A short stable hash of a text: FNV-1a, a whole number under 2 ** 32. */
export function shortHash(text: string): number {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0;
  return hash;
}
