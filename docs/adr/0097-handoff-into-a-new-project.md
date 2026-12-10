# 0097. A hand-off into a new project: the stack's own generator, found at run time

Date: 2026-11-28. Status: accepted, changed in part by ADR 0152. Adds to `0079-handoff-to-code.md`. Plan 30, part B.

## Context

`/kitvas:handoff code` fits a draft into a project that exists. A person with no project, the usual case for a new landing page, points it at an empty folder: the facts are empty and the fitter is `BLOCKED` (R-FIT-2). The main agent then makes a project by hand, outside the flow, and nothing tells the fitter that the project is new, so it copies the generator's demo files (R-FIT-3). The set of stacks is open (Next.js, Astro, SvelteKit, Django, Rails, Laravel, Phoenix, Hugo, plain HTML, anything), and their generators and flags change every few months.

## Decision

- **One question, at the start of the code flow.** When `handoff target` shows no project (no manifest of any language at the root, only kitvas's own files and dot files) and no `## Handoff` decision answers it, the skill asks once: into an existing project or a new one. For a new one, the person names the stack in their own words and the folder, at any path.
- **Claude resolves the stack, and kitvas names none.** The skill reads the stack's current official way to create a project from the stack's own documentation (Context7 when it is there, else one `kitvas:scout` note), never from memory. It then says in one message: the exact command with flags that ask nothing, make no git repository and send no telemetry where such a flag exists; the runtime it needs and whether it is on the machine; what is downloaded and from where; the dev server's command and port; where pages live. A stack with no generator (plain HTML, CSS and JS, plain TypeScript) gets the smallest working skeleton, written by the main agent. The example stacks in the question are words in the skill, never a list kitvas holds.
- **kitvas gives machinery that names no stack.**
  - `handoff env` says which programs are on the `PATH`, with their versions, plus the system (WSL named apart) and the shell. It runs only each program's version command and calls no network. The probes are data. `--only <ids>` asks for the programs one stack needs, and an id that is not in the data is asked with `--version`. On Windows a program is looked for with `PATHEXT`, and a `.cmd` runs through `cmd.exe` with fixed arguments. On Linux and macOS a program runs directly.
  - `--root <path>` on `handoff target` and `handoff brief` names the project's folder.
  - `handoff target --root <path> --new` refuses a folder that holds any file.
  - `handoff brief --fresh "<words>"` marks the brief as a new project and keeps the stack as the person said it, and `handoff sent` records it.
- **The project is where the person says.** `--root` takes an absolute path or one from the folder kitvas runs in, and every check inside it stays as it is, held to that root (`HANDOFF_OUTSIDE`, `--in`, `--to`). The draft stays where kitvas runs, so a brief with a root names the draft's files by absolute paths, and `handoff changes` takes the root from the brief. The filesystem's root and the home folder are never a root. Claude Code asks before an agent writes outside the folder it works in, so the skill says so first and names `/add-dir`. The same `--root` takes an existing project at another path.
- **The main agent runs the generator, after a yes in the conversation.** The fitter still runs nothing (R-FIT-6). The generator runs in the background with its input closed, so a question it still asks ends it instead of hanging. A Python stack, or any other that needs a local environment, gets one inside the new folder. Its programs are called by path and never activated, so the same command works in every shell. A generator that fails is reported with its last lines; its files are never written by hand in its place.
- **In a new project the result replaces the demo.** The fitter replaces the generator's demo page and styles. It makes the result the home page or route and does the wiring inside the scope. R-FIT-3 follows the generator's layout and conventions, not its demo content. R-FIT-2 takes the brief's stack words when a hand-made skeleton cannot tell the stack.
- **The main agent copies binary files** (the kit's fonts, the draft's images) to the places the fitter's report names under `open`, in every code hand-off.

## Turned down

- **A catalog of stacks and generator commands in kitvas.** It is wrong the month a generator changes a flag, and the set of stacks is open: the list ADR 0079 already turned down.
- **The fitter making the project.** It would need a shell, and agents only write.
- **Generator commands from memory.** They go stale; only the documentation read in that session is used.
- **A new command `handoff guard`.** Checking the folder belongs with the command that reads it, `target`.
- **Only a folder inside the folder kitvas runs in.** It would keep every command as it is, read with `--in` as a package of a monorepo, but the owner wants the project wherever the person says (2026-11-28).

## Consequences

- A project outside the folder Claude Code works in makes Claude Code ask before each write there, until the person adds the folder with `/add-dir`.
- A skill eval cannot prove a made project end to end: its shell has no network and no browser. The evals hold the steps and the honest stop; a live run on Windows, with a space in the path, and one in WSL prove the built and compared result.
