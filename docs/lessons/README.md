# Lessons

kitvas learns from the problems its own rounds fixed. `kitvas check` and `kitvas kit verify` log each fix in the project's `.kitvas/fixes.jsonl`. `npm run lessons -- <project folder>` groups the fixes that repeat and writes a report to the git-ignored `docs/design/lessons/`. This file is the procedure the main session follows to turn a group into a lesson. The kept and tried lessons are listed in `lessons.json` beside it. No agent reads this folder.

The decision is ADR 0110. The design is `docs/specs/2026-12-01-kitvas-lessons-design.md`.

## The level of a lesson

Take the lowest level that answers the group.

1. Compiler, only once the compiler is a module of kitvas. The fixes are in components the compiler wrote and they are the same change each time. The lesson is a rule in the compiler's code with its own test.
2. A rule for the agents. The fixes are in what an agent wrote and one sentence in its rules file would have prevented them. The report names the file as `Rules file`.
3. A note for a skill. The fixes follow from what the main session did, so the sentence goes into `skills/*/SKILL.md`.

## Writing a proposal

1. Start a write-only agent on the model the skill names, Sonnet today. Give it the group with its places and lines, the target file and that file's budget from `test/guards/rules-budget.test.ts`.
2. It writes one proposal: the exact sentence or code and where it goes. When the file is at its budget, it also says which sentence it shortens or replaces. It runs nothing.

## Trying it

1. Apply the proposal to a copy of the plugin that only the trial loads. Work on a copy of kitvas-lab, never in the owner's own project.
2. Rerun each place of the group with the same agent and the same input as the round that had the problem. For a draft the input is the section's saved context in `build/context/`. For a kit it is the brief the learn skill's step gives for those components: the kit folder, the names and the rules paths. Give the agent the path of the trial's copy of the rules file, since agents read rules by the path their brief names.
3. Let the judge count. Run `kitvas check` on the draft or `kitvas kit verify --only <components>` on the kit. A compiler lesson needs no agent: compile again and verify the components again.
4. The baseline is what the log already holds. In those places the problem appeared before the fix.

## Does it help, does it pay

- It helps when the problem appears in fewer places than before and no other problem appears more often in those places. Compare the judge's counts by kind, before and after.
- It pays when the tokens it saves are more than it costs. Saved is the fix rounds it removed times the mean cost of a fix round. Cost is its length in tokens times the number of agents that read that file in one learn or one draft.
- Count tokens with `node scripts/lessons/cost.ts <session id> <text the trial's briefs hold>`. It prints totals only, never text. Count the trial's own agents the same way, and put that as `trialCost`.

## What the owner sees

A lesson that helps and pays is offered with these numbers: places before and after, other problems before and after, tokens saved and cost, and the trial's own cost. At his yes it goes into the repo as a change with a line in `CHANGELOG.md`. At his no, or with no gain, it is written down as tried and left out.

The skill evals in `evals/` are a further measure he runs at his word. The trial does not run them.

## Writing it down

Add one entry to `lessons.json` for every lesson that was kept or tried. The fields are `id`, `group` (the group's key from the report), `level`, `file`, `text`, `outcome` (`kept` or `tried`), `date` and `numbers` (`placesBefore`, `placesAfter`, `otherBefore`, `otherAfter`, `tokensSaved`, `tokensCost`, `trialCost`). A kept lesson hides its group from the report. A tried lesson hides it until a fix newer than its date joins the group.

## Keeping the rules small

- Every rules file has a budget in `test/guards/rules-budget.test.ts`. A lesson that does not fit shortens or replaces a sentence of the same file. A budget is raised only by changing the number in the guard, at the owner's word.
- A compiler rule removes the agents' rule it makes unneeded, in the same change. The trial reruns the places with that agents' rule taken out to prove it.
- A kept lesson leaves when it is no longer needed. Prove it the way it was kept: take it out, rerun its places, and see that the problem does not come back. Try this when a file is at its budget and a new lesson needs room. Start with the kept lesson of that file that has the smallest gain per token.
- A problem that stops appearing does not mean its lesson is dead. A lesson that works is exactly what makes the problem stop.
