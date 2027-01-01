# kitvas

A Claude Code plugin: builds UI prototypes from any design system (described as a "kit"), in any project, and checks them in a local studio. Decisions: `docs/adr/`.

## Commands

```bash
npm ci --ignore-scripts                       # install
npm run check                                 # the full gate: lint, types, tests with coverage, audit
npm test                                      # all tests
node --test test/shared/config.test.ts        # one test file
npm run format                                # fix formatting
npm run types                                 # type check only
npm run sweep [-- <project> <slug>]           # the carry sweep, not in the gate: after a change to the carry, or a gap
npm run sweep:layout [-- <project> <slug>]    # the layout sweep, not in the gate: after a change to a studio view
node scripts/kitvas.ts status --json              # run the CLI from the repo
claude plugin validate . --strict             # validate the plugin
claude plugin eval . --allow-tools Bash Write Edit --tag smoke   # skill evals (evals/README.md)
```

## Rules

- This is a new project. MIT-licensed code (such as superpowers) may be copied; keep its copyright and licence notice with the copied part. Other tools' code may be read for ideas, never copied.
- TypeScript runs directly in Node: erasable syntax only, relative imports end in `.ts`, `import type` for types.
- Never the `any` type, in any form: not in code, tests, `.d.ts` files, generated code strings or samples, and no comment that switches the check off. Use `unknown` and narrow it, or an exact type. Biome and `test/guards/no-any.test.ts` enforce it.
- Third-party packages load only through `src/shared/deps/deps.ts`. Never `import 'zod'` at runtime elsewhere.
- Modules talk through their `index.ts`. Only `src/main.ts` imports adapters. `test/guards/architecture.test.ts` enforces it.
- Code files have at most 500 lines, test files at most 800. Keep code in folders by responsibility, never one catch-all folder: a folder holds at most 20 code files directly; before the 21st, split it into subfolders named for what their files do (tests mirror their source). `test/guards/file-size.test.ts` enforces all three.
- KISS, DRY, YAGNI. Before you add a helper, a value or a mechanism, search for the one the repo has and use it. Build only what the task asks for. A change removes, in the same task, the code, texts (`locales/en.json` keys), styles and tests it makes unneeded: no second copy, no compatibility layer, no cleanup left for later.
- No over-engineering: the least code that solves the case in front of you. No option, flag, parameter, setting or generic helper for one caller or for a case that does not occur; no checks for a state the types or the callers already rule out; no special case where the rule can simply cover it. When a change grows past the part that misbehaves, stop and look for the smaller one.
- A change to a studio view (a page, the bar, a panel, a pill, a menu) works at 390, 768 and 1280 px. Below 768 px the draft page is for viewing and comments, and editing starts at 768. Check the change with its menus and panels open, and run `npm run sweep:layout`.
- Text for people comes from `locales/en.json` through `t()`. English only.
- Every CLI command supports `--json`: `{"ok":true,"data":…}` or `{"ok":false,"error":{"code","message"}}`.
- New dependency: exact version, at least 14 days old unless it fixes a vulnerability, `npm audit` clean.
- An ADR records a decision, not a feature: write one only when it names an alternative that was turned down, or the earlier ADR it changes. Changing a decision in `docs/adr/` needs a new ADR, not an edit: in the older ADR only the status changes (`replaced by ADR NNNN` or `accepted, changed in part by ADR NNNN`). `npm run adr` writes the index `docs/adr/README.md`; a guard test fails when it is stale.
- Do not repeat in this file what the code already shows.

## Where things are

The detail of a folder is in the AGENTS.md of that folder.

