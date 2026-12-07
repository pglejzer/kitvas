## Tooling

### Biome Formats and Lints

Biome is the only formatter and linter: `npm run lint` checks, `npm run format` fixes. It writes single quotes, semicolons, two-space indentation, a line width of 100 and LF line endings; run it instead of formatting by hand.

### One Gate: `npm run check`

`npm run check` runs lint, types, tests with coverage and `npm audit --audit-level=high`, and a change is done only when it passes. CI runs it on every pull request on Linux with Node 24.22.3. The full matrix (Linux, Windows and macOS on Node 24.22.3 and 26.13.1) runs only when started by hand, before a release.
