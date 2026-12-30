# System Architecture

## Overview

kitvas is one npm package that Claude Code loads as a plugin. Skills and agents (Markdown) tell Claude what to do; Claude runs the `kitvas` command line, which learns kits, builds and checks drafts and starts a local studio; the studio serves pages on 127.0.0.1 where a person views, checks and edits drafts. Nothing runs on a server of kitvas's own.

## Architecture Pattern

**Pattern**: modular monolith with ports and adapters (ADR 0004).

Each module under `src/` has `domain/` (pure rules), `app/` (use cases), `adapters/` (I/O) and ports, and is reached only through its `index.ts`. Only `src/main.ts` imports adapters and wires them. `test/guards/architecture.test.ts` enforces both rules. A code file has at most 500 lines and a folder at most 20 code files (`test/guards/file-size.test.ts`).

## System Structure

### The plugin surface

- **Location**: `.claude-plugin/`, `skills/`, `agents/`, `reference/`, `hooks/`
- **Purpose**: 7 skills (compose, craft, edit, handoff, kit, learn, rework), 8 agents (critic, fitter, learner, maker, patcher, scout, sketcher, tailor), the rules they follow, and a SessionStart hook that installs dependencies.

### The command line

- **Location**: `scripts/kitvas.ts`, `src/cli/`, `src/main.ts`
- **Purpose**: every command, each with `--json` output; `src/main.ts` is the composition root.

### Kits

- **Location**: `src/kit/`, `kits/kitvas-ui/`
- **Purpose**: the kit contract, tokens and themes, project kits and written kits; the built-in kit.

### Compiler

- **Location**: `src/compile/`
- **Purpose**: turns an installed component package into an IR and the IR into kit files (ADR 0112). It imports nothing outside its folder and no package at run time; `src/kit/` hands it the package's files and the parser.

### Drafts

- **Location**: `src/drafts/`
- **Purpose**: versions, layout, section context, shared values, options, the board, the trash, and the links between drafts (`links.json`) that flows walk (ADR 0151).

### Rendering

- **Location**: `src/render/`, `client/frame/`, `client/jsx/`
- **Purpose**: bundles a draft with esbuild, compiles its styles, gives elements their ids; the code that runs inside a draft's frame.

### Checks

- **Location**: `src/checks/`
- **Purpose**: opens a draft in Playwright at several widths, uses every control, and turns what it sees into findings (`checks.json`).

### The editor's write-back

- **Location**: `src/edit/`
- **Purpose**: turns an edit in the studio into changes of the draft's TSX and SCSS.

### The studio

- **Location**: `src/studio/`, `client/studio/`
- **Purpose**: the servers on 127.0.0.1, the API, security checks, and the pages: start, draft, sketches, editor, play (a flow, one screen at a time), kit, guide, doctor.

### Hand-off and doctor

- **Location**: `src/handoff/`, `client/figma/`, `src/doctor/`
- **Purpose**: a draft into the person's project or into Figma; a report on the setup with nothing private.

## Data Flow

1. A skill reads the project's kit (`kitvas kit …`) and writes a draft's sections through maker agents, as TSX and SCSS under `.kitvas/` in the person's project.
2. `kitvas build` bundles the draft; `kitvas check` opens it in a browser, uses its controls and writes the findings; a patcher agent fixes them.
3. `kitvas studio` serves the draft. An edit in the editor goes to the studio's API, `src/edit/` writes it into the files, the draft is rebuilt and the frame is redrawn.
4. With `/kitvas:edit` running, requests from the studio wait for Claude's session, which answers them in the files.
5. `/kitvas:handoff` writes the finished screen into the project in its own stack, or sends layers to Figma through the person's own Figma MCP.

## External Integrations

- Claude Code: the host that loads the plugin and runs its skills and agents.
- The npm registry and the Playwright download hosts, for the dependencies and the browser (the only hosts in `plugin.json`).
- Figma, only through the person's own Figma MCP, read and written by the skill.
- The public web, only through the scout agent's `WebSearch` and `WebFetch` (ADR 0062).

## Database Schema

None: files only. The kit contract is `reference/kit.schema.json`.

## Configuration

- The project's decisions file `.kitvas/decisions.md` (kit, copy language, checks; ADR 0076).
- The data folder from `--data` or `KITVAS_DATA_DIR` (`src/shared/env/paths.ts`).
- Text for people in `locales/en.json`; error and exit codes in `src/shared/errors/errors.ts`.

## Deployment Architecture

Not deployed. The GitHub repository is the plugin's marketplace; a person installs it with `claude plugin marketplace add pglejzer/kitvas` and `claude plugin install kitvas@kitvas`, and everything runs on their machine.

---

_Based on codebase analysis performed 2026-12-01_
