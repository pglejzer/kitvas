// A name as plain words: `ListItem` is `List item`. Used where a text is missing and an example
// needs one.

const isUpper = (c: string | undefined): boolean => c !== undefined && /[A-Z]/.test(c);
const isLower = (c: string | undefined): boolean => c !== undefined && /[a-z0-9]/.test(c);

/** The first sentence of a doc comment: up to the first `. ` or the end, spaces collapsed. */
export function firstSentence(doc: string): string {
  const text = doc.split(/\s+/).filter(Boolean).join(' ');
  const end = text.indexOf('. ');
  return end < 0 ? text : text.slice(0, end + 1);
}

/** How many characters two names start with in common. */
export const commonPrefix = (a: string, b: string): number => {
  let length = 0;
  while (length < a.length && a[length] === b[length]) length++;
  return length;
};

export function inWords(name: string): string {
  const words: string[] = [];
  let start = 0;
  for (let i = 1; i < name.length; i++) {
    const c = name[i];
    const before = name[i - 1];
    const after = name[i + 1];
    const starts =
      isUpper(c) &&
      (isLower(before) || (isUpper(before) && after !== undefined && /[a-z]/.test(after)));
    if (starts) {
      words.push(name.slice(start, i));
      start = i;
    }
  }
  words.push(name.slice(start));
  return words
    .map((word, i) => (i === 0 || word === word.toUpperCase() ? word : word.toLowerCase()))
    .join(' ');
}
