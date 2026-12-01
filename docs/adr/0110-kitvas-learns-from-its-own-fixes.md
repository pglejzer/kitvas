# 0110. kitvas learns from its own fixes

Date: 2026-12-01. Status: accepted. Plan 37.

## Context

A helper agent fixes a problem in one draft or one kit, and the lesson stays there. The next draft or kit can hit the same problem again. The problems that keep coming back reached kitvas only because someone wrote them into a list by hand.

Every rule an agent reads costs its tokens in every run of that agent. The rules for the tailor of a kit from code grew by half in four days, by hand. A mechanism that adds rules must also keep them small.

## Decision

- **kitvas itself learns, from its own maker's use in a lab project.** Lessons go into the plugin's rules and, once the compiler is a module of kitvas, into the compiler, so every user gets them. A user's fixes stay on the user's computer. kitvas sends nothing.
- **The judge keeps the log.** `kitvas check` and `kitvas kit verify` compare their new answer with the last one before they overwrite it. A problem that left while a file it points to changed is one fix in `.kitvas/fixes.jsonl`, with the lines that changed. The log keeps 5,000 fixes. Nothing is recorded across a failed build or a failed schema, or between two runs that did not run the same checks or steps, and a run of `kit verify --only` records nothing, since its answer is not kept.
- **A lesson is proven by a rerun.** A script (`npm run lessons`) groups the same kind of fix and names a group fixed in at least 3 different drafts or kits. A lesson for that group is written by a write-only agent and tried: the same agent runs again on the same inputs, only in the group's places, with the lesson in a copy of the rules, and the judge counts again. It is offered when it removes the problem in more places than it costs in tokens, and it enters the plugin only at the maker's word. The procedure and the list of kept lessons are in `docs/lessons/`.
- **The rules have a budget.** A guard test holds every file under `reference/`, every `skills/*/SKILL.md` and every `agents/*.md` to its size in characters. A lesson that does not fit takes another sentence's place. A budget is raised only by changing its number.
- **A lesson leaves when a rerun without it shows the problem does not come back.** A problem that stops appearing is no sign: a lesson that works is what makes it stop.

## Turned down

- **Lessons for each user's project,** in its `.kitvas/decisions.md`: they help one person, and the compiler learns nothing from them.
- **Watching later runs** in place of a rerun: it costs no tokens, but the answer comes after weeks and drowns in noise.
- **Reading the agents' transcripts** for what they fixed: they are large, their format may change, and they hold what an agent said it did, not what the judge measured afterwards.

## Consequences

- Every check and every whole `kit verify` reads one more file and writes one more file beside its answer: a copy of the files its problems point to.
- A rules file that grows turns the gate red until a sentence leaves or its budget is raised on purpose.
- Proving a lesson costs agent tokens. Each trial reports its own cost, and a lesson that saves less than it costs is not offered.
