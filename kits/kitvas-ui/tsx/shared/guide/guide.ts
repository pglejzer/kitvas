export type Match = { score: number; at: number[] };

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from }, (_, index) => from + index);

const isLetter = (char: string | undefined): boolean =>
  char !== undefined && /[\p{L}\p{N}]/u.test(char);

/**
 * How well `query` finds `label`: 0 the start of the label, 1 the start of a word, 2 the letters
 * inside, 3 the letters apart, 4 only the extra `words`. `at` holds the label's matched places.
 */
export function matchLabel(label: string, query: string, words = ''): Match | null {
  const q = query.trim().toLowerCase();
  if (q === '') return { score: 0, at: [] };
  const text = label.toLowerCase();
  if (text.startsWith(q)) return { score: 0, at: range(0, q.length) };
  for (let from = 1; from < text.length; from += 1) {
    if (!isLetter(text[from - 1]) && text.startsWith(q, from)) {
      return { score: 1, at: range(from, from + q.length) };
    }
  }
  const inside = text.indexOf(q);
  if (inside >= 0) return { score: 2, at: range(inside, inside + q.length) };
  const apart: number[] = [];
  for (let index = 0; index < text.length && apart.length < q.length; index += 1) {
    if (text[index] === q[apart.length]) apart.push(index);
  }
  if (apart.length === q.length) return { score: 3, at: apart };
  return words.toLowerCase().includes(q) ? { score: 4, at: [] } : null;
}

export type RankedGroup<T> = { label: string; entries: { item: T; at: number[] }[] };

/**
 * Keeps the items `query` finds, the best first inside a group (ties keep their order), and the
 * groups by their best item. An empty query keeps everything in order.
 */
export function rankGroups<T extends { label: string; words?: string }>(
  groups: { label: string; items: T[] }[],
  query: string,
): RankedGroup<T>[] {
  const ranked = groups.flatMap((group, order) => {
    const found = group.items.flatMap((item, place) => {
      const match = matchLabel(item.label, query, item.words);
      return match ? [{ item, at: match.at, score: match.score, place }] : [];
    });
    if (found.length === 0) return [];
    found.sort((a, b) => a.score - b.score || a.place - b.place);
    const entries = found.map(({ item, at }) => ({ item, at }));
    return [{ group: { label: group.label, entries }, best: found[0]?.score ?? 0, order }];
  });
  ranked.sort((a, b) => a.best - b.best || a.order - b.order);
  return ranked.map((entry) => entry.group);
}

/** A label cut into runs, the letters at `at` apart from the rest. */
export function marksOf(
  label: string,
  at: number[],
): { text: string; hit: boolean; start: number }[] {
  const runs: { text: string; hit: boolean; start: number }[] = [];
  Array.from(label).forEach((char, index) => {
    const hit = at.includes(index);
    const last = runs[runs.length - 1];
    if (last && last.hit === hit) last.text += char;
    else runs.push({ text: char, hit, start: index });
  });
  return runs;
}

/** The nearest step from `from` in the direction `dir` whose target is on the page, or -1. */
export function stepAt(found: boolean[], from: number, dir: 1 | -1): number {
  for (let index = from; index >= 0 && index < found.length; index += dir) {
    if (found[index]) return index;
  }
  return -1;
}

export type KeyFacts = {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

/** `spec` is keys joined by `+`, the last the key: `mod` is Cmd on a Mac and Ctrl elsewhere. */
export function isHotkey(spec: string, press: KeyFacts, mac: boolean): boolean {
  const parts = spec.toLowerCase().split('+');
  const key = parts.pop();
  const has = (name: string) => parts.includes(name);
  return (
    press.key.toLowerCase() === key &&
    press.metaKey === (has('mod') && mac) &&
    press.ctrlKey === (has('mod') && !mac) &&
    press.shiftKey === has('shift') &&
    press.altKey === has('alt')
  );
}
