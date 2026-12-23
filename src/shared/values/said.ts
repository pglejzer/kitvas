// Text others wrote, for a person to read: what people type (a name, a comment), cleaned once, where
// it comes in, and what a terminal is told.

/**
 * Control characters but the line break and the tab, and the marks that turn the direction of a
 * text. A terminal obeys some of them: it writes the clipboard or clears the screen.
 */
const UNSEEN = /(?![\n\t])[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;

/** `text` without control characters and direction marks; its line breaks and tabs stay. */
export const withoutUnseen = (text: string): string => text.replace(UNSEEN, '');

/** `json` with each of those marks written as its escape, so it reads back as the same data. */
export const escapeUnseen = (json: string): string =>
  json.replace(UNSEEN, (mark) => `\\u${mark.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * The tag characters: a hidden copy of plain letters, which a browser does not draw and a language
 * model reads. Without them the flags of England, Scotland and Wales become a black flag. Not part of
 * `UNSEEN`: each is two UTF-16 units, and `escapeUnseen` writes one.
 */
const TAGS = /[\u{e0000}-\u{e007f}]/gu;

/** A comment: its line breaks stay, never more than two in a row; any other white space is a space. */
export const cleanText = (text: string): string =>
  withoutUnseen(text.replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/[^\S\n]/g, ' '))
    .replace(TAGS, '')
    .replace(/\n(?: *\n){2,}/g, '\n\n')
    .trim();

/** A letter of any alphabet with at most two marks of its own (Thai, Hindi). \p{DI}: draws nothing by design. */
export const NAME_LETTER = /(?!\p{DI})\p{L}(?:(?!\p{DI})\p{M}){0,2}/gu;

/** A name: its letters alone. */
export const cleanName = (name: string): string =>
  (name.normalize('NFKC').match(NAME_LETTER) ?? []).join('');
