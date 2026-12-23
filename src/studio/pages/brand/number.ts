// A comment's number (plan 69): a small speech mark in its author's colour. A file of its own that
// imports nothing, as `person.ts`, so a frame's overlay and the studio's skin draw the same one.
// White on every colour of `PEOPLE_TONES` is 4.5 to 1 or more, so it is written here.

/** The look of a comment's number; `--who` is its author's colour, the pointed corner bottom left. */
export const NUMBER_RULES: string = `
.comment-number {
  display: inline-grid; place-items: center; box-sizing: border-box; height: 22px; min-width: 22px;
  padding: 0 6px; border-radius: 11px 11px 11px 3px; background: var(--who); color: white;
  font: 700 11px/1 system-ui, -apple-system, "Segoe UI", sans-serif; letter-spacing: 0;
  font-variant-numeric: tabular-nums;
}
`;
