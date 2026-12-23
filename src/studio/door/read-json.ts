// A stranger's text as JSON. A text that is none is `undefined`, which no schema of the door takes.

export function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
