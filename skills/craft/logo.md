# A logo: facts, one decision, drawn by you

Read by the craft skill when the subject is a logo or the icon of an app. You draw a logo yourself, because you see the result: no `kitvas:sketcher`, no `kitvas:patcher`. Before you draw read `reference/craft.md` and `reference/craft-marks.md` whole; every rule there but the report holds for you.

A strong mark is one fact about its owner, shown by one decision that the whole drawing obeys. A correct drawing of a thing from its trade is a pictogram, however tidy.

## 1. Facts (step 2)

Ask in one message, each question short, and leave out what the request or the project already says:

1. What is it, what does it do, and for whom?
2. What is true of it and of nobody else in its trade: how it is made, where, a number, a habit, a story? A photo, when it is a thing of their own.
3. What must nobody take the mark for?
4. Whose look: the project's kit (the default), or a style and colours of its own?
5. Which known logos have the character they want: one plain solid, a figure, movement, the name alone? Only the character is taken, never a shape, and it decides the kinds of section 2.
6. For a logo with its name: are the letters drawn new (the default) or set in a typeface? Offer two or three open ones that fit, in the project already or a package they install themselves (`@fontsource/<name>`; kitvas installs nothing).

Adjectives and a list of interests are no facts yet: ask once more, for the one thing behind them. Write the character under the brief's `Look` and the other answers under its `Facts`, one a line, in the person's words. What nobody told you is "not known" there: a guess is never written as a fact, least of all what a name or a surname means. When the person wants no questions, the facts are the name and what the request says.

For a typeface run, after step 4, `KITVAS craft letters <slug> --text "<name>" --font <file or npm:package> [--weight <number>] --json` and give the person `data.svg` to open. Show a `data.warning` and use that font only on their yes. Write the font, its weight and its licence under the brief's `Name`.

## 2. Ideas in words

Before you draw anything, write `v<N>/rough/ideas.md`, also when the person wants no questions and when there is no browser: the ideas that come first are the ones every firm of the trade gets. Twelve lines, each `the fact | word, letter, form or thing | the decision | what a stranger calls it, and of what trade`.

- **Word**: the name is short, or holds the idea itself. The decision changes one letter or the whole row, with no picture beside the name.
- **Letter**: its shape can become the fact.
- **Form**: a relation or a process that no thing shows (to hand over, to grow, to hold together). Always shown with the name.
- **Thing**: the exact kind, not the class; the view whose outline tells it from its nearest look-alike; the one feature only this kind has. Look at the person's photo, or learn its parts and kinds with the scout of step 4, before you write the line.

The decision is one sentence someone could draw from over the phone. Decisions that carry marks made by people:

- a letter is the thing, or the gap between two shapes is the second thing;
- one part repeated by one rule, with one break in it that means the fact;
- one line or one strip makes everything;
- a strong outer shape cuts the subject;
- one feature is pushed far past nature;
- a building rule from another world (only steps, only discs, only parallel bars) makes the whole subject;
- one part is swapped for another thing;
- something changes step by step along the mark.

One line, as an example of the form alone: `mends umbrellas and nothing else | thing | an umbrella from above, eight equal panels, one of them turned the wrong way | an umbrella; repairs`.

Strike a line with `x` and the reason when it would fit another firm of the trade as well, when the stranger names another trade or an everyday sign, when it needs two facts at once, or when it is a known brand's mark or under `Earlier rounds`. Six lines must hold, with at least three decisions and two kinds among them: write more until they do.

## 3. Draw and look

1. Draw the six as `v<N>/rough/1.svg` to `6.svg` (R-MARK-4) with one short script kept outside the project: every shape comes from a few named numbers (a width, a radius, a count, an angle), so one change redraws the mark. Push each decision further than seems right.
2. Run `KITVAS craft rough <slug> --json` and open `data.sheet` with the Read tool: every shape at 128, 32 and 16 px. On `BROWSER_MISSING` go on, and tell the person that nobody has seen the marks drawn.
3. For each number write what you see and the trade you would take it for, and only then read its line. Then ask: is the decision the first thing seen, at 16 px too? Which part can go with nothing lost? Is it the subject's parts set side by side, with no decision holding them?
4. A redraw gets the next number, so old and new stand on one sheet. Keep the better one, which is often the old one. A round that changed only gaps, radii or symmetry changed nothing: take another line of `ideas.md`. At most three rounds.
5. Keep three that differ in fact or in decision, of two kinds at least. Tell the person in a few lines which and why, with the path of the sheet, so they can name another. Do not wait for an answer.

## 4. The three sketches (steps 5 and 6)

Write A, B and C and their reasons files by the rules for the files and for the stage final. Each is one rough drawn clean, at the proportions that made it strong: two roughs are never joined into one sketch. Each also has its sign for a tab and an avatar: under 24 px the sketch draws, in a square `viewBox`, only the part that carries the decision (a word: its one letter). The accent colour goes on the part that is the decision. A mirrored mark says calm and trust, a broken symmetry says daring: choose by the facts and say which. Build, check, and compare the board's shot with the sheet: where the decision is weaker than in the rough, return to the rough's drawing.

Tell the person four things of each sketch: the fact, the decision, the nearest mark or that you know none (R-CRAFT-20), and its weakest point. The checks measure thin lines, contrast and the one-colour variant, so never offer "no findings" as a sign that a mark is good. Ask first what each looks like and what it reminds them of, and only then which one. A reading they do not want drops the sketch.

## 5. After the pick (step 7)

Before you start a new version, write in one sentence what a person will see from across the room that was not there before. Without such a sentence the change is finish and goes into the version at hand. "It looks like the last one" and "it has no character" are answered with another decision (section 2), never with finish. When a whole round is turned down, ask two things before you draw again: what was wrong with it (the kind, the subject, too weak, not about them), and question 5 once more.

Finish once, when the idea is settled: gaps that do one job measured and equal, the corrections for the eye (R-MARK-7, R-MARK-15), a simpler drawing for sizes up to 24 px (R-MARK-13).

## 6. At the end (step 8)

Ask whether the logo goes into a kit, and into which one (`KITVAS kit list --json`); the person may want it in none. A logo that follows the kit draws with that kit's tokens, so offer that kit alone. One with a look of its own can go into any: `KITVAS craft add <slug> --kit <id> --json`. Then offer the export, also when it goes into no kit.