- Error codes and exit codes: `src/shared/errors/errors.ts`.
- Paths and the data folder: `src/shared/env/paths.ts`.
- Adding a command: a file in the folder of what it acts on under `src/cli/commands/` (`draft`, `kit`, `handoff`, `studio`, `project`), exported from `src/cli/index.ts`, listed in `src/main.ts`, messages in `locales/en.json`.
- Kits (contract, tokens, loading), themes, project kits and written kits: `src/kit/`.
- The built-in kit (the studio's look as a kit, the default of a project): `kits/kitvas-ui/`.
- The component compiler and the package's own render as a compiled kit's originals: `src/compile/`.
- The project's decisions file (`.kitvas/decisions.md`: front matter `kit`, `copy`, `check`, then dated decisions; `kitvas decisions [add | set | replace]`; `loadSettings` reads it): `src/shared/settings/{decisions,project-file,config}.ts`, `src/cli/commands/project/decisions.ts`, the doctor's `decisions` check. ADR 0076.
- How a project's own code finds its files and types (tsconfig, the build configuration read as text, names given without an import, `resolve` of kit.json): `src/shared/project/`, the learner's rules L35b to L35d in `reference/learn-project.md` and L36a in `reference/learn-fixes.md`. ADRs 0092, 0183. Its public env variables in every bundle (`readPublicEnv`): ADR 0095.
- Rework and craft (`/kitvas:rework`, `/kitvas:craft`, `agents/sketcher.md`, `skills/craft/logo.md`, `skills/craft/icon.md`, `reference/craft.md`, `reference/craft-marks.md`): draft kinds, `before/`, how far a rework goes (`skills/rework/scope.md`), additions layer, `kit detect`, a logo from one fact and one decision, its name set in a typeface. ADRs 0045 to 0047, 0155, 0170, 0193, 0200.
- Drafts (versions, layout, section context), shared values and options of a version, deleting a draft: `src/drafts/`.
- Links between drafts, flows with their addresses (`routes`) and the player (`kitvas link`, `kitvas flow`, `/play/<slug>`, `skills/compose/flow.md`): `src/drafts/app/links/`, `src/shared/settings/flows-file.ts`, `src/studio/pages/play/`. ADRs 0151, 0174.
- Several pages in one draft (one link, a menu, the option and the shared value `page`): `skills/compose/pages.md`. ADR 0199.
- The talk with the AI in the editor: the hooks module `hooks/` (its files in `hooks/tunnel/`), the agent's rules `reference/editor-agent.md` and, for several agents, `reference/editor-team.md`, the studio's side `src/studio/requests/` with `changes/`. ADR 0173.
- Showpiece (a page whose stage moves by itself; `v<N>/src/json/scenes.json` is its one switch): the way in `skills/compose/showpiece.md`, the makers' rules in `reference/showpiece.md`, the file in `src/drafts/domain/scenes.ts`, its play in the check in `src/checks/app/scenes/`. ADR 0156.
- Building a draft (bundle, styles, element ids): `src/render/`. Code bundled into prototypes lives in the top-level `client/` folder.
- A Vue 3 package or a folder of `.vue` files as a kit, its own code run on React: the runtime `client/vue/`. ADRs 0180, 0183.
- Checks of a draft (findings, rules, `checks.json`), controls in a check, the log of fixes and the lessons: `src/checks/`.
- Doctor (`kitvas doctor`, the report with nothing private): `src/doctor/`, `src/cli/commands/project/doctor.ts`. ADR 0063.
- Web research (`kitvas:scout`, `agents/scout.md`, rules in `reference/scout.md`): one agent with `WebSearch` and `WebFetch` that writes `<draft>/v<N>/md/research.md`; called by the compose and craft skills. ADR 0062.
- The Idea of a screen (`## Idea` of `md/brief.md`: Lead, Form, Remembered, Pictures, Reference), the ten sketches of the first screen the person picks from (version 1: section `sketches`, option `direction`; built and shown at `/sketches/<slug>`, `src/studio/pages/sketches/`, never checked), each learned from a page made by people (`kitvas draft reference`, the addresses `reference/pages.tsv`), and the answers of such pages: `skills/compose/SKILL.md` step 2, `skills/compose/directions.md`, `reference/compositions.md`. ADRs 0166, 0192, 0194. The sketches go to the trash once the page is built (`kitvas draft drop-sketches`, `src/drafts/app/sketches/`): ADR 0195.
- Screens people work in (every `Screen:` kind but `landing` and `article`): sizes, colour, density, data and the one moment of their own, with open apps to learn from: `reference/app-screens.md`, read by compose, rework, the maker and the critic. A shop's home, list, product and cart also take `reference/shop-screens.md`, which names the file of each part in `reference/shops/`.
- A new look for a draft: `skills/compose/looks.md`, the 12 looks for pages that are read in `reference/looks/`, the maker's rules `reference/compose-look.md`.
- Critic (`kitvas:critic`, `agents/critic.md`, rules in `reference/critic.md`, the flow in `skills/compose/critic.md`, read by compose and rework): one agent with `Read` and `Write` that judges a version from its shots and brief, by `reference/anti-slop.md`, the guideline book's manual entries and the project's decisions, and writes `<draft>/v<N>/md/critic.md`. Its notes open with `Largest:`, `Remembered:`, `Same build twice:` and `Made by AI:`, answered from the shots before it reads the brief.
- Other tools (experimental: Codex CLI, Cursor, Gemini CLI, OpenCode, a local model in Claude Code): the tool map `reference/hosts.md`, the manifests `.codex-plugin/`, `.cursor-plugin/`, `gemini-extension.json` and `GEMINI.md`, the guide `docs/other-tools.md`.
- Hand-off to Figma, to claude.ai and into the person's project (`/kitvas:handoff figma | claude | code`): `src/handoff/`.
- The editor's write-back, its structure and the board around the page: `src/edit/`.
- Sharing a draft with a link: `src/studio/door/`, `src/studio/share/`, `src/studio/api/share/`, `client/studio/{share,room,guest,comments}/`, `client/frame/people/`, the guide `docs/share.md`. ADR 0176.
- The local studio (servers, API routes, security checks, pages), the editor with Claude, tools on the canvas, the Insert pane's kit previews, the start page, the logo, the info pages and the studio's look: `src/studio/`.
