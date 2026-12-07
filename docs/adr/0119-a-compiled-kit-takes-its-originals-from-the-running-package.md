# 0119. A compiled kit takes its originals from the running package

Date: 2026-12-02. Status: accepted. Changes ADR 0112 in part (kitvas may start the installed package in the check's browser; the compiler still runs nothing) and ADR 0093 in part (a fourth level, `package`, and an original the package itself drew). Spec: `docs/specs/2026-12-01-kitvas-component-compiler-design.md`, part two, stage A. Evidence: `docs/design/compiler-poc/engine-spike/`. Plan 44.

## Context

A compiled kit's copy and its original both came from one reading of the component's template. What the framework does at run time is in neither: a parent or a service it injects, content it queries, a class the component's code puts on its host. So the judge could pass a copy that differs from what the package draws, and agents filled values the running component already holds. In the trial, of 66 components compared with the package's own render, 25 differed in structure or classes, and 13 of those 25 passed.

## Decision

- **Where the installed package can be started, an example's original is the package's own render of that example.** A whole `kit compile` (and so `kit new`) bundles a small starter with the package's entry points, opens it in a page of the check's browser, mounts every example in the kit's order and keeps what the framework drew: `originals/<Name>.<n>.html`, and the style text the framework put in the page as `originals/package.css`.
- **A static original, written once.** `kit verify`, the studio and the kit's hash work as before. Package code runs only while a kit is compiled.
- **Where package code may run:**
  - only in a page of the browser kitvas starts for checks, in a context that is offline;
  - only the package the kit names and what it imports from the project's `node_modules`;
  - bundling reads files and runs none: no config file, plugin or script of the project is loaded;
  - nothing of Node is handed to the page, and what comes back is plain data. Markup passes the check every original passes before it is written.
- **The compiler still reads text and runs nothing.** `src/compile/` gains data only: the example in the source's own markup, the part of the package it must stand in, and what to read on the mounted component. The starter, the bundle and the run live in kitvas.
- **A record of its own.** `reference.json`, beside `origins.json`, says for each example whether the package or the compiler drew its original, with the package's reason when it refused, and the values measured on the mounted component. `kit.json` and its schema do not change.
- **A level `package`**, between `app` and `code`: every compared example of the component has the package's own render. A component whose examples reached different levels has the lowest.
- **A refusal and a run that cannot happen are answers, never errors.** An example the package refuses keeps the compiler's drawing, with the package's words as the reason. With no browser, or with a package that does not bundle or start, the kit is the one the compiler alone makes, and the report says why.
- **A brief asks no value for an example the package drew.** It holds the measured values as data, so the agent writes the rule and verify proves it.

## Turned down

- **The running package in place of the reader**: inputs, selectors and styles taken from the live definitions. It rewrites a front end that works, and a source that cannot be started (a project's own files, a server template) needs the reader anyway.
- **Measuring live at every verify.** Package code would run at every verify, and a kit's page would have no original to show.
- **Keeping only the numbers.** Numbers taken in one browser and compared in another drift, and nothing could be shown.
- **A command of its own for the run, or the run inside `kit verify`.** One more step for something that takes seconds; and verify never writes kit files.
- **A guessed context**: a parent found by trying each one, a provider kitvas knows by name. The part an example stands in is read from the source; where the source does not tell, the package may refuse the example.
- **Real components in a draft or in the studio.** What a run leaves is static files, and kitvas stays React.

## Consequences

- The count of passing components can drop where the earlier judge passed a copy that differs from the package's render. While both judges stand, both counts are reported side by side.
- The level `app` stays the only proof against a person's own app, theme and shell.
- A new technology needs a front end and a starter; the port between kitvas and the run names no framework's parts.
- kitvas never installs: a package the project lacks is named with its install command, and the compile goes on without the run.
