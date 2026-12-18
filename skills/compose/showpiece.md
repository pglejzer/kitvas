# kitvas: a showpiece

Read by compose (step 2). `KITVAS` is as in the skill that sent you here. A showpiece is one page that shows its subject at work: drawn doers do the subject's real work on a stage, the visitor scrolls from scene to scene, and the doers themselves turn into the charts. Its rules for makers are `${CLAUDE_PLUGIN_ROOT}/reference/showpiece.md`.

## When

Only when the person asks for it in their own words: a page that stuns, that lives, that tells its story by itself. A landing page, a dashboard or "make it nicer" is the ordinary way. In doubt ask one line. Say before you start that it takes several rounds, how many agents you plan and the model of each.

## 1. The facts

Before any idea, write `v<N>/md/facts.md` (make the draft first, step 2 of the skill):

- **Numbers**: each with where it was counted. Count from what the person gave or named (a log, an export, a table) with a script you can run again, and check each total a second way.
- **The work**: what is done, by whom, with what, in which order.
- **The fault**: one real thing that went wrong and how it was put right.
- **The real look**: photographs, screens, products there are files of.
- **Missing**: what you would need and do not have.

Ask once for what is missing: one real night, order or day says more than a year's totals. Without numbers the page shows the work and no figures. Names of people, paths and inner names stay out unless the person says they may be shown.

Copy every number and name the page will show into `## Content` of the brief, each total with its parts. Makers see the brief and not this file, and what is missing there they make up.

## 2. The references

Start one `kitvas:scout` on Sonnet, as step 2 of the skill does, with the question which pages made by people show this kind of work with drawn things that move, and for each what moves, what moves it and in what order. Show the person three to five as links with one line on what to take from each, and let them pick or name their own. A reference teaches how things move, never the look: that is the kit's. Skip this when the person named references or wants no web.

## 3. Three ideas

Write each idea with all seven lines filled in:

- **Doers**: the drawn characters or machines, and what each one holds and does.
- **Thing**: the real thing they work on, from the facts' real look.
- **Work**: the steps the visitor sees, in the subject's own order.
- **Fault**: the real fault, who finds it and how they mend it.
- **Turn**: how the same doers become the first chart: who runs where and stands as what.
- **Numbers**: the facts each chart shows, one drawn thing for one counted thing.
- **Hand**: what the visitor can do to a doer or a thing, and how the others answer.

Then take the doers away in your head. If the picture still runs (a clock turns, a counter climbs, photographs slide in, a pile sorts itself), it is the average answer: think again. A clock or a counter may stand beside the work, never in its place. The three differ in who does the work and where it happens, not in colour. Show them, say which one you would take and why, and end the turn. The person picks or mixes.

## 4. One scene first

Make only the first scene of the picked idea: about ten seconds of its work, at both widths. The layout has the section `stage` and the section that follows it; `v<N>/src/json/scenes.json` has one scene:

```json
{
  "schemaVersion": 1,
  "section": "stage",
  "scenes": [{ "id": "oven", "label": "The oven", "at": 0, "wait": 6 }]
}
```

`at` is how many window heights below the section's top the scene stands, `wait` how many seconds the check lets it play (1 to 15). The file is what makes the draft a showpiece: it lifts the motion rules for that section and no other.

One `kitvas:maker` on `model: "opus"` writes it: bodies that walk, hold and lift are hard, and every later scene copies them. Say so to the person. Its prompt has the context path, the paths of `compose.md` and `showpiece.md`, and the picked idea word for word, and says that this maker writes `types.ts` and `data.ts` too. Then build, check, look (step 6 here) and give the studio link. Work on this one scene, round after round, until the person says it is right, and write what they said under `## Changed since` in the brief. Two ideas they cannot choose between become two values of the option `direction`.

## 5. The whole page

1. Write the scene list in the brief, three to six scenes. For each: what is seen on arrival; who does what; the headline (at most eight words) and one line; the fact it shows; how the doers come here from the scene before; what is left out at 390 px. Put each into `scenes.json`.
2. Extend two files yourself in `src/tsx/sections/stage/` before any maker starts: `types.ts` (the one state object and the signature of every function that another file calls) and `data.ts` (the facts as typed constants).
3. Split the rest by what it does, each maker with its own files: the bodies; the work and the fault; the charts and the crowd; the stage itself (scroll, camera, loop, the visitor's hand); the HTML over the stage and the section after it. Start them in one message on Sonnet. Each prompt has the context path, both rules' paths, the files it owns, who owns the rest, and the files of the chosen scene to port.
4. Build. An error where two makers' files meet goes to a `kitvas:patcher` with both files named.

The section after the stage is an ordinary one: the same facts as figures, sentences and tables, then what is real and what is drawn, and where the numbers were counted.

## 6. Look at it in motion

`KITVAS check` plays every scene at both widths and writes three pictures of each to `build/shots/scenes/`: `<scene>-<width>.start.png` on arrival, `.end.png` after the wait, `.calm.png` with reduced motion on. The whole-page shots show only the stage's first moment. Read all the scene pictures and answer for each scene, in writing:

- What changed between start and end, and which doer did it?
- Is every text whole and free of drawing, every number equal to the facts?
- At 390: is it a layout of its own, with nothing cut that matters?
- Does the calm picture show the finished work and the same fact?

A "nobody did it" or a "no" goes back to the maker who owns the file, with the two pictures' paths and what must be seen instead. After two rounds tell the person what is left and ask. Pictures do not show the feel: ask the person to scroll both ways, to try the hand, to pause, and to open it on a phone, and take their words as the next round.

From here on the skill goes on at step 9.
