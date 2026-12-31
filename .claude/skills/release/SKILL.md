---

name: release
description: Use when the owner wants a kitvas version released or its files bumped, names the next version and its date, or asks for the push, pull request, tag or GitHub release commands of a kitvas release.
---

# Releasing kitvas

The owner picks the version and the date, pushes, merges, tags and publishes. This session bumps the files, runs the gate, commits on his word and hands him every later step as a command it has checked.

## 1. Version and date

Take both from his words. When his date is not today, say so in one line. When one is missing, ask; never pick a number. His asking for the release of a version the files do not hold yet is his word to bump them.

## 2. Bump the files

- Find every place the old version lives, in both spellings, because tests pin it as a regex: `git grep -n -E 'X\.Y\.Z|X\\\.Y\\\.Z'` with the old number. Change the hits that name the current version. Leave historical mentions, such as an ADR or a changelog section about an older release.
- The usual homes: `package.json`, `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, `.cursor-plugin/plugin.json`, `gemini-extension.json`, `kits/kitvas-ui/kit.json`, `SKILL.md`, `README.md`, `.maister/docs/project/roadmap.md`, `scripts/sweep/carry.ts`, and the tests and fakes that print the version. In `package-lock.json`, only the root package's two `version` fields (top level and `packages[""]`).
- `CHANGELOG.md`: rename `## [Unreleased]` to `## [X.Y.Z] - YYYY-MM-DD` and put a new empty `## [Unreleased]` above it.

## 3. Gate

1. Run `git status --short` and `git branch --show-current`. A file you did not change means another session is at work: leave its files as they are.
2. Run `npx biome check --write` on the files you changed.
3. Never run `npm run check` a second time on code it has already checked, in this session or another. Look first at what changed since that run (`git diff --stat <the commit it checked>`):
   - Nothing, or only the bump of section 2 and texts (docs, changelog, skills): its result stands. Run only the test files the bump changed, `test/guards/*.test.ts`, `npm run lint` and `npm run types`.
   - Code, or no such run: `npm run check` once, with `run_in_background` and its output in a scratchpad log. Read the counts from the log.
4. Run `command claude plugin validate . --strict`.
5. When another session's files were in the tree, the gate ran on them too: tell him so with the counts. When it fails only in their files, say so and wait for his word.

## 4. Commits (on his word only)

- His asking for the release does not cover the commit: ask whether to commit now, as one commit or several. The hand-off comes after the commit.
- Stage the files you changed by name. Never `git add -A` while another session's files are in the tree.
- The message is `X.Y.Z - a few English words`. It has no body, no co-author line and no session link.
- Run `git branch --show-current` as a step of its own right before each commit. If it prints `main`, ask him for the branch name (for example `release/X.Y.Z`) and create it first.
- Never push.

## 5. Release notes

The notes are the body of the `[X.Y.Z]` section of `CHANGELOG.md`, its `###` subheadings included. A release with more than about ten bullets opens with `### Highlights`: the three things a person would install it for, one or two sentences each, before `### Added`. Print them with the `awk` part of hand-off step 6 (the part before the `|`) and read them before the hand-off.

## 6. Check every command before handing it over

- Read `--help` for every `claude` and `gh` command you give him: `command claude plugin tag --help`, `gh pr create --help`, `gh release create --help`.
- Write `command claude`, never bare `claude`. A shell function named `claude` that puts options before the arguments, such as a variadic `--add-dir`, swallows the subcommand: then `plugin tag --push` fails with "unknown option '--push'". `command` skips any such function.
- `command claude plugin tag --push` tags `kitvas--v<the version in plugin.json>` and refuses a tree with uncommitted files. For that case, give the plain git form as the other choice: `git tag -a kitvas--vX.Y.Z -m "kitvas X.Y.Z"`, then `git push origin refs/tags/kitvas--vX.Y.Z`.

## 7. Hand-off

Give steps 1, 2, 4, 5 and 6 each as its own code block, in this order, for Git Bash, with nothing after the command, not even a period. Step 3 is a line of text.

1. `git push -u origin <branch>`
2. `gh pr create --base main --head <branch> --title "X.Y.Z - <words>" --body "<the bold labels of the release's changelog bullets and the gate's counts>"`
3. He merges. The pull request check may show CANCELLED, because he cancels runs to save his Actions budget. A cancelled check is no pass: name the commit of section 4 and the gate's counts.
4. `git switch main && git pull`
5. `command claude plugin tag --push`, or, when it refuses because of uncommitted files, the plain git form from section 6. Never both.
6. `awk '/^## \[X\.Y\.Z\]/{f=1;next} /^## \[/{f=0} f' CHANGELOG.md | gh release create kitvas--vX.Y.Z --title "kitvas X.Y.Z" --notes-file - --verify-tag --latest`

Steps 5 and 6 are the last and cannot be undone. When he asks for one line, join the steps with `&&`, never `;`, so the first failure stops the rest.

## 8. After the release

- New finds go under `## [Unreleased]`. The version prefix of later commits waits for his word.
- The site, `../kitvas-page`, is a separate repository with its own rules. Tell him that its version strings and its releases data (`src/data/changelog/releases.ts`) wait for the new release, and change them there only at his word.

## Common mistakes

| Mistake                                                                          | What happens                                                             | Do instead                            |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------- |
| Bare `claude plugin …`                                                           | A wrapper function swallows the subcommand and the release stops halfway | `command claude plugin …`             |
| A grep for the literal `X.Y.Z` only                                              | Tests that pin `X\.Y\.Z` as a regex keep the old number and fail         | Grep both spellings                   |
| `biome check --write .` or `git add -A` with another session's files in the tree | Their work is reformatted or committed                                   | Name your own files                   |
| A second gate after the bump or a change of texts                                | Twenty minutes of waste                                                  | The changed tests and the guards only |
| Notes from a scratchpad file                                                     | A cleanup removes the file before he publishes                           | `awk` from the merged `CHANGELOG.md`  |
| A tag on the branch commit, or before his merge                                  | The tag misses the merge commit                                          | Tag only on `main` after `git pull`   |
| Steps joined with `;`                                                            | Later steps run after a failed one                                       | One block per step, or `&&`           |
