<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/kitvas-logo-white.svg">
    <img src="docs/brand/kitvas-logo.svg" alt="kitvas" width="220">
  </picture>
</p>

<p align="center"><strong>Build with your design system. Validate automatically. Edit visually.</strong></p>

<p align="center">
  <a href="https://kitvas.com"><strong>kitvas.com</strong></a> ·
  <a href="https://kitvas.com/showcase">Showcase</a> ·
  <a href="https://kitvas.com/compare">Compare</a> ·
  <a href="https://kitvas.com/design-systems">Design systems</a> ·
  <a href="https://kitvas.com/docs">Docs</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.6.0-b4571a" alt="Version 1.6.0">
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/license-PolyForm%20Shield%201.0.0-b4571a" alt="License: PolyForm Shield 1.0.0"></a>
  <img src="https://img.shields.io/badge/node-24.24.0%2B%20%7C%2026.15.1%2B-b4571a" alt="Node 24.24.0 or later, or 26.15.1 or later">
  <a href="https://github.com/sponsors/pglejzer"><img src="https://img.shields.io/badge/sponsor-GitHub%20Sponsors-b4571a" alt="Sponsor kitvas on GitHub Sponsors"></a>
</p>

A prototype made by an AI usually looks like nobody's product. It uses generic buttons and invented colours, and you rebuild it in your own components anyway. kitvas is a Claude Code plugin that builds the screen from your project's own design system instead: your components, your tokens, your icons.

Each draft is opened in a real browser and checked before you see it, then shown in a local studio with a visual editor. You get a React draft that you can edit, version and hand off to your code. For developers and design-system maintainers, that means a new screen starts from what you already ship. Without a learned kit it builds from the built-in kit, the kitvas UI kit.

