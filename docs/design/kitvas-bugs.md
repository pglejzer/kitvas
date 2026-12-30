# kitvas bugs found while using it

**Count (2026-12-30):** 0 open · 0 fixed in code, to confirm in the lab · 3 fixed, not committed · 407 fixed, confirmed and removed (in git).

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-404); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

None.

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

None.

## Fixed

### KB-402: the check reports an SVG word with a set length as cut off

- **What happens:** `a11y/text-spacing` says an SVG `text` drawn to its `textLength` is cut off when the spacing is widened, though the word is drawn whole, between its own edges.
- **Seen in:** a draft of a personal site in kitvas-lab, 2026-12-30.
- **Cause:** `readSpacing` (`playwright-spacing.ts`) held the Range rects of a block to the block's own box, and a Range counts the letter spacing after the last letter, which `textLength` does not draw.
- **State:** fixed. An SVG text's extent is its own box, so only a box above it that cuts its overflow can cut it. Test: "spacing names the text that is cut, not its box or hidden text; overlaps are pairs".

### KB-403: a space that hangs past a wrapped line counts as cut text

- **What happens:** `a11y/text-spacing` says the text of a code block is cut off when the spacing is widened, though every character stands inside it.
- **Seen in:** a draft of a personal site in kitvas-lab, 2026-12-30.
- **Cause:** `readSpacing` (`playwright-spacing.ts`) read the Range rects of whole text nodes, and under `white-space: pre-wrap` the space at the end of a line hangs past the box.
- **State:** fixed. The rects are those of the runs of characters between white space. Test: "spacing names the text that is cut, not its box or hidden text; overlaps are pairs".

### KB-404: a faint backdrop behind text is reported as a graphic nobody can see

- **What happens:** `a11y/graphic-contrast` says `fix` for a large decorative svg drawn near the ground's tone, with `aria-hidden="true"` and the page's name standing on it.
- **Seen in:** a draft of a personal site in kitvas-lab, 2026-12-30.
- **Cause:** the `graphics` pass (`playwright-graphics.ts`) took every inline svg for a graphic needed to understand the content.
- **State:** fixed. A graphic that is hidden from a screen reader and has seen text on it is left out; an icon beside its label is still read. Test: "the graphics pass tells a graphic that vanishes from one that reads, and leaves the page as it was".

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Another 101, confirmed in the lab or committed by 2026-12-24, were removed after commit `31074491`, and KB-381 to KB-384, confirmed on 2026-12-29, after commit `2a4ae38e`. KB-385 to KB-398, confirmed by 2026-12-30, were removed after commit `9fbc2f04`. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.
