# An icon or a logo: look, rough shapes, three sketches

Read by the craft skill when the subject is an icon or a logo. `KITVAS` and the rules for agents are those of `SKILL.md`. A good mark is chosen from many: the sketcher draws a dozen rough black shapes, you look at all of them, and only three are worked out.

## Whose look it is (step 2, a logo only)

A logo may follow the project's kit, or have a style and colours of its own. When the person has not said which, ask, with the kit as the default, in the same message as any other question of step 2. Write the answer under the brief's `Look`, with the colours and the style in the person's words. An icon always follows the kit: it stands among the kit's icons.

## Rough shapes (step 5, before the sketches)

1. Start one `kitvas:sketcher` on model Sonnet. Its prompt has `Stage: rough`, the draft folder and its latest version folder, the subject, the name and the description, the paths of `reference/craft.md`, `reference/craft-marks.md` and the saved context, your note on the example, and the paths of the images in `reference/`.
2. Run `KITVAS craft rough <slug> --json` and open `data.sheet` with the Read tool: every shape at 128, 32 and 16 px. On `BROWSER_MISSING` choose by the sketcher's report and tell the person that nobody has seen the shapes drawn.
3. Judge with your eyes first. For each number write down what you see in two or three words, and only then read its line in `rough/ideas.md`. Drop a shape that you did not read as its idea, that turns to mud at 16 px, that is a stock pictogram or near a known brand's mark (R-CRAFT-18 to R-CRAFT-20), or that is drawn wrong: parts that just touch, uneven gaps, a shape off its centre.
4. Keep the three strongest that differ in idea, one for each style when the brief names styles. When fewer than three hold, start the sketcher once more with what you saw at each number: it draws new ideas in place of the dropped numbers. Draw the sheet again and judge again.
5. Tell the person in a few lines which three go on and why, with the path of the sheet, so they can name another. Do not wait for an answer.

## The three sketches (step 5)

Start the sketcher as step 5 says, with `Stage: final`, the path of `reference/craft-marks.md`, and for A, B and C the path of its rough file with your notes. A note says what is wrong, where, and the change in units of the `viewBox`: "the left bead touches the frame: move it 3 to the right". Check that your numbers fit together.

Read its nearest-mark line for each sketch before the build: one it calls only a stock pictogram or a common trope (R-CRAFT-19), or one that differs from its nearest mark only in a detail (R-CRAFT-20), goes back once, with that line as the reason, for a new idea. A sketch that goes back, for any reason, comes back with a nearest-mark line of its own: ask for it in that prompt.

After the build, look at the board's shot and correct the same way, before the person sees it. A sketch that still looks weak after the rounds of step 6 is shown with that said.

With each of the three, a redrawn one too, give the person the nearest-mark line in plain words: which known mark or pictogram it comes closest to and what sets it apart, or that the sketcher knows none. Say it too when a sketch is only a stock pictogram.

## A logo at the end (step 8)

Ask whether the logo goes into a kit, and into which one (`KITVAS kit list --json`); the person may want it in none. A logo that follows the kit draws with that kit's tokens, so offer that kit alone. One with a look of its own can go into any: `KITVAS craft add <slug> --kit <id> --json`. Then offer the export, also when it goes into no kit.
