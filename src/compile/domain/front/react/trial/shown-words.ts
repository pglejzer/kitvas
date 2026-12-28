// The words an example writes, and whether a page's text shows them.

import { heldIn } from './elements.ts';

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** `text` shows `words` as whole words: no letter or digit right before or after them. No words show nothing. */
export function showsWords(text: string, words: string): boolean {
  if (words === '') return false;
  for (let at = text.indexOf(words); at >= 0; at = text.indexOf(words, at + 1)) {
    const before = text[at - 1] ?? '';
    const after = text[at + words.length] ?? '';
    if (!WORD_CHAR.test(before) && !WORD_CHAR.test(after)) return true;
  }
  return false;
}

/** The head of a render function that returns an element: its braces, parameters and arrow are code. */
const RENDER_HEAD = /^\{\s*\(.*?\)\s*=>\s*\(?(?=<)/s;

/**
 * The words `code` writes between its tags, white space made single. A render function writes the
 * words its result writes: its head and its closing brace are no words.
 */
export const wordsIn = (code: string): string =>
  (RENDER_HEAD.test(code.trim())
    ? code
        .trim()
        .replace(RENDER_HEAD, () => '')
        .replace(/\)?\s*\}$/, () => '')
    : code
  )
    .replace(/<[^>]*>/g, () => ' ')
    .replace(/\s+/g, () => ' ')
    .trim();

/**
 * The words `code` writes between the tags of its first element named `name`, when it writes them
 * nowhere else (a tag's name is no word); else `''`: words another attribute or element writes too
 * prove nothing of this one.
 */
export function ownWords(name: string, code: string): string {
  const held = heldIn(name, code);
  const words = wordsIn(held);
  const rest = code.replace(held, () => '').replace(/<\/?[A-Za-z][\w.]*/g, () => ' ');
  return words === '' || rest.includes(words) ? '' : words;
}