![A request typed in Claude Code, then the generated revenue dashboard in the local studio: its controls answer, the kit's dark themes switch in place, the Checks tab has nothing to fix, and at the phone width a kit button's variant is changed in the editor and written to the draft's file](docs/readme/demo.gif)

The GIF leaves out the wait for the build; the draft it shows is version 1.

- **[Compile.](#compile-your-angular-component-library)** An Angular component package becomes a React kit with no AI, checked against the running package.
- **[Build.](#build-with-your-design-system)** Prototypes are made from your own components, tokens and icons.
- **[Validate.](#validate-automatically)** A real browser checks each draft for accessibility, layout and runtime errors, and every control is tried.
- **[Edit.](#edit-visually)** You change the draft visually in the studio, and the change is written to the draft's source files.

## Install

```bash
claude plugin marketplace add pglejzer/kitvas
claude plugin install kitvas@kitvas
```

Inside Claude Code the same works as `/plugin marketplace add pglejzer/kitvas` and `/plugin install kitvas@kitvas`. For Codex CLI, Cursor, Gemini CLI, OpenCode or a local model (experimental), see [docs/other-tools.md](docs/other-tools.md).

On the first session after an install or an update, a `SessionStart` hook runs `npm ci --ignore-scripts` for the plugin's own packages in the plugin's data folder. No install script of a dependency runs.

## Quick start

In your project folder, in Claude Code:

1. Type `/kitvas`. It reports whether kitvas is ready and what is missing, and offers to create the `.kitvas/` workspace.
2. Choose a kit. If your project has a design system, type `/kitvas:learn`; otherwise go on with the built-in kitvas UI kit.
3. Type `/kitvas:compose` with a description, for example `/kitvas:compose a pricing page with three plans and a FAQ`. Claude asks at most three questions, builds the sections, checks them and fixes what it can.
4. Open the link Claude gives you. It is a one-time link to `http://kitvas.localhost:<port>/`. Your browser then stays signed in for 30 days.
5. Give feedback in chat, leave a note in the studio, or switch to Edit and change the draft yourself. Feedback in chat makes a new version; an editing session makes one too.

## What it does

### Compile your Angular component library

If your design system is an Angular component package, you do not have to write a kit by hand or have an agent copy each component. `kitvas kit new <id> --from code:npm:<package>` turns the installed package into a React kit. Each component becomes a React equivalent for prototyping, and your own code is not changed.

To check each copy, kitvas starts the installed package in an offline browser page and compares what it draws with what the copy draws, at rest and on hover, press and focus.

| Library          | Framework  | Components that match the package | Agent |
| ---------------- | ---------- | --------------------------------- | ----- |
| Angular Material | Angular 22 | 181 of 181                        | none  |
| Angular Material | Angular 21 | 180 of 180                        | none  |
| PrimeNG 22.1.6   | Angular 22 | 302 of 302                        | none  |

On both versions of Angular Material, all 103 components measured one by one match. The running PrimeNG package draws all 445 of its examples to compare with, and none is refused. Every one of its 302 components matches it.

A compile takes two to three minutes on a laptop and uses no agent, so the compile itself takes nothing from your Claude plan. Building drafts with the kit does run Claude.

### Build with your design system

kitvas has to know your design system before it can build with it. You give it a package, a folder, a Figma file, a website or screenshots, and it writes a kit from it.

- `/kitvas:learn` reads your design system and writes a kit: components, tokens and icons. It then verifies the kit against the real packages and a browser. A folder of components written in any technology is read as code, and kitvas makes a React equivalent of each one for prototyping. Each copy is compared with the original and labelled by how it was checked (see [Your design system](docs/kits.md)).
- `/kitvas:compose` turns a description of a screen into a brief and a layout, and writes each section with the kit's components and tokens. A draft uses only what the kit has, so it looks like your product.
- `/kitvas:rework` takes a page you have, as a URL, a screenshot or a Figma link, builds a better version in your kit and checks it against a list of things that must stay.
- `/kitvas:craft` draws a missing component, icon or logo as three sketches. The one you pick is added to your project's additions to the kit.

### Validate automatically

A generated screen that looks right but breaks at phone width, or has a button that does nothing, costs you the time you hoped to save. So kitvas checks the draft before you see it, and fixes what it can.

- Every draft is built, type-checked and held to the kit's rules, which flag raw colours and sizes. Then a real browser opens it at several widths and in every state and looks for accessibility, layout and runtime errors. [docs/checks.md](docs/checks.md) lists the widths and what `--deep` adds.
- In the browser, every control is hovered with a real pointer and given keyboard focus, and the contrast of its text is measured in both. Each button, toggle group, select and search field is used once, and a control that changes nothing is reported.

### Edit visually

Not every change needs a sentence to Claude. Select an element in the studio and change it, as in a design tool.

- A change in the studio lands in the draft's own TSX and SCSS, or Tailwind classes, touching only the lines it changes. Kit tokens come first, every step can be undone, and a change that cannot be written is refused with the reason.
- One version can hold options, such as the number of columns, a kind of card or a theme. They share one build, and the check visits each value. Values a person chooses on the page, such as a date range, can be shared between sections.
- Each round is a version. Compare shows two versions side by side, one over the other or with a swipe line, and the Versions list shows any earlier one read-only.
- The editor needs no model. To ask Claude from it, with a sentence about what you selected or with Improve, keep a `/kitvas:edit <draft>` session listening.

### Hand off

- `/kitvas:handoff code` puts a finished draft into your project in its own technology, only where you say.
  With no project yet it can make a new one in any stack you name, with that stack's own generator, after your yes.
- `/kitvas:handoff figma` sends editable layers to your Figma file. It needs your own Figma MCP.

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/workflow-dark.svg">
    <img src="docs/readme/workflow.svg" alt="How a screen moves through kitvas: your request and your kit go into Compose, Check and Studio run on your machine with no model and send fix rounds and next versions back to Compose, and a finished draft is handed off to your code or to Figma" width="900">
  </picture>
</p>

- You describe a screen. Claude reads the kit and your project's decisions and writes a brief and a layout.
- Agents write the sections, and kitvas builds the draft and checks it in a browser. Claude reads the screenshots and fixes findings in two rounds, then says what is left and asks whether to run one more.
- The studio opens on 127.0.0.1, where you look at the draft, edit it or ask Claude from the editor.
- Feedback in chat starts a new version and runs the same path again. When the draft is right, a hand-off puts it into your code or your Figma file.

While you work, the parts talk like this:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/how-it-talks-dark.svg">
    <img src="docs/readme/how-it-talks.svg" alt="How the parts of kitvas talk. In Claude Code the skills run kitvas commands and the agents write the draft's files. The studio page in your browser sends ops to the studio server on 127.0.0.1, which writes the TSX and SCSS, builds the draft into build/ and serves each build to the frames of the width cards and of the things on the board; events, the structure map and the findings of the checks go back to the page. Requests from the editor wait on the server until a listening /kitvas:edit session answers. A finished draft goes to your code or to Figma." width="900">
  </picture>
</p>

More in [How it works](docs/how-it-works.md).

## The studio and the editor

![The editor: layers on the left, the dashboard on the canvas with one element selected, its properties on the right](docs/readme/editor.png)

![Version 1 and version 2 of the dashboard side by side, with the one change marked on the page and counted](docs/readme/versions.png)

| The start page                                                                                      | A generated draft                                                                                                                                 | The Checks tab                                                                                                         |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ![The studio's start page with the drafts of the project](docs/readme/start.png)                    | ![The generated revenue dashboard as a page: a top bar, filters, four key numbers, a chart, plans and a table of accounts](docs/readme/draft.png) | ![The Checks tab of the dashboard: nothing to fix, four notes to review, marked on the canvas](docs/readme/checks.png) |
| Every draft with a picture from the check, newest first, with a search, filters and a menu of kits. | The prototype as a page, built from the kit.                                                                                                      | Findings with a place and a hint, marked on the canvas.                                                                |

## Use cases

- A new screen for a product that already has a design system.
- A page you already have that needs a better version, with its content and purpose kept.
- A component, icon or logo that your kit does not have yet.
- A screen for a project with no design system yet, built from the built-in kit, the kitvas UI kit.
- An Angular component package that you want prototypes in, without writing a kit for it.
- A project in any stack, such as Next.js, Vue, Angular, Svelte, Rails, Laravel, Django or .NET, where the prototype is React and the hand-off writes your stack.
- A finished draft that has to go into your project, in the project's own technology.

## Skills

| Skill                           | You give                                                                                             | You get                                                                                   |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `/kitvas`                       | Nothing, or a draft to delete or bring back                                                          | Whether kitvas is ready, the kit in use, the workspace; the doctor; deleted drafts        |
| `/kitvas:compose`               | A description of a screen, or feedback on a draft                                                    | A built and checked draft, and a studio link                                              |
| `/kitvas:rework`                | A page you have: a URL, a screenshot or a Figma link                                                 | A better version in your kit, checked against a list of things that must stay             |
| `/kitvas:craft`                 | A missing component, icon or logo, and an example                                                    | Three sketches; the one you pick goes into your kit's additions                           |
| `/kitvas:learn`                 | A design system: a package, a folder, code in any technology, a Figma file, a website or screenshots | A kit in `.kitvas/kits/<id>/`                                                             |
| `/kitvas:kit`                   | A question about the kit                                                                             | Its components, tokens and icons                                                          |
| `/kitvas:edit <draft>`          | A draft open in the studio editor                                                                    | Claude answers the editor's requests while the session listens                            |
| `/kitvas:handoff figma <draft>` | A finished draft, your Figma file and your Figma MCP                                                 | Editable layers in Figma, with the kit's tokens as variables                              |
| `/kitvas:handoff code <draft>`  | A finished draft and where it goes in your project                                                   | The draft in your project's own technology, checked by your scripts and against the draft |

Rework keeps the content and purpose and may change the layout. For a URL, the report says how many of the original's problems are gone. After compose or rework, Claude offers a critic, an agent that judges the finished draft from its screenshots as a first-time viewer would and writes numbered notes ([The critic](docs/skills.md#the-critic)).

## Runs on your machine

The studio and your files are local. The studio is a process on 127.0.0.1 and needs no account; it stops after 240 idle minutes by default. Your drafts, kits and decisions stay under `.kitvas/` in your project. The plugin's own packages, the browser it downloads and its settings are in `~/.kitvas/`. kitvas writes into your application only through `/kitvas:handoff code`, and only where you say. `craft export` writes to a folder you name.

The model is not local. Claude Code sends what a session reads, such as kit files, draft files, screenshots and your notes, to the model, as in any session. The visual editor alone works with no network and no model; asking Claude from it needs a listening `/kitvas:edit` session.

kitvas itself calls the network in these cases: the npm install of its own packages, the Chromium download when you ask for it, and a page you ask it to read. Local and private addresses are refused unless you allow them. Web research by `kitvas:scout` goes through Claude Code's own tools with public terms only. kitvas sends your drafts to nobody; `/kitvas:handoff figma` sends one to your own Figma file through your own Figma MCP, after you say yes.

The rest is in [docs/security.md](docs/security.md).

## Requirements

- Claude Code. kitvas is free and adds no cost of its own: it runs on the Claude plan you already use for Claude Code. Other tools and local models are experimental: see [docs/other-tools.md](docs/other-tools.md).
- Node 24.24.0 or later in the 24 line, or 26.15.1 or later. These are Node's [security releases of 9 December 2026](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases), which fix flaws in TLS and HTTP/2, and of [17 December 2026](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability), which fixes memory corruption in `JSON.parse()`. On an older 24 or 26, on Node 25 or on Node 22, kitvas stops with an error that names your version.
- Access to the npm registry during the first session.
- To compile a kit from an Angular package with no agent (`kit new --from code:npm:<package>`): Angular 21 or 22, the versions Angular supports. On an older version most components still compile, and `/kitvas:learn` fills the rest with agents.
- Chrome, Edge or Chromium for the browser checks. `kitvas browser` says which one is used; `kitvas browser install` downloads Chromium when none is found. Without a browser the browser checks are skipped with a note.
- No MCP server is needed. kitvas can use ones you have: a Figma MCP to learn a kit from a Figma file or send a draft to one, an MCP that can read a page behind a login, and Context7.

There is no global `kitvas` command. In these docs `kitvas <command>` means `node <plugin folder>/scripts/kitvas.ts <command>`; [Commands](docs/commands.md) says where the plugin folder is.

## Documentation

- [How it works](docs/how-it-works.md): the path of one screen, how the parts talk, where files live, and what each agent writes.
- [Skills](docs/skills.md): every skill, what it asks, its defaults and options, and what it writes.
- [The studio](docs/studio.md): the start page, the draft page in Preview, Compare with Side by side, Overlay and Swipe, the player and flows, and what each screen width offers.
- [Your design system](docs/kits.md): how to learn a kit from a package, a folder, code in any technology, Figma, a website or screenshots.
- [Checks](docs/checks.md): what `kitvas check` covers and how findings are waived.
- [The studio editor](docs/editor.md): editing by hand, the panels, every key, the menus, structure, Insert, Layers, locks and live findings.
- [Properties](docs/properties.md): every control of the Properties pane, its values, limits and read-only rows.
- [Versions and history](docs/history.md): saving versions, undo and redo, the Changes pane, the Versions list and conflicts.
- [Claude in the studio](docs/ask-claude.md): the listening session, the ask bar, the Claude tab, variants, Notes and the reasons of a section.
- [The board](docs/board.md): trying components beside the page, taking elements out and putting them back, Claude's variants as things, and moving around the board.
- [Commands](docs/commands.md): every command and flag, how to run one by hand, and every error and exit code.
- [Files](docs/files.md): the files kitvas keeps in your project and in your user folder, their shapes and limits, and the environment variables.
- [Security](docs/security.md): what leaves your machine, the threat model and the controls. Report a vulnerability through [SECURITY.md](SECURITY.md).
- [Other tools and local models](docs/other-tools.md): experimental installs for Codex CLI, Cursor, Gemini CLI and OpenCode, and Claude Code on a local model.
- [When something does not work](docs/troubleshooting.md): `kitvas doctor`, how to open an issue, and the limits.

## Status

1.6.0. Prototypes are React, with SCSS or with Tailwind 3 or 4 when the kit uses it (built with your project's own Tailwind), whatever your application is written in. A hand-off puts a finished prototype into your project in the project's own technology. Ideas for later are in [IDEAS.md](IDEAS.md).

## Develop

```bash
npm ci --ignore-scripts
npm run check
```

The rules are in `AGENTS.md`, the decisions in `docs/adr/README.md`, the changes in `CHANGELOG.md` and the skill evals in `evals/README.md`. [CONTRIBUTING.md](CONTRIBUTING.md) says how to report a problem and what a pull request has to pass; everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Support

kitvas is free. If it saves you time or money, you can support its work on [GitHub Sponsors](https://github.com/sponsors/pglejzer).

## License

kitvas is source-available, not open source in the OSI sense. [LICENSING.md](LICENSING.md) says which terms cover which part:

- kitvas is under the [PolyForm Shield License 1.0.0](LICENSE.md). You may use, modify, and distribute it, including for commercial purposes, provided that you do not use it to offer competing products or services.
- The built-in kitvas UI kit (`kits/kitvas-ui/`) is under the [MIT License](kits/kitvas-ui/LICENSE): use it, change it, copy it and ship it for any purpose, also in a product that competes with kitvas, and keep its notice with it. Its typeface, Figtree, is under the SIL Open Font License ([text](kits/kitvas-ui/fonts/LICENSE)).
- The interface code you generate with kitvas is not covered: your drafts, the code a hand-off writes into your project and the layers it sends to Figma. A part of kitvas inside it keeps its own license, for example the runtime inside a built prototype.
- The kitvas name and logo are not free to use. You may not change the logo, and you may not use the name or the logo outside kitvas: not for your own product, service, site, kit or fork, and not to suggest that the author of kitvas made or endorses your work. You may say in plain words that your work was made with kitvas.
