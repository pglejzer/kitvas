# kitvas: the critic

Read by compose (step 11) and rework (step 6) at the end of a version. `KITVAS` is as in the skill that sent you here. The agent `kitvas:critic` reads only the finished page (in a rework the original too), the brief, kitvas's design rules and the project's decisions, and writes notes.

## When to ask

- Never without shots: with none in the version's `build/json/checks.json` (no browser), do not ask; a person who asks for the critic gets that reason.
- A project decision in `Checks` about the critic ("always", "never", a model, an effort) answers instead of the question: follow it as written. Step 1 named it to the person.
- Otherwise ask on the first version of a draft; on a later version only when the person said yes to the critic earlier in this draft. A "no" keeps it quiet for the draft. Never twice on one version, so not after the critic's own fix round. The person may ask for it any time on the latest version.

## A rework

The critic is required: no question, on every version, and no version of a rework reaches the person without it. Only a project decision "never" or no shots stops it: then the report says that nobody compared the look. The run is as below, with these changes: pass `model` as the model this session runs on, and add the original's shots to the paths, `before/shots/<width>.png` with its parts in `before/shots/parts/`, or the images of `before/images/`. The notes open with `## Against the original` and its six lines, then `Old page better:`, `Bothers:` and the four answers. A `worse` is handled by step 6 of the rework skill; the numbered notes are listed as below, after its report.

## The question

One line, in the person's language: run the critic on this version; it reads only the finished page (`<n>` screenshots) and the brief, with kitvas's design rules; it runs on Sonnet at high effort; the person may pick Sonnet at `xhigh`, or Opus or Fable at `low`, `medium`, `high`, `xhigh` or `max`, at a higher cost. A version with options: it judges the default values; the person may ask for one critic per value of every option (each direction, each theme), at a higher cost. Then end the turn.

## The run

1. Fresh shots: when `find <version>/src -newer <version>/build/json/checks.json -print -quit` prints a file, run `KITVAS check <slug> --json` first.
2. Take the shots from `shots` of `build/json/checks.json`: every state at every width (600-1024: off-centre pictures, empty halves, thin columns; 1920: empty sides, long lines), never `card.webp`, each followed by its parts (`build/shots/parts/<stem>.part*.png`), option shots too, and the `start` and `end` of each entry of `scenes`. With an option `page` the one critic gets the shots of every page, in the menu's order, under a first line `Pages of one site: <names>`. Delete the old notes. When the person asked for the option values, each value off its default gets its own critic in step 3, all in one message: its shots `build/shots/<state>-<width>.<id>-<value>.png`, a first line `Option values the shots show: <Option> = <Value>; …` (the other options at their defaults) and the notes `md/critic-<id>-<value>.md`.
3. Run `mkdir -p .kitvas/critic && KITVAS guidelines --mode manual --json > .kitvas/critic/guidelines.json`. Start one `kitvas:critic` with only these absolute paths: the shots, `v<N>/md/brief.md`, `${CLAUDE_PLUGIN_ROOT}/reference/critic.md`, `${CLAUDE_PLUGIN_ROOT}/reference/anti-slop.md`, for a screen people work in `${CLAUDE_PLUGIN_ROOT}/reference/app-screens.md` and for a shop `shop-screens.md` beside it, `.kitvas/critic/guidelines.json`, `.kitvas/decisions.md` when it exists, `v<N>/md/critic.md`, the pictures of `.kitvas/references/<screen kind>/` when the folder holds any (the team's own references), for a screen people work in, a brief with `Look:` or `Scope: rebuild` the picture of the Idea's `Reference:`, and with `Look:` the look file. Nothing else: no layout, contexts, reports or conversation. The notes open with the four lines `Largest:`, `Remembered:`, `Same build twice:` and `Made by AI:`, answered from the shots before the brief is read; the critic reads the brief's `## Idea` after them. Always pass `effort` (`high` by default); pass `model` (`opus` or `fable`) only when the person named one.
4. When it is `BLOCKED`, tell the person and do not run it again on another model.

## The list

Read `md/critic.md` (and each value's notes). Show the notes as a numbered list in the person's language, one list per value, mark the ones you recommend fixing and why (one that contradicts something the person settled is not recommended), and end the turn. The person answers with numbers, "all" or "none". Nothing is fixed before the answer.

## The fix

- Chosen `Kind: section` notes go to the patcher of the fix step as look notes, with `KITVAS map <slug> --json`; you name each note's section from what it describes. Then build, check and the studio link.
- A note on `Remembered` (nothing, or not what the Idea names) is `Kind: layout`: it goes to the layout and the maker of the section it names, never to the patcher.
- Chosen `Kind: layout` notes go to a new version by the next-version step, after the section ones.

## A flow

When the person asks for the critic on a flow, or compose just built one, ask and run it once for the whole flow, never per screen. The rules above hold for the flow as a whole: a "no" keeps it quiet for that flow, a later round asks again only if the person took it before, and never twice on the same set of versions. A project decision covers flows too.

1. Run `KITVAS flow check <id> --json`; its `screens` are the order. For each screen take the shots of the state the flow opens it in, at every width (`shots` of that version's `build/json/checks.json`, with parts as in step 2 of The run), and its `md/brief.md`. Delete an old `.kitvas/critic/<id>.md`.
2. Start one `kitvas:critic` with nothing but, in the flow's order, each screen's slug, shot paths and brief path; the links in words ("On Sign up, Create account leads to Dashboard, empty"); the rules, guideline and decisions paths of step 3 of The run; and the absolute path of `.kitvas/critic/<id>.md`. `effort` and `model` as above.
3. Show the notes as in The list, each with its screen. Chosen notes go to that screen's patcher (step 8 of compose), one run per draft with only the notes picked, then build, check and the studio link for it; a `Kind: layout` note goes to a new version of that screen's draft. Then run `KITVAS flow check <id> --json` and link again what it lists.

## A lasting answer

When the person says "always", "never" or "always on Opus at max", ask once whether to keep it; on yes run `KITVAS decisions add --section Checks --text "<one line, English>" --json`.
