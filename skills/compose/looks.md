# kitvas: a new look

Read by compose (step 2) when a screen may get a look the app does not have, and by a rework whose scope is a new look, from "1. The looks" on. `KITVAS` is as in the skill that sent you here.

A look is one finished appearance read from a product page made by people: grounds, type, colour, shape, depth, motion and the moves that carry them. `${CLAUDE_PLUGIN_ROOT}/reference/looks/<id>.md` holds one each. In a draft a look is a theme the project adds: the kit's own components take its values, and nothing of the kit or the app changes.

## The question

Ask it once, with the skill's other questions: does the screen keep the look the app has (the default), or may it get a new one? In a new one the colours, the typeface, the depth and the motion change; the words, the logo and the brand's colour stay, and the typeface's files are downloaded from npm into `.kitvas/`. A person who asked for a page that stands out has answered. No answer keeps the app's look, and the rest of this file is not read.

## 1. The looks

Gather the ten pages of `directions.md` (1), which this file needs for every kind of screen, and take the looks of three or four of them, as far apart as the brand allows: more would cost a theme and typefaces each. The person picks a sketch and with it its look; the whole page wears no other. For each look write `.kitvas/looks/<name>.md` in the form of the files below, from its whole picture alone: `Moves` in the order of its sections, a value you judged by eye says "about".

**A screen people work in** (every kind but `landing` and `article`) takes none of the looks below: they were read from pages that sell, and on a working screen they turn into a poster. For an app without an open demo take the screens on its App Store page, cropped to the screen. Each look names the one moment that carries it. Quiet screens that differ only in hue are one look.

**A page that is read** may take up to two of its looks from the list below, when they fit its subject. The file is ready: read it whole. Its page (the address is in the first line of the file) is then one of the ten.

- Loud:
  - `signboard`: capitals at weight 900, one band flooded with the brand's colour, full pill rows. One sum or one verdict to read from afar.
  - `hot-cards`: big solid colour tiles with small white cards on them. A few named things: budgets, goals, subscriptions.
  - `soft-light`: pastel washes, a glow, white cards on tinted shadows. Calm personal apps with charts and a few things to approve.
- Dark:
  - `night-desk`: a blue-grey night that turns into warm paper, amounts with raised decimals. One big sum, short lists, forms.
  - `black-glass`: near-black cells ruled by hairlines, windows that fade out. Tools with many short items.
  - `lit-streaks`: light bars across black, controls like physical keys. One urgent thing and a few commands.
  - `instrument`: huge figures in the colour of their state, a route line to scale. Time and state: due, late, on the way.
- Material:
  - `cut-paper`: flat pastel sheets with torn edges, a thin black serif. A few groups that can each own a colour.
  - `field-notes`: huge slab heads, hard full-width bands, a paper window. One document or one month at a time.
  - `stone-ledger`: white cards on dusty, grained blocks, one regular weight. Amounts, approvals, states.
- Precise:
  - `drafting-table`: a ruled sheet, boxes joined by wires on a dotted board. A process with stages, dense records.
  - `ribbon`: a streaked colour ribbon behind crisp white sheets, light type. One lead sum or choice to stage.

`cut-paper`, `field-notes`, `black-glass`, `lit-streaks`, `signboard` and `soft-light` stand near what every model draws by itself (R-SLOP-32): use one only when the person names it or its page.

## 2. Make the themes

For each look write `.kitvas/additions/<kit-id>/tokens.<look>.json`, in the shapes `kit-lacks.md` names:

1. Go through every token of `KITVAS kit show <kit-id> --json` once and give it the look's value for its role: grounds, panels, text, quiet text, lines, each step of the neutral scale (from the look's ground to its ink, as many steps as the kit has; in a dark look the token the kit calls white takes the ground and black the ink), the main colour with its hover, soft and on-colour, the state colours on the new ground, families, sizes, weights, line heights, radii, shadows. One neutral left at its old value shows as a stain.
2. The brand's colour takes the accent's role. The look's own accent takes it only when the brand has none or the person said so.
3. What the kit has no token for (a display size, a loud ground, a gradient's stops) goes into `tokens.json`, named by its role, and gets a value in every look.
4. The typeface: in a new temporary folder run `npm pack <package>`, and copy from it the files of the variable font for `latin` and `latin-ext` and `LICENSE` to `.kitvas/additions/<kit-id>/fonts/`. Write `fonts.css` beside that folder: one `@font-face` for each file, with the family name the tokens use, `font-weight` as its range, `src: url(./fonts/<file>)` and the `unicode-range` of the package's own sheet.
5. The dark pair: when the app has a dark scheme (a theme with `attributes` in `kit show`, or a switch for it in the app's own frame; a kit that lacks that theme learns it first, `reference/learn-base.md` L31b to L31d), write `tokens.<look>-<theme>.json` too, such as `tokens.paper-dark.json`: every colour and shadow of the look in its dark value, nothing else, the rest is the look's. White stays white there, and the neutral scale runs from the dark ground to the light ink. It shows while the app's own switch is on.
6. Run `KITVAS kit check <kit-id> --json` until it lists no issue.

## 3. The sketches

Go on with `directions.md` from "2. Ten ideas" to its end, for every kind of screen and for a rework too, with these changes:

- Each sketch wears one look, and at most three wear the same one. A part's root carries `data-opt-theme="<look>"` and paints its own ground and ink from the tokens, so ten looks can stand in one version.
- Two sketches in one look differ in build as any two do. One layout in three colour sets is no choice.
- A maker's prompt also has, for each of its sketches, the paths of the look file and the `tokens.<look>.json`, the path of the page's picture and the path of `${CLAUDE_PLUGIN_ROOT}/reference/compose-look.md`.

## 4. After the pick

- Write `Look: <id>` as the last line of the brief's `## Idea`, with the two or three things of the file's "Without these" this screen will show.
- The option `theme` of the whole page's version holds the picked look, as the default, and its dark pair, so that the check sees both. Press the app's own dark switch in the build and look. When a part of the page still wears the app's old look, a token was missed: go back to 2.
- Delete the token files of the other looks and the typefaces only they used.
- Every maker, look round and patcher gets the three paths of step 3. The critic gets the look file and the picture, and answers `Look:` (`reference/critic.md`).
- The report says that the look is this project's addition, not part of the design system.
