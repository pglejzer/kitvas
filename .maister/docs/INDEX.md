<!-- Maintained by maister — edit the source documents, not this file. -->
# Documentation Index

A map of this project's documentation: one entry per file, saying what it is for and when to open it. Open the files themselves; an entry never holds their content.

## Project documentation

### System Architecture (`project/architecture.md`)

How kitvas is structured: modules, ports and adapters, plugin, CLI and studio. Open when a change adds a module, crosses a module boundary or touches wiring.

### Development Roadmap (`project/roadmap.md`)

Where the project stands and what is planned next. Open when scoping a feature or judging whether work belongs in the next release.

### Technology Stack (`project/tech-stack.md`)

The languages, runtime, libraries and tooling kitvas uses, with the reason for each. Open before adding a dependency or changing the toolchain.

### Project Vision (`project/vision.md`)

What kitvas is for, who uses it and why it exists. Open when a change touches product direction, scope or user-facing wording.

## Standards: backend

### API Design (`standards/backend/api.md`)

How HTTP endpoints and API responses are designed. Read in full before: adding or changing an API route, choosing methods and status codes, list endpoints, response fields, fetching URLs taken from input, studio routes.

## Standards: cli

### CLI Commands (`standards/cli/commands.md`)

Where a CLI command lives and how it is registered. Read in full before: adding a command, grouping commands by folder, wiring a command into the entry point.

### Command-Line Interface (`standards/cli/output.md`)

How command-line tools write their output. Read in full before: adding or changing a CLI command, printing results or errors, output streams, the `--json` answer.

## Standards: frontend

### Accessibility (`standards/frontend/accessibility.md`)

Accessibility and responsive layout of UI code. Read in full before: markup and ARIA, headings, keyboard and focus, color contrast, accessible names, live announcements, layout at every width, images, text sizing, target size.

### Components and Styling (`standards/frontend/components.md`)

How UI components hold state and are styled. Read in full before: writing or changing a component, derived state, design tokens, styling approach.

## Standards: global

### Architecture (`standards/global/architecture.md`)

How modules and files are laid out. Read in full before: adding a module, importing across modules, wiring effects, growing a file or folder.

### Coding Style (`standards/global/coding-style.md`)

Style rules for all code in the project. Read in full before: writing new code, adding a helper, keeping compatibility, writing comments, opening a new file.

### Development Conventions (`standards/global/conventions.md`)

Project-wide conventions for changes. Read in full before: updating docs, handling secrets, adding a dependency, touching generated files, user-facing text, writing an ADR.

### Error Handling (`standards/global/error-handling.md`)

How failures are reported and handled. Read in full before: writing error messages, try/catch blocks, retries, resource cleanup, throwing a typed error.

### Kits (`standards/global/kit.md`)

How the kit contract and its styles are kept. Read in full before: changing the kit schema, naming kit style variables, editing tokens.

### Minimal Implementation (`standards/global/minimal-implementation.md`)

How much a change should build. Read in full before: starting any task, scoping a change, removing leftovers.

### Naming (`standards/global/naming.md`)

How files and their tests are named. Read in full before: adding a source file, adding a test file, renaming a file.

### Rendering Drafts (`standards/global/rendering.md`)

How a draft's code is built and read. Read in full before: changing the build, element ids, bundle output, code transforms.

### Tooling (`standards/global/tooling.md`)

The formatter, linter and the one gate. Read in full before: formatting code, running checks, changing CI, calling a change done.

### TypeScript (`standards/global/typescript.md`)

How TypeScript is written and typed. Read in full before: writing TypeScript, adding imports, typing unknown data, using `any`.

### Validation (`standards/global/validation.md`)

How input is validated and enforced. Read in full before: handling external input, injection risks, enforcing rules on server and client.

## Standards: testing

### Test Runner and Layout (`standards/testing/test-runner.md`)

How tests are run and laid out. Read in full before: adding a test file, choosing a test layout, touching coverage, writing a guard test.

### Test Writing (`standards/testing/test-writing.md`)

How tests are written. Read in full before: writing or changing tests, choosing what to test, flaky tests, a failing test.
