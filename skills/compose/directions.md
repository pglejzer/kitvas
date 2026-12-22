# kitvas: directions as a quick sketch

Read by compose (step 2). `KITVAS` is as in the skill that sent you here. The person picks one of two or three first screens before the whole page is made.

## When

A new screen, after the reply to the questions of step 2. Not when the person said not to ask or described the composition themselves, not for the kinds `form`, `sign-in`, `sign-up`, `checkout` and `settings`, and not for a next version. A showpiece has its own three ideas. Of a flow only the first screen gets the round; the later ones keep its pick. Without the round write one Idea yourself, tell the person in one line and go on at step 3.

## 1. The directions

Write two or three, each with the five lines of the Idea and a name of one to three words. Each learns from another page made by people, seen as a picture:

- first the pages the person named and the pictures of `.kitvas/references/<screen kind>/`;
- then the answers for this kind of screen in `${CLAUDE_PLUGIN_ROOT}/reference/compositions.md`;
- when neither fits the subject, one `kitvas:scout` (step 2 of the skill), asked which pages made by people show a screen that does this job.

Run `KITVAS draft reference <slug> --url <address> --json`, one `--url` for each page, and Read the pictures before you write an Idea. One that shows no screen (an article, a sign-in) teaches nothing: take another page.

All answer the same questions of the brief's Goal and differ in what leads and how it is built. Two that look alike as thumbnails are one: replace one. Put them under `## Idea` of the brief, by letter.

## 2. The sketch

Version 1 has a layout with the `Screen:` line and one section, `sketches`. Its `Components:` line names every kit component any direction needs: a maker gets no other. Choose from `KITVAS kit show --json` first what can carry each Lead (another ground, a chart or time part, icons), then the controls. It has `src/json/options.json`: option `direction`, values `a`, `b`, `c` labelled with the letter and the name, default `a`; no `theme`. Then run `KITVAS layout <slug> --json`, `KITVAS kit previews <id> --json` and `KITVAS context <slug> --section sketches --save --json`.

Start a `kitvas:maker` for each direction, in one message. A prompt holds:

- the path of the saved context, the draft folder and the paths of `${CLAUDE_PLUGIN_ROOT}/reference/compose.md` and `${CLAUDE_PLUGIN_ROOT}/reference/compose-options.md` (R-COMPOSE-53);
- its direction's letter, name and five Idea lines, word for word, and under them the path of the picture, or parts, that show its reference; add no advice of your own on size or look;
- its files: a part and its sheet (`sketches/A.tsx`, `sketches/a.scss`), by R-COMPOSE-1; for `a` also `Sketches.tsx`, which picks by `options.direction`, and `sketches.scss`;
- what a part is: the page itself, its first 800 px at 1280 wide, with no window frame, card or margin drawn round it and no letter above it. The Lead has the most room, in the way its `Reference:` gives it. No two parts share a build;
- what it is made of: the kit, the brief's real words and numbers, and the kit's placeholder where a picture will be;
- this, as written: "This is a sketch. These rules do not bind it: the reasons file (R-COMPOSE-46), states (R-COMPOSE-15, 16 and 33), one level 1 heading a page (R-COMPOSE-21), working controls and `reference/controls.md`, the layout at 390 and 768 px (R-COMPOSE-14). Controls are drawn and do nothing. The rules on imports, components, tokens and `anti-slop.md` hold."

## 3. Show it

Run `KITVAS build <slug> --json`; errors go to a `kitvas:patcher`. Then `KITVAS studio <slug> --open --width 1280 --json`. Nothing else: no check, look step or critic.

Tell the person:

- the link, that this is a quick sketch for a laptop, with nothing checked, and that the row above the page switches the directions;
- one line for each direction: what leads, what it shows later than the others, and the link of its page;
- which one you would take, and why.

Then end your turn.

## 4. The pick

- **One, or a mix:** put the picked Idea in place of the directions. A mix is one Idea with one Lead.
- **None:** ask what all of them missed, then write other directions into the same version, never variants of the refused ones.

After a pick run `KITVAS draft version <slug> --json` and take the sketch out of version 2: delete `options.json`, `Sketches.tsx`, `sketches.scss` and both `sketches/` folders under `v2/src/`, and the block `## sketches` of `v2/md/layout.md`.

Go on at step 3 of the skill with the whole page, written anew from the picked Idea. Version 1 stays.
