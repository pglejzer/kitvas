# 0170. The letters of a word mark may be set in a typeface

Date: 2026-12-22. Status: accepted. Changes ADR 0155 in part (the letters of a name are no longer always drawn from scratch). Plan 61.

## Context

A sketcher drew every letter of a logo's name from nothing, because kitvas could not read the outlines of a font (the last line of ADR 0155). Many word marks are a name set in a typeface with its spacing tuned, and a person may already have that typeface. A logo must also work where no font is installed, so the letters have to end as paths.

## Decision

- **A name may be set in a typeface.** For a logo with its name, craft asks whether the letters are drawn new, which stays the default, or set in a typeface. `craft letters` writes the name into `v<N>/letters/` as one path a letter, kerned as the font says, in one box for every font, and a picture of the word. The sketcher takes these paths as they are (R-MARK-18).
- **`fontkit` reads the font.** It reads TTF, OTF, WOFF and WOFF2, sets a variable font to a weight, and kerns. It loads through the shared loader, like every package.
- **The font is the person's.** It is a file, or a font package installed in the project. kitvas installs none.
- **The licence is said, never judged.** It is read from the font's own name table, else from the `LICENSE` file that came with it. When it names no open licence kitvas knows, the answer carries a warning and the person decides. The command does not refuse.

## Turned down

- **`opentype.js`.** It reads no WOFF2, which is what font packages and kits ship.
- **A reader of our own.** Compressed tables, variable outlines and kerning are a font engine, and one exists.
- **Asking the browser.** It draws glyphs and gives no outlines.
- **A logo that keeps live text.** It needs the font everywhere the logo goes.

## Consequences

- One more package, with six of its own, is installed with kitvas.
- Letters are never joined into a ligature: a word mark has one path a letter.
- A font package splits its letters over files. A name that needs two of them has no kerning between a letter of one and a letter of the other.
