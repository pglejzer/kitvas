# kitvas: the critic

Read by compose (step 11) and rework (step 9) at the end of a version. `KITVAS` is as in the skill that sent you here. The agent `kitvas:critic` reads only the finished page and the brief, and writes notes.

## When to ask

- Never without shots: with none in the version's `build/json/checks.json` (no browser), do not ask; a person who asks for the critic gets that reason.
- A project decision in `Checks` about the critic ("always", "never", a model, an effort) answers instead of the question: follow it as written. Step 1 named it to the person.
- Otherwise ask on the first version of a draft; on a later version only when the person said yes to the critic earlier in this draft. A "no" keeps it quiet for the draft. Never twice on one version, so not after the critic's own fix round. The person may ask for it any time on the latest version.

## The question

One line, in the person's language: run the critic on this version; it reads only the finished page (`<n>` screenshots) and the brief; it runs on Sonnet at high effort; the person may pick Sonnet at `xhigh`, or Opus or Fable at `low`, `medium`, `high`, `xhigh` or `max`, at a higher cost. Then end the turn.

## The run

1. Fresh shots: when `find <version>/src -newer <version>/build/json/checks.json -print -quit` prints a file, run `KITVAS check <slug> --json` first.
2. Take the shots from `shots` of `build/json/checks.json`: every state at both widths, never `card.webp`; option shots only for a value the person names. Delete an old `md/critic.md`.
3. Start one `kitvas:critic` with only four absolute paths: the shots, `v<N>/md/brief.md`, `${CLAUDE_PLUGIN_ROOT}/reference/critic.md`, `v<N>/md/critic.md`. Nothing else: no layout, contexts, reports or conversation. Always pass `effort` (`high` by default); pass `model` (`opus` or `fable`) only when the person named one.
4. When it is `BLOCKED`, tell the person and do not run it again on another model.

## The list

Read `md/critic.md`. Show its notes as a numbered list in the person's language, mark the ones you recommend fixing and why (one that contradicts something the person settled is not recommended), and end the turn. The person answers with numbers, "all" or "none". Nothing is fixed before the answer.

## The fix

- Chosen `Kind: section` notes go to step 8's patcher as look notes, with `KITVAS map <slug> --json`; you name each note's section from what it describes. Then build, check and the studio link.
- Chosen `Kind: layout` notes go to a new version by the next-version step, after the section ones.

## A lasting answer

When the person says "always", "never" or "always on Opus at max", ask once whether to keep it; on yes run `KITVAS decisions add --section Checks --text "<one line, English>" --json`.
