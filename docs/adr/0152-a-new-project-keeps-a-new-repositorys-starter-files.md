# 0152. A new project keeps a new repository's starter files

Date: 2026-12-09. Status: accepted (owner decision). Changes in part `0097-handoff-into-a-new-project.md`: its line "refuses a folder that holds any file". Plan 50.

## Context

A person makes a repository on a code host with a README, a licence or a `.gitignore`, clones it and asks `/kitvas:handoff code` for a new project there. ADR 0097 refuses any folder that holds a file, so the person had to delete their own files first. Generators differ: one stops on a README, another overwrites the person's file without asking. kitvas should go ahead with every generator and keep the person's files.

## Decision

- Starter files are, at the folder's root only: a README (any extension), a licence (`LICENSE`, `LICENCE` or `COPYING`, any extension), `.gitignore` and `.gitattributes`. Names are compared without case; the `.git` folder is not looked into. Any other file, or one of these in a subfolder, is still `HANDOFF_NOT_EMPTY`, and the error names only the other files.
- `handoff target --root <path> --new` answers a third state, `starter`, with the list of those files, beside `new` and `empty`.
- `--aside` (with `--root`) moves the starter files into `.kitvas/cache/handoff-aside/` of the folder kitvas runs in, with `aside.json` naming the folder they came from. It fails with `HANDOFF_ASIDE_BUSY` when something already lies aside.
- `--back` brings them back. The person's README, licence and `.gitattributes` replace the generator's file of the same name. `.gitignore` keeps the generator's lines and gets the person's missing lines at its end. The answer names what came back, what was replaced and what was merged.
- In the skill, the message before the generator names the files and says they are kept; then `--aside`, the generator, `--back`. `--back` also runs when the generator failed, so the files always come back.
- Checking and moving stay with `target`, as ADR 0097 decided.

The owner chose this from three options (2026-12-09).

## Turned down

- **Letting the starter files through to the generator without putting them aside.** One generator stops on a README, another overwrites the person's file without asking.
- **Refusing as before.** The person would delete their own files, and a fresh repository with a README is the usual case.
- **A separate command for the files.** ADR 0097 already keeps checking the folder with `target`.

## Consequences

- A new project can go into a fresh clone of a repository made with starter files, and the person's README, licence and `.gitignore` lines survive the generator.
- Only one set of starter files lies aside at a time; a second hand-off waits until `--back` has run.
