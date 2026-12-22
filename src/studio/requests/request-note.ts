// A request made from a note of the draft, and the note it closes.

import { type DraftStore, readNotes, setNoteDone, writeNotes } from '../../drafts/index.ts';

/** A note for Claude names the request it made, so closing the request closes the note. */
export function linkNote(drafts: DraftStore, slug: string, note: string, request: string): void {
  try {
    const file = readNotes(drafts, slug);
    if (!file.notes.some((each) => each.id === note && each.request !== request)) return;
    const notes = file.notes.map((each) => (each.id === note ? { ...each, request } : each));
    writeNotes(drafts, slug, { ...file, notes });
  } catch {
    // The request is kept already; a note that cannot be written is the notes' own problem.
  }
}

/** Claude closed a note's request: the note is done. A note deleted since is left alone. */
export function closeNote(drafts: DraftStore, slug: string, note: string): void {
  try {
    setNoteDone(drafts, slug, note, true);
  } catch {
    // The answer is kept already; there is no note to mark.
  }
}
