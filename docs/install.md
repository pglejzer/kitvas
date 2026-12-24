# Install and requirements

For what kitvas is, see the [README](../README.md).

## Install

```bash
claude plugin marketplace add pglejzer/kitvas
claude plugin install kitvas@kitvas
```

Inside Claude Code the same works as `/plugin marketplace add pglejzer/kitvas` and `/plugin install kitvas@kitvas`. For Codex CLI, Cursor, Gemini CLI, OpenCode or a local model (experimental), see [Other tools and local models](other-tools.md).

On the first session after an install or an update, a `SessionStart` hook runs `npm ci --ignore-scripts` for the plugin's own packages in the plugin's data folder. No install script of a dependency runs.

Type `/kitvas` to see whether kitvas is ready and what is missing. When something is wrong, see [When something does not work](troubleshooting.md).

## Requirements

- Claude Code. kitvas is free and adds no cost of its own: it runs on the Claude plan you already use for Claude Code. Other tools and local models are experimental: see [docs/other-tools.md](other-tools.md).
- Node 24.24.0 or later in the 24 line, or 26.15.1 or later. These are Node's [security releases of 9 December 2026](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases), which fix flaws in TLS and HTTP/2, and of [17 December 2026](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability), which fixes memory corruption in `JSON.parse()`. On an older 24 or 26, on Node 25 or on Node 22, kitvas stops with an error that names your version. To get one, download it from [nodejs.org](https://nodejs.org/en/download), or run `nvm install 24` if you use nvm.
- Access to the npm registry during the first session.
- To learn a kit from a React package or folder: React 18 or newer in that project, with the package installed there. Its components are read with no agent.
- To compile a kit from an Angular package with no agent (`kit new --from code:npm:<package>`): Angular 21 or 22, the versions Angular supports. On an older version most components still compile, and `/kitvas:learn` fills the rest with agents.
- To compile a kit from a Vue package or a folder of your own `.vue` files with no agent: Vue 3, with `vue` (and the package) installed in the project, and a browser (below).
- Chrome, Edge or Chromium for the browser checks. `kitvas browser` says which one is used; `kitvas browser install` downloads Chromium when none is found. Without a browser the browser checks are skipped with a note.
- No MCP server is needed. kitvas can use ones you have: a Figma MCP to learn a kit from a Figma file or send a draft to one, an MCP that can read a page behind a login, and Context7.

There is no global `kitvas` command. In these docs `kitvas <command>` means `node <plugin folder>/scripts/kitvas.ts <command>`; [Commands](commands.md) says where the plugin folder is.
