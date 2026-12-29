# Files and folders

Where kitvas keeps things: the data folder, your user folder, the `.kitvas/` folder of a project, and the files of a draft. Every file named here is plain text you can read, and most you can edit. For the commands that write them, see [Commands](commands.md).

## The project folder

`kitvas init` makes `.kitvas/` in your project. It creates `drafts/`, `cache/` and `decisions.md`; the rest appears when something needs it.

```text
.kitvas/
  decisions.md          settings and decisions, shared through git
  flows.json            flows that play drafts as a path
  fixes.jsonl           the log of fixes from checks and kit verify
  drafts/<slug>/        one folder per draft (see below)
  kits/<id>/            kits you learned
  additions/<kit id>/   what craft added to a kit
  trash/                deleted drafts
  cache/
    catalog/<kit id>/   built examples of a kit, verify.json, previews/
    reference/          the bundle of a package's own run
    handoff-aside/      starter files of a new project while a generator runs
```

`cache/` holds only what kitvas can build again. For kits, see [Kits](kits.md).

## Your user folder

`~/.kitvas/` in your home folder holds:

| Item | Holds |
| --- | --- |
| `config.json` | Your own settings (see [config.json](#configjson)). |
| `data-dir` | A pointer file: the path of the data folder, written by the plugin's start hook. |
| `data/` | The default data folder. |

### The data folder

The data folder holds the plugin's npm packages in `deps/` (installed on the first run after an install or an update, each set in a folder of its own; an older set goes once a newer one has been there for a month), Chromium in `browsers/` and the studio's state in `studio/`. kitvas looks for it in this order and takes the first that is set:

1. `--data <folder>` on the command line.
2. The environment variable `KITVAS_DATA_DIR`.
3. The pointer file `~/.kitvas/data-dir`.
4. `~/.kitvas/data`.

`--data` is read only by the start script (`scripts/kitvas.ts`) and the package installer, for one run. The script copies the result into `KITVAS_DATA_DIR`, so jobs it starts use the same folder.

`CLAUDE_PLUGIN_DATA` is read only by the plugin's start hook, and only when `CLAUDE_PLUGIN_ROOT` in the same environment is this plugin's folder. The hook then writes `~/.kitvas/data-dir`. A command you run never reads it.

`studio/` holds, for each project, four files named by the first 16 characters of a hash of the project's path: `<key>.json` (the studio's process, ports and one-time link token, readable only by you), `<key>.log`, `<key>.ports.json` (the ports of the first start) and `<key>.secret` (the page secret). See [Security](security.md).

### Environment variables

| Variable | Meaning |
| --- | --- |
| `KITVAS_DATA_DIR` | The data folder; see the order above. |
| `CLAUDE_PLUGIN_DATA`, `CLAUDE_PLUGIN_ROOT` | Set by Claude Code for the start hook only. |
| `KITVAS_BROWSER_WS`, `KITVAS_BROWSER_NAME` | Set by the studio for its check jobs. They name its shared browser. The address is a secret: never set it yourself. |
| `PLAYWRIGHT_BROWSERS_PATH` | Set by kitvas to `<data folder>/browsers`. |

Builds of your project's code see only the names of your `.env`, `.env.development`, `.env.local` and `.env.development.local` files that start with a public prefix: `NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`, `GATSBY_`, `EXPO_PUBLIC_` or `PUBLIC_`.

### config.json

`~/.kitvas/config.json` is your own file; it is not shared through git.

| Key | Values | Default |
| --- | --- | --- |
| `schemaVersion` | `1`, required. | |
| `language` | Two letters, optionally with a region (`en`, `pt-BR`). Only `en` has texts today. | `en` |
| `studioIdleMinutes` | Whole minutes, 0 to 10080. The studio stops after this long without a request or a running job. 0 never stops it. Read when the studio starts. | `240` |
| `view` | `{ theme, panels, accent }`, written by the studio's View menu. `theme`: `system`, `light`, `dark`. `panels`: `cards`, `flush`. `accent`: `copper`, `teal`, `coral`, `rose`. | `system`, `cards`, `copper` |

kitvas refuses a key it does not know or a wrong value: the command fails with `CONFIG_INVALID`, naming the file and the field. Only `kitvas doctor` still runs, and reports it. When the studio writes `view` into a file that does not read, it fails the same way.

## decisions.md

`.kitvas/decisions.md` holds the project's settings and its decisions. Commit it, so the team shares it. Skills read it before they work and add a decision when you make one.

```text
---
kit: kitvas-ui
copy: en
check: normal
---

# Decisions

## Kits
- Use the app's own button, not the kit's (2026-12-01)

## Copy
## Layout
## Checks
## Handoff
## Other
```

### Front matter

| Key | Values | Default |
| --- | --- | --- |
| `kit` | A kit id: lower-case letters, digits and hyphens, at most 63, starting with a letter or digit. The kit must exist. | `kitvas-ui`, the built-in kit. `kitvas init` writes none, so skills ask which kit to use when there are several. |
| `copy` | The language of the text in drafts: two letters, optionally a region (`en`, `pl`, `pt-BR`). | none: drafts are in English |
| `check` | `normal` or `deep`: how deep `kitvas check` goes when you give no `--deep`. `--deep` always wins. | `normal` |

The block starts with `---` on line 1 and ends with `---`. One `key: value` per line; blank lines and lines starting with `#` are skipped. A duplicate key is ignored. An unknown key, a bad line, a bad value, a block that never closes and a kit that does not exist are warnings, never errors: kitvas uses the default, and `kitvas decisions` and `kitvas doctor` show each warning with its line. A missing kit falls back to the built-in kit.

### The six sections

Each section holds one bullet per decision, ending with its date. The sections are `## Kits`, `## Copy`, `## Layout`, `## Checks`, `## Handoff` and `## Other`. `## Handoff` can hold the line that lets a send to Figma go without asking (see [Security](security.md)).

### Reading and changing it

- `kitvas decisions` shows the path, each setting with its value and whether it comes from the file or the default, each warning, and the text below the front matter.
- `decisions add` puts a bullet with today's date at the end of a section, and makes the section if it is missing. The text is one line of at most 300 characters.
- `decisions replace` swaps the one bullet whose text is exactly the old line; the new bullet gets today's date. If none or several match, it fails.
- `decisions set` and `kitvas kit use <id>` write the front matter.

The flags are in [Commands](commands.md). You can also edit the file by hand; kitvas keeps your line endings.

## A draft's files

Each draft is a folder, `.kitvas/drafts/<slug>/`. A slug is lower-case letters, digits and hyphens, starts with a letter or digit, at most 63 characters.

```text
drafts/<slug>/
  draft.json  notes.json  view.json  waivers.json
  links.json  handoff.json  requests.json
  v1/
    md/brief.md  md/layout.md
    src/tsx/  src/scss/  src/json/  src/img/
    why/<Section>.json
    board/things.json
    build/
    handoff/
  v2/ ...
```

A new draft starts with `draft.json` and `v1/`. `kitvas draft version` starts the next version by copying `md/`, `src/`, `why/` and `board/` of the latest one, never `build/`. Every file with a `schemaVersion` is strict: an unknown field in `draft.json` makes the draft invalid (`DRAFT_INVALID`). Notes, locks, accepted findings, links, flows and requests that do not read show as empty, and kitvas does not write over such a file: the change fails with `FILE_UNREADABLE` until you repair it. A folder or file whose name ends in `.kitvas-tmp` was left behind by a process that stopped halfway; delete it once you need nothing in it.

### Files beside the versions

| File | Holds | Limits |
| --- | --- | --- |
| `draft.json` | `slug`, `title`, `kind` (`screen`, `rework` or `craft`), the kit (`id`, `version`, `hash`), `createdAt`, the list of versions, and, when they apply, the source of a rework, the subject and picked sketch of a craft, an open editing session and the version a skill is writing. | At least one version. |
| `notes.json` | Notes: text, the element, who it is for (you or Claude), version, whether it is done, and the request it started. A note follows its element into later versions. | At most 500 notes, 1 to 2000 characters each. |
| `view.json` | The elements you locked (with the text kept at lock time) and the ones you hid. | At most 500 of each; kept text at most 20000 characters. |
| `waivers.json` | Findings you accepted: the rule, the element (or none), your reason, version and time. | At most 500; a reason is 1 to 300 characters. Over the limit a new waiver fails. |
| `links.json` | The elements that lead to another draft, and optionally to one of its states. | At most 200 links. |
| `handoff.json` | The record of sends to Figma and to code, newest first. | At most 50. |
| `requests.json` | Requests from the editor that wait for Claude. | At most 200 open requests; a request taken and not answered waits again after 15 minutes. |

### Files of a version

| File | Holds |
| --- | --- |
| `md/brief.md` | The brief, with the headings Goal, Audience, Content, Controls and States. A craft draft's headings follow its subject. |
| `md/layout.md` | The plan of the screen (see below). |
| `src/json/states.json` | The states of the page. |
| `src/json/options.json` | The options of the page. |
| `src/json/shared.json` | Values a person chooses while using the page. |
| `why/<Section>.json` | The reasons Claude wrote for a section. |
| `rough/` | A craft draft of an icon or a logo: `ideas.md` and the rough shapes `1.svg`, `2.svg`, … |
| `letters/` | A craft draft of a logo: its name set in a font, `<font>-<weight>.json` with one outline a letter and `<font>-<weight>.svg` to look at. |
| `board/things.json` | Where each thing lies on the board; see [The board](board.md). |
| `build/` | What a build made: `html/index.html`, `js/index.js`, `js/vendor.js`, `css/index.css`, `json/checks.json`, `json/ids.json`, `shots/` and `context/`. |
| `handoff/` | `figma/` for a Figma send; `code/` with `brief.json`, `target.json`, `before.json` and `fit.json` for a send to code. |

#### layout.md

`md/layout.md` starts with `# Layout: <title>`. An optional line `Screen: <kind>` above the first section names the kind of screen: landing, form, sign-in, sign-up, checkout, dashboard, list, detail, article, settings or other. Then one `## <section-id>` heading per section, with `Purpose:` and `Components:` (a comma list); the other lines of a section go to its maker as written. A section id is lower-case words joined by `-`, starting with a letter. `## shared` is reserved. Lines in `<!-- -->` are skipped. `kitvas layout <slug>` checks the file against the kit and lists what is wrong, one line per problem.

#### states.json

```json
{ "schemaVersion": 1, "default": "filled", "states": [{ "id": "filled", "label": "With data" }] }
```

At least one state. A state id starts with a lower-case letter, then letters, digits and hyphens, at most 63. The default must be one of the states. A new draft starts with `filled` ("With data").

#### options.json

```json
{ "schemaVersion": 1, "options": [{ "id": "columns", "label": "Columns", "default": "2",
  "values": [{ "id": "2", "label": "Two" }, { "id": "3", "label": "Three" }] }] }
```

| Limit | Value |
| --- | --- |
| Options | At most 8, ids unique |
| Option id | Starts with a lower-case letter, at most 31 characters |
| Value id | Letters, digits and hyphens, at most 31 characters |
| Values | 2 to 10 per option; the default is one of them |

The option `theme` holds one value or as many as the kit has themes, and its values must be the kit's theme ids. The studio draws no switch for an option with one value. The page's root carries `data-opt-<id>="<value>"`, and an address picks a value with `?opt-<id>=<value>`.

#### shared.json

```json
{ "schemaVersion": 1, "values": [{ "id": "range", "label": "Range", "default": "7d", "values": [{ "id": "7d", "label": "7 days" }, { "id": "30d", "label": "30 days" }] }] }
```

At most 12 values. With `values` it is a list of 2 to 24 choices, and a default is required and one of them. Without `values` it is free text, and the default is at most 80 characters.

#### why files

`why/<Section>.json` is named after the section's component. It holds 1 to 5 lines of 1 to 200 characters, up to 20 guideline ids (`area/name`) and a hash of the section's code. When the code has changed since, the studio says the reasons may be out of date. A file that does not read is left out.

#### checks.json

`build/json/checks.json` holds the result of the last check: which checks ran or were skipped, whether it was deep, the counts to fix, to review and waived, the findings, the accepted findings and the screenshots. Its fields and the rules are in [Checks](checks.md).

## Flows

`.kitvas/flows.json` holds the flows the player plays:

```json
{ "schemaVersion": 1, "flows": [{ "id": "signup", "name": "Sign up", "start": { "draft": "welcome", "state": "filled" } }] }
```

A flow names only its first screen; the others are found by following the links of each draft. At most 100 flows; a name is 1 to 80 characters; `state` is optional. A missing or broken file reads as no flows. A link that cannot be followed is worked out each time, never stored. Commands: `kitvas flow` and `kitvas link` ([Commands](commands.md)); the player: [Studio](studio.md).

## The log of fixes

`.kitvas/fixes.jsonl` has one line per fix: when a problem a check or `kit verify` reported was gone after a file changed. A line holds the time, whether it came from a check or a verify, the draft version or kit, the kit and its source, the rule, the file that changed and the changed lines (at most 40). The log keeps the last 5000 fixes. See [Checks](checks.md).

## The trash

`kitvas draft delete` keeps a copy. It moves the draft to `.kitvas/trash/<slug>~<stamp>/`, where the stamp looks like `20261210T101500123Z`. Inside, `deleted.json` holds `{ "schemaVersion": 1, "slug", "title", "deletedAt" }`. A folder in `trash/` that kitvas did not name is never read or removed. Two deletes in the same millisecond get two names.

- `kitvas draft drop-sketches <slug>` moves only the versions that are sketches, as a draft of their own, `<slug>-sketches`. The versions left keep their numbers, so a draft can start at version 2.
- `kitvas draft list --deleted` lists the trash, newest first.
- `kitvas draft restore <slug>` brings the newest copy back. It fails when a live draft has the slug.
- `kitvas draft purge <slug>` or `--all` removes copies for good. A live draft is never touched.

When another program holds the files, a delete fails with `DRAFT_LOCKED`; kitvas tries for about a second on Windows first.
