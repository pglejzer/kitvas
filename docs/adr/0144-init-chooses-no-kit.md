# 0144. init chooses no kit

Date: 2026-12-07. Status: accepted.

## Context

The compose, craft and rework skills ask which kit to use when a project has more than one kit and its decisions choose none (`data.from.kit` is `default`). `kitvas init` wrote `kit: kitvas-ui` into the front matter of `.kitvas/decisions.md`, so the decisions always chose a kit, though no person had chosen one. With a second kit learned and no `kit use`, the skills took the built-in kit without asking. The eval `compose/two-kits` failed 3 times of 3.

## Decision

- `init` writes the decisions file with an empty front matter: no kit is chosen until a person picks one (`kit use`, `decisions set kit`, or the answer to a skill's question). The built-in kit is still the default (`DEFAULT_KIT`), so a project with only that kit works as before (`decisionsTemplate` of `src/shared/settings/decisions.ts`).
- The three skills run `kit list` as a step before they look at `data.from.kit`.
- A `config.json` of before still moves its kit into the new file.

## Turned down

- **Taking the question out of the three skills.** That is the least change, but a person with two kits would never be asked, and the built-in kit would win without anyone choosing it.

## Consequences

- A decisions file that `init` made earlier keeps its `kit:` line, and that line counts as a choice.
- Tests: `test/cli/project/init.test.ts`, `test/shared/workspace.test.ts`; the eval `compose/two-kits` no longer removes the line itself.
