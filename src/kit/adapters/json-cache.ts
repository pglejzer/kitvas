// The parsed value of a kit's JSON file, kept while its text stays the same: the read stays, the
// parse and the work built on the value's identity (`load-kit.ts`) are skipped.

const parsed = new Map<string, { text: string; value: unknown }>();

/** `JSON.parse(text)` of `file`; the same value object while the text is the same. Throws on bad JSON. */
export function parseJsonFile(file: string, text: string): unknown {
  const known = parsed.get(file);
  if (known?.text === text) return known.value;
  const value: unknown = JSON.parse(text);
  parsed.set(file, { text, value });
  return value;
}
