# kitvas: ten sketches to pick from

Read by compose (step 2) and by a rework whose scope is a rebuild or a new look. `KITVAS` is as in the skill that sent you here; its step 3 is step 5 in a rework. The person picks one of ten different sketches of their own first screen, in the studio. Other people's pages teach you how to build them; the person is never asked to choose among those.

## When

A new screen, after the reply to the message of step 2. Not when the person said not to ask or described the composition themselves, not for the kinds `form`, `sign-in`, `sign-up`, `checkout` and `settings`, and not for a next version. A showpiece has its own three ideas; a new look (`looks.md`) and a rework get the sketches for every kind. Of a flow or of several pages only the first gets them; the later ones keep its pick. Without the sketches take one page as in 1 yourself, write one Idea, tell the person both in one line and go on at step 3.

## 1. A page for each sketch

A composition you make up looks like every other page made by AI, so each sketch takes its build from another page made by people.

1. A page the person named or sent, and one in `.kitvas/references/<screen kind>/` of the same kind of product, comes first and gives a sketch.
2. Gather about 14 pages of the same kind of product as the subject: who uses it and what for, never the mood you have in mind. Take them from `${CLAUDE_PLUGIN_ROOT}/reference/pages.tsv` (its first lines say how to read it): search it for the kinds that fit, then take the products closest to the subject, in as many layout shapes as they have. Then those you know, then one `kitvas:scout` (step 2 of the skill) asked for addresses. A screen people work in takes screens of apps, as many as do this job, never the page that sells one (R-APP-4 of `${CLAUDE_PLUGIN_ROOT}/reference/app-screens.md`).
3. Run `KITVAS draft reference <slug> --url <address> --json` in the background, one `--url` for each page. It takes minutes: tell the person that the sketches come next.
4. Read the pictures. One that shows no screen (an article, a sign-in, a question about cookies) teaches nothing. Take ten that are built in ten ways.

## 2. Ten ideas

Each sketch has a letter from `a` to `j`, a name of one to three words and the five lines of the Idea, with its own page as `Reference:`. Put them under `## Idea` of the brief, by letter. All ten answer the brief's Goal and keep what the person said in their reply; two of them leave your own proposal on purpose and try something else.

Before you go on hold them against each other in four points: what leads, where the heading stands, the ground of the first screen, how the main thing is shown. Two that agree in three of the four are one sketch: change one.

When the page exists already, hold each against how it looks and has looked: `before/shots/` of every draft of that page (`KITVAS draft list --json`) and their last versions. One that draws the same thing the same way is no new idea: change it.

## 3. The sketches

Version 1 has a layout with the `Screen:` line and one section, `sketches`. Its `Components:` line names every kit component any sketch needs: a maker gets no other. Choose from `KITVAS kit show --json` first what can carry each Lead (another ground, a chart or time part, icons), then the controls. It has `src/json/options.json`: option `direction`, values `a` to `j` labelled with the letter and the name, default `a`; no `theme`, but for a rework's `own`, its one value. Then run `KITVAS layout <slug> --json`, `KITVAS kit previews <id> --json` and `KITVAS context <slug> --section sketches --save --json`.

Start five `kitvas:maker` at `effort: "medium"`, all in one message, two sketches each: the reading costs most, and two share it. Give one maker the two that are least alike. A prompt holds:

- the path of the saved context, the draft folder and the paths of `${CLAUDE_PLUGIN_ROOT}/reference/compose.md` and `${CLAUDE_PLUGIN_ROOT}/reference/compose-options.md` (R-COMPOSE-53), for a screen people work in also of `app-screens.md`, for a shop of `shop-screens.md`;
- for each of its two sketches the letter, the name and the five Idea lines, word for word, and under them the path of the picture, or parts, that show its reference; add no advice of your own on size or look;
- that these are two pages, not two versions of one: it finishes the first and forgets its build before it starts the second;
- its files: a part and its sheet for each (`sketches/A.tsx`, `sketches/a.scss`), by R-COMPOSE-1, every class with the letter as its prefix; the maker of `a` also writes `Sketches.tsx`, which picks by `options.direction`, and `sketches.scss`, for all ten;
- what a part is: the page itself, its first 800 px at 1280 wide, with no window frame, card or margin drawn round it and no letter above it. The Lead has the most room, in the way its `Reference:` gives it;
- what it is made of: the kit, the brief's real words and numbers, and the kit's placeholder where a picture will be;
- this, as written: "This is a sketch. These rules do not bind it: the reasons file (R-COMPOSE-46), states (R-COMPOSE-15, 16 and 33), one level 1 heading a page (R-COMPOSE-21), working controls and `reference/controls.md`, the layout at 390 and 768 px (R-COMPOSE-14). Controls are drawn and do nothing. The rules on imports, components, tokens and `anti-slop.md` hold."

## 4. Show them

Run `KITVAS build <slug> --json`; errors go to a `kitvas:patcher`. Then `KITVAS studio <slug> --open --json`: a version of sketches opens as all ten side by side, with nothing to edit. Nothing else: no check, look step or critic.

Tell the person:

- the link; that a press on a sketch opens it large and "Choose this sketch" picks it, or that they write the letter here, or two letters for a mix;
- that these are quick sketches of the first screen for a laptop, with nothing checked;
- that all the sketches are deleted when the page is ready and can be brought back, unless they want to keep them: the studio asks at the pick, and in the chat they say so;
- each sketch by letter and name in half a line, what leads in it;
- which one you would take, and why.

Then run `KITVAS inbox --timeout 600 --json` in the background and end your turn. The choice comes as a note ("Sketch chosen: …") or in the chat. A wait that ends with requests or notes of something else is no choice: name them to the person in one line and start the wait again. When it ends with nothing, leave it; when the person then writes without naming a sketch, run it once more with `--timeout 1` before you answer.

## 5. The pick

- **One, or a mix:** put the picked Idea in place of the ten. A mix is one Idea with one Lead. Copy the shot of its page with its parts (`reference/shots/<name>.png`, `parts/<name>.part*.png`) to `.kitvas/references/<screen kind>/`: the next draft starts from it.
- **None:** ask what all of them missed, then draw ten new ones from other pages (1) into the same version, never variants of the refused ones.

After a pick run `KITVAS draft version <slug> --json` and take the sketches out of version 2: delete `options.json`, `Sketches.tsx`, `sketches.scss` and both `sketches/` folders under `v2/src/`, and the block `## sketches` of `v2/md/layout.md`.

Go on at step 3 of the skill with the whole page, written anew from the picked Idea. Version 1 stays until 6.

## 6. The page is ready

Once the page is open in the studio, run `KITVAS draft drop-sketches <slug> --json`: it moves the sketches to the trash. Not when the note ends with "Keep the other sketches." or the person said so. The report says in one line that the sketches are deleted and that Deleted, under Drafts, or `data.restore` brings them back as a draft of their own; kept ones stay at `/sketches/<slug>?version=1`.
