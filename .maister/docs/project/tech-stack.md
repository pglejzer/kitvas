# Technology Stack

## Overview

This document describes the technology choices of kitvas: a Claude Code plugin with a TypeScript command line, a local web studio, and browser code bundled into the prototypes it builds.

## Languages

### TypeScript (7.0.2)

- **Usage**: all code: `src/` (the CLI, the studio's server, checks, rendering, edits), `client/` (the studio's pages and the code bundled into prototypes), `scripts/` and the tests.
- **Rationale**: run directly by Node, with no build step (ADR 0003).
- **Key Features Used**: erasable syntax only, relative imports ending in `.ts`, `import type` for types; strict mode with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. The `any` type is banned in every form (Biome and `test/guards/no-any.test.ts`).

### Markdown

- Skills (`skills/*/SKILL.md`), agents (`agents/*.md`), the rules agents follow (`reference/`), and the decisions (`docs/adr/`).

## Frameworks

### Frontend

- **The studio**: hand-written TypeScript on the DOM (`client/studio/`), no UI framework. Its look comes from the studio's own tokens (`src/studio/theme/`, ADR 0057).
- **The prototypes**: React 19.3.1 and react-dom 19.3.1, mounted from the kit's components (`src/render/`); react-refresh 0.19.0 for Fast Refresh in the studio (ADR 0103).
- **The built-in kit**: `kits/kitvas-ui/`, made from the studio's look (ADR 0090), MIT-licensed.

### Backend

- `node:http`, with no framework: the studio's servers listen on 127.0.0.1 only and serve pages and a JSON API under `/api/v1/` (`src/studio/`).

### Testing

- `node:test` (`node --test "test/**/*.test.ts"`), coverage with `--experimental-test-coverage` held at 80% of lines in `src/`.
- playwright-core 1.65.0 for browser tests and for the checks themselves; axe-core 4.14.0 for accessibility.
- Guard tests (`test/guards/`): architecture, file size, no `any`, English, messages, docs, the ADR index, the kit schema, skills.
- Outside the gate: `npm run sweep` and `npm run sweep:layout`, and the skill evals (`evals/`, `claude plugin eval`).

## Database

None. State is files: drafts as TSX, SCSS, JSON and Markdown in the user's project (`.kitvas/`), and installed dependencies and studio state in the plugin's data folder (`src/shared/env/paths.ts`, ADRs 0011, 0012).

## Build Tools & Package Management

- npm (`npm ci --ignore-scripts`); one package, no workspaces.
- No build of kitvas itself. esbuild 0.28.2 bundles drafts, sass-embedded 1.108.1 compiles SCSS, and Tailwind 4.3.5 (with Tailwind 3.4.19 under the alias `tailwindcss3`) compiles a Tailwind kit's styles.
- Dependencies are installed into the data folder by the SessionStart hook (`hooks/hooks.json`, `scripts/ensure-deps.ts`). Third-party packages load only through `src/shared/deps/deps.ts`.

## Infrastructure

### Containerization

None.

### CI/CD

GitHub Actions, `.github/workflows/check.yml`: `npm run check` on pull requests (ubuntu, Node 24.24.0); started by hand, ubuntu, Windows and macOS on Node 24.24.0 and 26.15.1. No deploy or release job.

### Hosting

None. kitvas is installed as a Claude Code plugin from its GitHub repository, which is also its plugin marketplace (`.claude-plugin/marketplace.json`).

## Development Tools

### Linting & Formatting

Biome 2.6.6 (`biome.json`): the recommended rules, `noExplicitAny` as an error, 2-space indent, single quotes, line width 100.

### Type Checking

`tsc --noEmit` (`npm run types`).

## Key Dependencies

| Package                        | Version | Used for                                                               |
| ------------------------------ | ------- | ---------------------------------------------------------------------- |
| react, react-dom               | 19.3.1  | the prototypes and the kit runtime                                     |
| esbuild                        | 0.28.2  | bundling drafts                                                        |
| sass-embedded                  | 1.108.1 | SCSS                                                                   |
| fontkit                        | 3.0.0   | the outlines of a font, for the name of a logo                         |
| playwright-core                | 1.65.0  | the checks in a real browser                                           |
| axe-core                       | 4.14.0  | accessibility findings                                                 |
| zod                            | 4.6.7   | validation, loaded only through `src/shared/deps/`                     |
| ws                             | 8.23.4  | the live connection of a shared draft                                  |
| @angular/compiler              | 22.3.0  | the parser of Angular packages, loaded only when a front end reads one |
| @fontsource-variable/figtree   | 5.3.0   | the studio's font                                                      |
| tailwindcss, @tailwindcss/node | 4.3.5   | Tailwind 4 kits (dev)                                                  |

A new dependency takes an exact version, at least 14 days old unless it fixes a vulnerability, and a clean `npm audit`.

## Version Management

Semantic versions with a Keep a Changelog `CHANGELOG.md` (ADR 0016). The version sits in `package.json` and `.claude-plugin/plugin.json`; releases are tagged by hand as `kitvas--vX.Y.Z`. Node: `^24.24.0 || >=26.15.1`.

---

_Last Updated_: 2026-12-01
_Auto-detected_: languages, packages and versions, test setup, CI, lint and type settings. _From the owner_: project description, solo team.
