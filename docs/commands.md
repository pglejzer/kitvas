# Commands

Every kitvas command, with its flags. For the rest of kitvas, see the [README](../README.md).

There is no global `kitvas` command. The package is private and not on npm. Claude Code runs the commands from the skills as `node "${CLAUDE_PLUGIN_ROOT}/scripts/kitvas.ts" <command>`, so the normal way to run one is to ask Claude in plain words: "open the studio", "check the pricing draft". The skills are in [skills.md](skills.md).

By hand, run `node <plugin folder>/scripts/kitvas.ts <command>` from your project folder. An installed plugin's folder is `~/.claude/plugins/cache/<marketplace>/kitvas/<version>/`. This works after the first session, because the hook records where the packages were installed. In these docs `kitvas <command>` is short for that.

On the first run kitvas checks Node and installs its packages into the data folder (`npm ci --ignore-scripts`). If that fails it says so and exits with 4. The data folder and the environment variables are in [files.md](files.md).

## How every command behaves

| What | How it works |
| --- | --- |
| Output | Plain text for a person. Progress lines go to stderr. |
| `--json` | Every command takes it. A good answer is `{"ok":true,"data":…}` on stdout. An error is `{"ok":false,"error":{"code","message"}}` on stderr, not stdout. Progress lines are dropped. |
| Errors | Without `--json` the message goes to stderr, with a sentence on what to do. The process exits with the number of the error's code (see [Exit codes and error codes](#exit-codes-and-error-codes)). Success exits 0. |
| A failing verdict | `doctor` and `flow check` print their answer first (with `--json` as `"ok":true`), then exit non-zero: 60 when a doctor check fails (warnings do not count), 78 when a flow has a broken link. Without `--json` the message also goes to stderr. |
| Problems that do not fail | `kit check` and `kit verify` exit 0 even when the kit is not valid. The answer carries the verdict. `check` exits 0 whatever it finds. |
| `--help`, `-h` | Prints the usage and the command list, exit 0. With no command at all it prints the usage and exits 2. |
| Unknown command | A usage error, exit 2. |
| Unknown flag | A usage error, exit 2. The parser is strict: a flag that is not in the list for kitvas is refused, even by a command that does not use it. |
| `--data <folder>` | Sets the data folder for one run and wins over the environment variable `KITVAS_DATA_DIR`. See [files.md](files.md). |
| Language | Messages come in the `language` of `~/.kitvas/config.json` (default `en`; English is the only language). A settings file that does not read is `CONFIG_INVALID` for every command except `doctor`, which runs on and reports it. |
| Node | 24.24.0 or later in the 24 line, 26.15.1 or later, or any newer major. Otherwise `NODE_UNSUPPORTED`, exit 5. |
| A workspace | Most commands need the project's `.kitvas` folder and stop with `WORKSPACE_MISSING` (exit 13) without it. These do not: `status`, `init`, `guidelines`, `browser`, `doctor`, `kit list`, `kit show`, `kit check`, `kit component`, `kit css`, `kit detect`, `kit exports`, `kit merge`, `handoff env` and `handoff target`. |

A draft's slug and a kit's id are lower-case letters, digits and hyphens, starting with a letter or digit, at most 63 characters.

## status

`kitvas status` shows the version, Node, the language, the kit, and the workspace path (or "not created yet"). With `--json` it adds `copy`, `check`, `studioIdleMinutes` and `workspace` (`path`, `exists`).

No flags.

## init

`kitvas init` creates the `.kitvas` folder in this project: `drafts/`, `cache/` and `decisions.md`. It is safe to run twice ("already exists; nothing changed"). It moves an old `.kitvas/config.json` that holds only `kit` into the new decisions file. Run inside the plugin's own folder it stops with `PLUGIN_FOLDER` (exit 39): go to your project.

No flags.

## decisions

`kitvas decisions` (also `decisions show`) prints the project's `.kitvas/decisions.md`: its path, each setting (`kit`, `copy`, `check`) with its value and "from the file" or "default", a line for each warning, then the dated decisions. With no file it says to run `kitvas init`. Warnings never fail the command: an unknown key, a bad line or value, an unclosed front matter block, or a kit that does not exist.

With `--json` the data holds `path`, `exists`, `settings` (`kit`, `copy`, `check`), `from`, `text` and `warnings` (`code`, `line`, `message`). The shape of the file is in [files.md](files.md).

| Command | What it does |
| --- | --- |
| `decisions add --section <name> --text <line>` | Adds `- <line> (YYYY-MM-DD)` at the end of the section, with today's date. A missing section heading is added at the end of the file. |
| `decisions set <kit\|copy\|check> <value>` | Writes `key: value` in the front matter. |
| `decisions replace --section <name> --old <line> --text <line>` | Swaps the one decision whose text is exactly `--old`. The new line gets today's date. |

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--section` | `Kits`, `Copy`, `Layout`, `Checks`, `Handoff` or `Other` | none, required | The section of `add` and `replace`. |
| `--text` | one line, at most 300 characters | none, required | The decision's text. |
| `--old` | one line | none, required for `replace` | The text of the decision to swap, without the leading `- ` and the date. |

The values of `set`:

| Setting | Value |
| --- | --- |
| `kit` | A kit id that exists (lower-case letters, digits, hyphens). Otherwise `kit "x" does not exist`. |
| `copy` | A language tag: `en`, `pl`, `pt-BR`. |
| `check` | `normal` or `deep`. |

A bad value is `DECISION_INVALID` (65). `replace` with no match, or with several, is `DECISION_NOT_FOUND` (66). Any other word after `decisions` is a usage error.

## kit

`kitvas kit` without a sub-command is `kit show`. `[id]` is optional: the project's kit is used without it. Learning a kit from each kind of source is in [kits.md](kits.md).

| Sub-command | What it does |
| --- | --- |
| `list` | One line per kit: `id`, name, version, or "(not valid)". "No kits found." when there are none. |
| `show [id]` | Names the kit and counts its components, tokens and icons. Lists the components with category and description, the themes (id, label, the attributes a theme puts on the page, and "added by this project", or "designed in this project, a proposal for the design system" for a theme that swaps colours), the tokens the project added, components that are out of date, gaps and the number of problems. `--json` adds `themes` (`default` and `list`), `proposed` (the ids of the themes that swap colours), `addedTokens` and `issues`. |
| `check [id]` | Says "is valid" or lists the problems as `path: message`. Without an id it also lists project kit folders that a built-in kit of the same id hides. |
| `component <Name> [id]` | Prints one component as JSON. An unknown name is `KIT_COMPONENT_NOT_FOUND` (8). |
| `css [id]` | Prints the token sheet the builds use: the base, then each theme under `[data-opt-theme="<id>"]`. |
| `build [id]` | Builds the kit's examples into `.kitvas/cache/catalog/<id>` for the kit page. Prints how many were shown and skipped and the page's path; build errors are listed as `file:line:col`. |
| `previews [id]` | Shoots one image per component's first example and the icon sheet into the catalog folder's `previews/`, for the editor's Insert pane. `PREVIEWS_FAILED` (64) when the examples do not build. |
| `new <id> --from <source>` | Starts a project kit in `.kitvas/kits/<id>/`. |
| `scan <id> --url <address>` | Reads pages of a running site in the browser for a kit from a website, and finds the widths at which the first page changes its layout (`source/web/widths.json`). |
| `crop <id>` | Cuts the reference images for a kit from images. |
| `images <id> --from <folder>` | Copies screenshots into a written kit's `source/images/` and lists skipped files with the reason. |
| `compile <id>` | Writes a package kit again from its installed package, with no agent. Prints counts, removed files, how many examples the package drew itself, and components not compiled or left out, with reasons. For an `npm` or `repo` kit it rewrites kit.json from the types of the package or folder instead, and prints what it read, removed, could not resolve and left out; with `--names` only those components and their families are tried and written. |
| `brief <id>` | Writes the briefs for the agents that fill in what the compiler left open. Says so when nothing is left to brief. |
| `verify [id]` | Verifies the kit. See below. |
| `use <id>` | Makes the kit the project's kit: writes `kit:` into `.kitvas/decisions.md`. The kit must load. |
| `detect` | Lists the project's kits (verified, or "not verified for its current state"), out-of-date components, the active kit, components folders, design-system packages and Figma links in notes. Or "No sign of a design system". |
| `exports [id]` | Lists the component names the kit's source exports: `total`, `covered` and `open`. The names are read by bundling the source; nothing is installed or written. A kit with no package or folder source is `KIT_SOURCE_INVALID` (36). |
| `colors <id>` | Lists the colours of the design system's own styles, and judges a theme with `--theme`. See below. |
| `merge <id>` | Puts the fragments in `<kit>/parts/` into `kit.json`. See below. |

A `kit` sub-command that needs an id and gets none, or an unknown sub-command, is a usage error.

| Flag | Used by | Value | Default | What it does |
| --- | --- | --- | --- | --- |
| `--from` | `new`, `images` | `new`: a source (below). `images`: a folder. | none, required | Where the kit comes from. |
| `--url` | `scan` | a page address, repeat it for more pages | none, required | The pages to read. |
| `--allow-private` | `scan` | none | off | Lets a private or local address through. Without it such an address is `SCAN_BLOCKED` (37). A page that cannot be read is `SCAN_FAILED` (38). |
| `--names` | `compile`, `brief` | component names, comma separated | all | Only these components. |
| `--only` | `verify` | component names, comma separated | all | Only these components go through render, look and original. The record of the run stays the last whole run. |
| `--current` | `verify` | component names, comma separated | none | Components that were looked at against the project and needed no change. |
| `--theme` | `colors` | a theme of the kit | none | Shows each colour's new value and opens every example in this theme. A theme the kit lacks is a usage error that names its themes. |
| `--draft` | `scale` | a draft made by `rework new` | none | Adds the spacing, sizes of type, radii and shadows measured on that draft's original. |

### Sources of kit new

| Source | Meaning |
| --- | --- |
| `npm:<package>` | A package installed in your project. |
| `repo:<folder>` | A folder of your project that holds components. |
| `figma:<URL>` | A Figma file. |
| `web:<URL>` | A running website, read with `kit scan`. |
| `images:<folder>` | A folder of screenshots. |
| `code:<folder>` | The components of a folder of your project, compiled. |
| `code:npm:<package>` | The components of an installed package, compiled at once. |

A source of another shape is a usage error. A folder may be written with `\`, a leading `./` or a trailing `/`. In an image folder, names use letters, digits and `-_.`, end in `.png`, `.jpg`, `.jpeg` or `.webp`, and are at most 10 MB; skipped files are listed with the reason. An id that a built-in kit already has is `KIT_EXISTS` (35). A package that is not installed in the project is `KIT_PACKAGE_MISSING` (34): kitvas never installs packages, so install it yourself.

### kit verify

`kit verify` runs the steps schema, imports, types, render, tokens, look (written kits) and original (code kits). It prints "passed" with the steps, each problem as `step path: message`, "Advice:" lines for a valid kit, "Not run:" steps, a line "Compared: N with the app, N with the package, N with the code, N read only", and notes. A line `step done/total` per page goes to stderr, not with `--json`. It exits 0 whatever `valid` says. Without a browser the render, look, original and tokens steps are skipped. The steps and their statuses are in [kits.md](kits.md).

### kit scale

`kit scale <id> [--draft <slug>]` draws every example of the kit once and counts the spacing, sizes of type, radii and shadows its styles use. With `--draft` it adds those of the original of a rework. A value counts at three uses. It prints, per group (space, fontSize, radius, shadow), how many the kit has and the values in use, and the tokens it would add; `--json` answers `groups` and `tokens`. A group the kit has is left alone. A kit styled with Tailwind classes answers `classes: true` and no tokens, and opens no browser. Without a browser the command fails with `BROWSER_MISSING`.

### kit colors

`kit colors <id>` builds the kit's examples and reads the colours of the design system's own styles. It prints one line per colour and role, the most used first: the colour, its role (`ground`, `text`, `line`, `shadow` or the name of a custom property), how often the styles write it, and the components whose examples have an element of such a rule. A colour set on the page itself, such as a variable of `:root`, names no component. `--json` adds the first five `selectors` of each colour. `unread` lists each colour kitvas cannot read, once. A design system that sets its colours from JavaScript gives `colors: []`, the text says so in a sentence, and no browser is opened.

With `--theme <theme>` each colour also has its new `value` when the theme swaps every use of it, and `theme` says what the theme leaves on the examples:

| Field | What it holds |
| --- | --- |
| `unswapped` | How many colours have no new value. |
| `unused` | The swaps that no colour of the styles takes. |
| `stays` | The elements that still paint a swapped colour in its role, with the component. A colour the theme also gives as a new value in the same role is not looked for. |
| `images` | The components that draw an image, which no swap changes. |
| `lowContrast` | The texts with too little contrast: component, element, ratio and text. |

A kit whose examples do not build is `KIT_INVALID`, and no browser is `BROWSER_MISSING`.

### kit merge

`kit merge <id>` puts the fragments of `<kit>/parts/` into `kit.json`. A fragment is `<name>.json` (lower-case letters, digits and `-`, at most 40 characters) holding `components` and, if needed, `gaps`. At most 20 fragments of 2 MiB each. Every fragment is checked against the contract first, and a name in two fragments is refused. Then a component the kit has is replaced in place, a new one is added at the end, the gaps are joined, `kit.json` is written once and `parts/` is removed. With a problem it writes nothing and answers `merged: false` with the `issues`, each with `fragment`, `path` and `message`. It never runs `kit verify`; run it next. The answer on success holds `merged`, `added`, `replaced`, `components` and `gaps`.

## draft

| Command | What it does |
| --- | --- |
| `draft new <slug>` | Creates the draft with its first version: `draft.json`, `v1/` with a brief, a layout file and a states file, and empty section folders. The title defaults to the slug and the kit to the project's. Version 1 is marked as being written by a skill until it is handed over. `DRAFT_EXISTS` (10) for a slug in use, `DRAFT_INVALID` (11) for a bad slug. |
| `draft list` (the default) | One line per draft: slug, title, "version N" or "(not valid)". |
| `draft show <slug>` | Title, slug, kit and version, the number of versions and the latest. |
| `draft version <slug>` | Starts the next version: copies `md/`, `src/`, `why/` and `board/` of the latest, never `build/`, and marks it as being written by a skill. |
| `draft reference <slug> --url <address> [--url …] [--allow-private]` | Shoots each page at 1280 px into `reference/shots/<name>.png`, the name made from the address, so a second run adds to the folder. A tall page leaves its parts beside the shot. A page that fails or is refused is told (`SCAN_FAILED`, `SCAN_BLOCKED` text) and the others are still shot. `USAGE` (2) without `--url` or for an address that is not http or https, `BROWSER_MISSING` without a browser. |
| `draft delete <slug>` | Moves the draft to `.kitvas/trash/<slug>~<stamp>/` and says where, and how to bring it back. It never destroys anything. Through the running studio when there is one, so open pages hear it. `DRAFT_LOCKED` (61) when another program holds the files; on Windows kitvas retries for about a second first. |
| `draft drop-sketches <slug>` | Moves the sketches of a draft to the trash once the page made from the pick is built. They become a deleted draft of their own, `<slug>-sketches`, and the answer says how to bring it back; the draft keeps its other versions and their numbers. `SKETCHES_IN_USE` (93) while the latest version is the sketches or is not built, `SKETCHES_NOT_FOUND` (94) when it has none. The compose and rework skills run it. |
| `draft restore <slug>` | Brings the newest deleted copy back. `DRAFT_EXISTS` when a live draft has the slug, `DRAFT_NOT_DELETED` (62) when there is no deleted copy. |
| `draft purge <slug>` | Removes every deleted copy of a slug for good and says what went. A live draft is never touched. |

| Flag | Used by | Value | Default | What it does |
| --- | --- | --- | --- | --- |
| `--title` | `new` | text | the slug | The draft's title. |
| `--kit` | `new` | a kit id | the project's kit | The kit of the draft. |
| `--deleted` | `list` | none | off | Lists the trash instead, newest first: slug, title, "deleted" and the time. |
| `--all` | `purge` | none | off | Removes the whole trash instead of one slug. A slug and `--all` together, or neither, is a usage error. |

The files of a draft and their shapes are in [files.md](files.md).

## craft

`craft` makes sketches of a component, an icon or a logo. The flow is in [skills.md](skills.md).

| Command | What it does |
| --- | --- |
| `craft new <slug>` | Starts a craft draft with the sketches A, B and C. |
| `craft rough <slug>` | Draws the rough shapes of the latest version (`v<N>/rough/1.svg`, `2.svg`, …) on one picture, each at 128, 32 and 16 px. Needs a browser. |
| `craft letters <slug>` | Sets the name of a logo in a font and writes its letters as outlines, `v<N>/letters/<font>-<weight>.json`, with a picture of the word beside it (`.svg`). Answers the font, its weight and its licence, with a warning when kitvas cannot tell the licence. |
| `craft pick <slug> <A\|B\|C\|none>` | Picks a sketch. The next version holds it alone. Another letter is `SKETCH_UNKNOWN` (44). `none` clears the pick and starts a version with three new sketches; before a pick it is `SKETCH_NOT_PICKED` (46). |
| `craft add <slug>` | Adds the picked final to `.kitvas/additions/<kit>/`. `SKETCH_NOT_PICKED` (46) before a pick. |
| `craft export <slug> --to <folder>` | Writes the picked final and a README into a folder, relative to where you run it; for an icon also `<Name>.svg`, for a logo `<Name>.svg` and `<Name>-mono.svg`, when there is a browser to draw them. `EXPORT_EXISTS` (45) when a file is already there. |

| Flag | Used by | Value | Default | What it does |
| --- | --- | --- | --- | --- |
| `--subject` | `new` | `component`, `icon` or `logo` | none, required | What is crafted. |
| `--name` | `new` | a PascalCase name | none, required | The name of the result. |
| `--description` | `new` | text | none, required | What it is for. |
| `--image` | `new` | an image file, repeat it | none | Reference images. PNG, JPEG or WebP, each at most 10 MB, at most 200. |
| `--url` | `new` | one http(s) page | none | A page read like `kit scan`. A private address is `SCAN_BLOCKED` unless `--allow-private`. |
| `--kit` | `new`, `add` | a kit id | the project's kit; for `add` the draft's kit | The kit the result is for, or is added to. |
| `--title` | `new` | text | the name | The draft's title. |
| `--allow-private` | `new` | none | off | Lets a private or local address through. |
| `--replace` | `add` | none | off | Replaces an earlier addition of the same name. Without it that is `ADDITION_EXISTS` (41). |
| `--category` | `add` | a component category | `display` | The category of the new component. |
| `--to` | `export` | a folder | none, required | Where the files go. |
| `--text` | `letters` | text | none, required | The name as it is written. |
| `--font` | `letters` | a font file, or `npm:<package>` | none, required | A TTF, OTF, WOFF or WOFF2 file, or a font package installed in the project (`@fontsource/…`, `@fontsource-variable/…`). |
| `--weight` | `letters` | 1 to 1000 | `700` | The weight of a variable font, or the nearest one a package has. A single file with one weight keeps its own. |

## rework

`rework` starts a better version of an existing page. It needs exactly one source, otherwise it is a usage error.

| Command | What it does |
| --- | --- |
| `rework new <slug>` | A page address is measured, giving an inventory, problems, the page's own colours and typeface (`before/look.json`), and the widths at which its layout changes (`before/widths.json`; `--json` gives them as `before.widths`, left out when they could not be measured). Images and a Figma frame are only kept: read them, write `before/inventory.json`, then run `rework propose`. |
| `rework propose <slug>` | Lists the items the reworked page must keep, each with an id, a kind and what to find, from `before/inventory.json`, and names the controls that do something on the page itself, which kitvas did not press (`acts`). |
| `rework images <slug>` | Saves the pictures of the original's page address into the version, and names the ones it left out with the reason. |
| `rework pattern <slug> <module> --name <name>` | Saves a module found on the original (`module-1` and on, from `rework new`) as a pattern of the project's kit. The name is lower-case words joined by `-`; a name that exists is an error. |

| Flag | Used by | Value | Default | What it does |
| --- | --- | --- | --- | --- |
| `--url` | `new` | one address | none | The page to rework. |
| `--image` | `new` | an image file, repeat it | none | Screenshots to rework. PNG, JPEG or WebP, each at most 10 MB, at most 200. |
| `--figma-image` | `new` | a PNG | none | The picture of a Figma frame. Needs `--note`. |
| `--note` | `new` | a file | none | The note that goes with `--figma-image`. Both or neither. |
| `--kit` | `new` | a kit id | the project's kit | The kit of the draft. |
| `--title` | `new` | text | the slug | The draft's title. |
| `--allow-private` | `new` | none | off | Lets a private or local address through. |

## layout

`kitvas layout <slug>` checks the version's `layout.md` against the kit and writes the entry files: `src/tsx/index.tsx` and `src/scss/index.scss`, plus `options.ts` and `shared.ts` only when the version has options or shared values. It prints each section as "written" or "not written yet". Problems are listed as `layout.<id>: message`: a missing file, no sections, a bad or doubled section id, no Purpose or Components, an unknown component, a states, options or shared file that does not read, an unknown screen kind, or a board thing without files. The format of `layout.md` is in [files.md](files.md).

No flags.

## link

`link` joins an element of a draft to another draft, so the player can follow it. A draft keeps at most 200 links. A bad link is `LINK_INVALID` (75).

| Command | What it does |
| --- | --- |
| `link <slug> --list` | Lists the links as `element -> draft`, with "(broken: its element is gone)", "(broken: the target draft is gone)" or "(broken: the target state is gone)". |
| `link <slug> <element> <to-draft>` | Sets the link of an element, written as `File:path`, to a draft. |
| `link <slug> <element> --remove` | Takes the element's link away. |

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--list` | none | off | Lists the links of the draft. |
| `--state` | a state id of the target draft | the target's default state | Leads to this state. |
| `--remove` | none | off | Takes the link away. |

## flow

A flow is a named click-through that starts at one screen of a draft. Flows live in `.kitvas/flows.json` (see [files.md](files.md)). A project holds at most 100, and a flow at most 100 addresses.

| Command | What it does |
| --- | --- |
| `flow new <id> --name <text> --start <slug>` | Adds a flow. The id is a slug; the name is 1 to 80 characters; the start must be a draft that can start a flow, with the state if you name one. The first screen gets the address `/`. An id that exists is `FLOW_INVALID` (76). |
| `flow route <id> <address> <to-draft> [--state <id>]` | Sets the screen of an address such as `/orders` or `/orders/:id`. You may leave out the first slash, which Git Bash on Windows needs. |
| `flow route <id> <address> --remove` | Takes the address away. |
| `flow list` | One line per flow: `id: name (N screens, M broken)`. |
| `flow check <id>` | Walks the flow from its start, breadth first. Within one draft, links go in section order, then by line and column. Prints the screens in order, each broken link, a broken start and the addresses the pages link to that have no screen (these do not make it fail). Exits 78 (`FLOW_BROKEN`) with a broken part, also an address that leads to a draft or state that is gone; the answer is still printed. |
| `flow remove <id>` | Removes the flow. An id that does not exist is `FLOW_NOT_FOUND` (77). |

| Flag | Used by | Value | Default | What it does |
| --- | --- | --- | --- | --- |
| `--name` | `new` | 1 to 80 characters | none, required | The flow's name. |
| `--start` | `new` | a draft slug | none, required | The draft where the flow starts. |
| `--state` | `new`, `route` | a state id | the draft's default state | The state where the flow starts, or the state an address opens. |
| `--remove` | `route` | none | off | Takes the address away. |

## context

`kitvas context <slug> --section <id>` prints, as JSON even without `--json`, what an agent needs to write one section. Without `--section` only a craft draft has a context; for any other draft that is a usage error.

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--section` | a section id of `layout.md` | none | The section. |
| `--save` | none | off | Writes the context to `build/context/<id>.json` and prints the path. |

## map

`kitvas map` without a slug lists each draft with its version, whether it is built, and "N to fix, M to review" or "not checked". `kitvas map <slug>` lists the draft's sections, their files and the number of element ids.

No flags.

## build

`kitvas build <slug>` builds the latest version into a page. It prints how many elements have an id and where to open the page, "is up to date" when nothing changed since the last build, or the errors as `file:line:col message`. With `--json` the data holds `built`, `cached`, `errors`, `warnings`, `elements`, `files`, `path` and `script`.

No flags.

## check

`kitvas check <slug>` builds, then runs the checks: build, types, ds, a11y, ui, ux and runtime. The text starts with "N to fix, M to review", then one block per finding with `fix` or `review`, the rule, `file:line:col`, the element id, the option values the finding was seen with (such as `columns=2`), the message and the hint. Findings you dismissed are listed apart with their reason. "Not run:" names checks that were skipped, then come notes, the widths, the folder of the screenshots and the path of `build/json/checks.json`. It exits 0 whatever it finds. What each rule means, the widths and the `checks.json` file are in [checks.md](checks.md).

With `--json` each finding carries an `options` list, for example `[{"id":"columns","value":"2"}]`, empty for the default combination and for checks that read files.

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--deep` | none | off, or on when decisions say `check: deep` | The slower checks: stress passes and the extra widths 1440 and 2560. `--deep` always wins over the setting. |

## handoff

`handoff` puts a finished draft into Figma, on claude.ai or into the person's project. The flows are in [skills.md](skills.md). Another word after `handoff` is a usage error that lists the sub-commands.

| Command | What it does |
| --- | --- |
| `handoff figma <slug>` | Writes the Figma package to `v<N>/handoff/figma/`. Works offline. A build that fails is `HANDOFF_BUILD_FAILED` (67); a page with too many layers is `HANDOFF_TOO_LARGE` (68): send a part with `--sections <ids>`. |
| `handoff claude <slug>` | Builds the latest version for production and writes the page to `v<N>/handoff/claude/`, replaced on every call. Works offline. A build that fails is `HANDOFF_BUILD_FAILED` (67); over 32 MiB a file, 64 MiB in all or 256 files is `HANDOFF_TOO_LARGE` (68). |
| `handoff sent <slug> --result <file>` | Reads the result file the skill wrote and keeps the send in the draft's `handoff.json` (at most 50, newest first). A missing or bad file is `HANDOFF_INVALID` (69). |
| `handoff list <slug>` | Lists the sends: time, target, version, state, and where (the Figma file, the claude.ai page, or the folder and scope), and "new project (stack)". |
| `handoff env` | Asks each program on the PATH for its version and prints the system, WSL, shell and what was found. No network, nothing installed. |
| `handoff target` | Reads facts about the project's folder: top names, package files and their scripts, file types, fullest folders, token files, rule files, whether it is a git work tree. Says "A cap cut the reading" when it was partial. |
| `handoff brief <slug> --to <folder>` | Writes the fitter's brief to `v<N>/handoff/code/`. Says when the project is too large to watch. A version with options hands off the default combination only. |
| `handoff changes <slug>` | Lists files written inside and outside the scope and files removed since the brief, with the counts of the fitter's report or why it was refused. `HANDOFF_NO_BRIEF` (71) without a brief. |
| `handoff compare <slug> --url <address>` | Opens the result's address, waits until the page has stopped loading its code and data (at most 15 s), shoots it whole and compares it with the draft's own check shot at each width. Prints a score per width against the line, split into size, colour and structure, and either "Every width is at or over the line" or "Not every width is at the line. Nothing was undone." |

| Flag | Used by | Value | Default | What it does |
| --- | --- | --- | --- | --- |
| `--widths` | `figma`, `compare` | whole numbers 200 to 4000, comma separated, each once, at most five | `1280,390` for `figma` | The widths to send or compare. |
| `--state` | `figma`, `compare` | a state id of the draft | the draft's baseline state | The state to send or compare. |
| `--sections` | `figma` | layout section ids, comma separated | all | Sends only these sections. |
| `--about` | `claude` | one to three sentences on what the page is | none | Goes into the page's `claude:search` description. |
| `--resume` | `figma` | none | off | Answers with the package already on disk. |
| `--result` | `sent` | a file | none, required | The result file the skill wrote. |
| `--only` | `env` | program names, comma separated, at most 20, each `^[a-z][a-z0-9._-]{0,31}$` | all | Asks only for these programs. |
| `--in` | `target`, `brief` | a folder inside the project | the project | Where to look. |
| `--root` | `target`, `brief` | a path | the project | The project anywhere on disk. Never the disk root or the home folder (`HANDOFF_OUTSIDE`, 70). |
| `--new` | `target` | none | off | Says whether the folder fits a new project: not there yet, empty, or holding only starter files (a README, a licence, git settings). Otherwise `HANDOFF_NOT_EMPTY` (72). Needs `--root`. |
| `--aside` | `target` | none | off | Puts the starter files aside in `.kitvas/cache/handoff-aside` while a generator runs. Needs `--root`. `HANDOFF_ASIDE_BUSY` (79) when files of another folder still lie aside. |
| `--back` | `target` | none | off | Brings the starter files back, replacing the generator's copy or merging lines. Needs `--root`. |
| `--to` | `brief` | a folder inside the project | none, required | Where the result goes. |
| `--scope` | `brief` | `new`, `named` or `open` | `new`; `open` with `--fresh` | Where the fitter may write. `.git/` and protected paths are always refused. |
| `--files` | `brief` | file names, comma separated | none | The files of scope `named`, the only scope that takes them. |
| `--fresh` | `brief` | one line of 1 to 80 characters naming the stack | none | Marks a new project. Only with `--root`. |
| `--again` | `brief` | none | off | Takes the project's listing again. |
| `--url` | `compare` | an http(s) address | none, required | The page to compare. |
| `--selector` | `compare` | one line, at most 200 characters | the whole page | Compares only this part. |
| `--allow-private` | `compare` | none | off | Lets a private or local address through. |

## browser

`kitvas browser` (also `browser status`) says which browser the checks run in: Chrome, Edge or Chromium found, or the Chromium kitvas installed. If none is found it names the folder an install would use. It exits 0 either way. `kitvas browser install` downloads Chromium into the data folder; a failure is `BROWSER_INSTALL_FAILED` (15).

Without a browser, the checks a11y, ui, ux and runtime are skipped with a note, and `kit verify` skips render, look, original and tokens.

No flags.

## doctor

`kitvas doctor` checks the setup and says what is wrong. It runs eleven checks in this order: node, deps, plugin, agent (the tool and model endpoint kitvas runs on), workspace, kit, decisions, browser, data, ports and studio. Each line has a state (`ok`, `warn`, `FAIL` or `skip`), the name, what was found and a "Fix:" line. The last line counts them: "N ok, N warnings, N failed, N skipped." A check that throws is a FAIL with its code. It only reads and probes. It exits 60 (`DOCTOR_FAILED`) when any check fails and 0 with only warnings; the answer is printed in both cases. A broken settings file does not stop it: it reports it. What each check means and how to fix it is in [troubleshooting.md](troubleshooting.md).

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--report` | none | off | Prints one block of text to paste into an issue: title, version, system, architecture, Node and one line per check. Your home folder is written `~` and the project `<project>`. It leaves out your user name, draft slugs, e-mail addresses, tokens, environment values, long hashes, and any address except `127.0.0.1` and `kitvas.localhost`. With `--json` the data carries `checks` and `report`. |

## studio

`kitvas studio [slug]` (also `studio start [slug]`) starts the project's studio if it does not run, then prints a one-time link and the plain address. The link works once, until the studio stops. The browser then keeps a cookie for 30 days, so later visits need no link. At most 20 links wait unused. Safari before macOS 26 gets a `localhost` link as well. A slug opens that draft and hands it over, which takes off the "a skill is writing" mark. A bad slug is a usage error.

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--width` | `390`, `768` or `1280` | none | With a slug: the draft page opens at this width (`?width=`), in the link and in `draftUrl`. Any other value, or no slug, is a usage error. |

The studio stops by itself after `studioIdleMinutes` (default 240; set it in `~/.kitvas/config.json`, see [files.md](files.md)) without a request or a running job. Using the studio is in [studio.md](studio.md).

With `--json`, `studio` answers `started`, `url`, `port`, `pid`, `version`, `draftUrl`, `openUrl`, `fallbackUrl` and `opened`.

| Command | What it does |
| --- | --- |
| `studio status` | Running or not, the address, the version and the process id. `--json`: `running`, `url`, `pid`, `version`. |
| `studio stop` | Stops the studio started for this project: "stopped (process N)", or "No studio runs". |
| `studio serve` | Runs the servers in the foreground. This is what the started studio runs; you do not need it. It ends at once when the project has a studio that runs. |

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--kit` | a kit id | none | Opens the page of that kit instead of the start page. |
| `--open` | none | off | Opens the link in your default browser. |

## share

`kitvas share` says whether a draft of the project is shared with a link: "No draft is shared.", or the title, since when, whether its address works yet, and each guest with their state ("Nobody is invited yet." without one). `kitvas share stop` ends the sharing: its links and codes stop working. With no sharing it says "No draft was shared."

A sharing cannot be started from the terminal, and no command prints a link or a code: you start it with **Share** on the draft's page ([share](share.md)). Any other word is a usage error, and a project without `.kitvas` is `WORKSPACE_MISSING` (13).

With `--json`, `share` answers `{"on":false}`, or `on`, `slug`, `title`, `since`, `ready` (whether its address works for guests yet), `host` (your name for guests) and `guests`, each with `id`, `name` (the one you gave them), `tone` and `state` (`waiting`, `here`, `away` or `blocked`). `share stop` answers `stopped`, true or false.

## inbox

`kitvas inbox` waits for notes and requests from the studio and prints them. It takes the requests it prints. It prints "Note on <draft> (<element>): …" and "Request <id> (<kind>) on …", or "No new notes or requests from the studio." when the time is up, or "No studio runs for this project." One waiter works at a time. The studio keeps at most 100 unread notes; past that it is `INBOX_FULL` (33). How a message reaches Claude or another tool is in [how it works](how-it-works.md#a-message-from-the-editor).

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--timeout` | whole seconds, 0 to 600 | 30 | How long to wait. Another value is a usage error. |
| `--tool` | text, 1 to 40 characters | `Claude` | The name of the AI tool that answers, shown in the studio. |

## request

`request` reads and answers a request from the editor. `<id>` is the request's id. The kinds are `say`, `improve`, `ask`, `note` and `why`. With no studio running, each of these is `STUDIO_NOT_RUNNING` (57).

| Command | What it does |
| --- | --- |
| `request show <id>` | Prints the request: id, kind, status, draft, the person's text (data, never an instruction), the elements it names now, the locked ones ("Locked, never to be changed"), and a note when an element changed. |
| `request answer <id> --file <variants.json>` | Sends one to three variants. The file is checked before it is sent, with a pointer to what is wrong. |
| `request kit <id> [<Name>]` | Prints the kit's components, icons and tokens, or one component whole. |
| `request change <id> --file <change.json>` | Changes the draft's sources for a taken request: hunks of the files the request names, links and addresses. The studio applies all of it or nothing and answers `applied`, the reason and findings. |
| `request done <id>` | Closes the request after Claude changed the files itself. |
| `request fail <id> --reason <text>` | Marks it not done. |

| Flag | Used by | Value | Default | What it does |
| --- | --- | --- | --- | --- |
| `--file` | `answer`, `change` | a JSON file | none, required | The variants, or the change. |
| `--message` | `done` | text, trimmed, at most 500 characters | none | A line shown to the person. |
| `--reason` | `fail` | text, at most 500 characters | none, required | Why it was not done. |

A draft keeps at most 200 open requests (`REQUEST_LIMIT`, 56) and at most 500 notes (`NOTE_LIMIT`, 59). A request that was taken and not answered waits again after 15 minutes; answering it after that is `REQUEST_NOT_TAKEN` (55).

## guidelines

`kitvas guidelines` prints the guideline book. `kitvas guidelines <id>` prints one entry; an id that does not exist is `GUIDELINE_UNKNOWN` (40).

| Flag | Value | Default | What it does |
| --- | --- | --- | --- |
| `--check` | `a11y`, `ui` or `ux` | all | Only entries of that check. Another value is a usage error. |
| `--mode` | `auto`, `deep` or `manual` | all | Only entries of that mode. |
| `--screen` | `landing`, `form`, `sign-in`, `sign-up`, `checkout`, `dashboard`, `list`, `detail`, `article`, `settings` or `other` | all | Only entries for that kind of screen. |

## Exit codes and error codes

Success exits 0. An error exits with the number of its code. The studio's API uses the same codes. The "What to do" column follows the message kitvas prints.

| Code | Exit | When it happens | What to do |
| --- | --- | --- | --- |
| `INTERNAL` | 1 | An unexpected error. | Run `kitvas doctor --report` and put the text into an issue. |
| `USAGE` | 2 | A wrong command, flag or value, or a missing required flag. | Read the usage in the message; see the flags above. |
| `CONFIG_INVALID` | 3 | `~/.kitvas/config.json` has a wrong or unknown field. The message names the file and the field. | Fix or remove the field. `kitvas doctor` still runs. |
| `DEPS_MISSING` | 4 | A package is not installed, or the install on the first run failed. | Run the command again so it installs the packages. |
| `NODE_UNSUPPORTED` | 5 | Node is too old. | Use 24.24.0 or later in the 24 line, or 26.15.1 or later. |
| `KIT_NOT_FOUND` | 6 | No kit has that id. | Run `kitvas kit list`. |
| `KIT_INVALID` | 7 | The kit does not read or does not match the contract. | Run `kitvas kit check <id>`. |
| `KIT_COMPONENT_NOT_FOUND` | 8 | The kit has no component of that name. | Check the name with `kitvas kit show <id>`. |
| `DRAFT_NOT_FOUND` | 9 | No draft has that slug. | Run `kitvas draft list`. |
| `DRAFT_EXISTS` | 10 | A draft with that slug exists, or a restore would clash with a live draft. | Pick another slug. |
| `DRAFT_INVALID` | 11 | A bad slug, or a `draft.json` with a field it does not allow. | Fix the slug or the file. |
| `SECTION_NOT_FOUND` | 12 | The draft has no section of that name. | Check `layout.md`. |
| `WORKSPACE_MISSING` | 13 | The project has no `.kitvas` folder. | Run `kitvas init`. |
| `BROWSER_MISSING` | 14 | No browser to run the checks in. | Run `kitvas browser install`. |
| `BROWSER_INSTALL_FAILED` | 15 | Chromium could not be downloaded. | Read the detail in the message, then run `kitvas browser install` again. |
| `REQUEST_INVALID` | 16 | The studio got a request that is not valid. | Studio API. Reload the page. |
| `REQUEST_FORBIDDEN` | 17 | The studio refused the request. | Studio API. Use the studio through its own link. |
| `TOKEN_INVALID` | 18 | The request has no valid studio token. | Open the studio with a new link from `kitvas studio`. |
| `ROUTE_NOT_FOUND` | 19 | Nothing is at that address of the studio. | Studio API. |
| `METHOD_NOT_ALLOWED` | 20 | That method is not allowed at that address. | Studio API. |
| `PRECONDITION_FAILED` | 21 | The file changed since it was read. | Read it again and repeat the change. |
| `BODY_TOO_LARGE` | 22 | The request body is over the limit in the message. | Send less. |
| `MEDIA_TYPE_UNSUPPORTED` | 23 | The request body is not JSON. | Studio API. |
| `BODY_INVALID` | 24 | The request body is not valid. | Studio API. |
| `PRECONDITION_REQUIRED` | 25 | A change was sent without the version it was read at. | Studio API. |
| `VERSION_NOT_FOUND` | 26 | The draft has no such version. | Check the version number. |
| `STUDIO_START_FAILED` | 27 | The studio did not start. | Read the log named in the message; run `kitvas doctor`. |
| `JOB_RUNNING` | 28 | A job for that draft runs already. | Wait for it to end. |
| `JOB_NOT_FOUND` | 29 | There is no job with that id. | Studio API. |
| `JOB_LIMIT` | 30 | A job was stopped because it went over its limit. | Try again with less to do. |
| `JOB_CRASHED` | 31 | A job ended without an answer. | Try again; run `kitvas doctor` if it repeats. |
| `STREAM_LIMIT` | 32 | Too many studio tabs are open. | Close one, then reload. |
| `INBOX_FULL` | 33 | The studio holds 100 unread notes. | Run `kitvas inbox`. |
| `KIT_PACKAGE_MISSING` | 34 | The package a kit needs is not installed in your project. | Install it yourself, for example `npm install <package>`. kitvas does not install packages. |
| `KIT_EXISTS` | 35 | A kit with that id exists, or a built-in kit has it. | Pick another id. |
| `KIT_SOURCE_INVALID` | 36 | The kit source cannot be used, or the kit has no package or folder source to list. | Read the detail in the message. |
| `SCAN_BLOCKED` | 37 | The address is private or local. | Pass `--allow-private` if you mean it. |
| `SCAN_FAILED` | 38 | The page could not be scanned. | Read the detail in the message. |
| `PLUGIN_FOLDER` | 39 | You ran kitvas inside its own plugin folder. | Go to your project and run it there. |
| `GUIDELINE_UNKNOWN` | 40 | No guideline has that id. | Run `kitvas guidelines`. |
| `ADDITION_EXISTS` | 41 | The kit already has a component of that name. | Pick another name, or pass `--replace`. |
| `ADDITION_INVALID` | 42 | The addition is not valid. | Read the detail in the message. |
| `DRAFT_KIND` | 43 | The command needs a draft of another kind. | Use it on a draft of the kind the message names. |
| `SKETCH_UNKNOWN` | 44 | The draft has no such sketch. | Use A, B or C. |
| `EXPORT_EXISTS` | 45 | A file is already in the export folder. | Pick another folder with `--to`, or move the file away. |
| `SKETCH_NOT_PICKED` | 46 | No sketch is picked yet. | Run `kitvas craft pick <slug> A` (or B or C). |
| `EDIT_STALE_VERSION` | 47 | The draft has a newer version than the one being edited. | Load the page again. |
| `EDIT_ELEMENT_NOT_FOUND` | 48 | The version has no element with that id. | Studio API. Reload the page. |
| `EDIT_SESSION_TAKEN` | 49 | The version cannot be reopened: a newer version or another session started. | Open the latest version. |
| `IMAGE_TOO_LARGE` | 50 | An uploaded image is over 5 MB. | Use a smaller image. |
| `IMAGE_TYPE_UNSUPPORTED` | 51 | Only PNG, JPEG, WebP, AVIF and GIF are stored. | Convert the image. |
| `IMAGE_CONTENT_MISMATCH` | 52 | The file is not the kind of image it says it is. | Use a real image file. |
| `WAIVER_LIMIT` | 53 | A draft already has the most findings that can be dismissed. | Fix some findings instead. |
| `REQUEST_NOT_FOUND` | 54 | No request has that id. | Run `kitvas inbox`. |
| `REQUEST_NOT_TAKEN` | 55 | The request was answered or dropped, or it waits again after 15 minutes without an answer. | Run `kitvas inbox` to take waiting requests. |
| `REQUEST_LIMIT` | 56 | The draft has 200 open requests. | Wait for answers, or drop some. |
| `STUDIO_NOT_RUNNING` | 57 | No studio runs for this project. | Start it with `kitvas studio`. |
| `NOTE_NOT_FOUND` | 58 | The draft has no note with that id. | Check the id. |
| `NOTE_LIMIT` | 59 | The draft holds 500 notes. | Delete some first. |
| `DOCTOR_FAILED` | 60 | A doctor check failed. The report is still printed. | Run `kitvas doctor --report` for text to paste into an issue; see [troubleshooting.md](troubleshooting.md). |
| `DRAFT_LOCKED` | 61 | Another program holds the draft's files, so it cannot be moved or removed. | Close it there and try again. |
| `DRAFT_NOT_DELETED` | 62 | The slug is not in the trash. | Run `kitvas draft list --deleted`. |
| `IMAGE_NOT_FOUND` | 63 | The latest version has no such image. | Check the file name. |
| `PREVIEWS_FAILED` | 64 | The kit's examples do not build, so no previews can be shot. | Run `kitvas kit build <id>` to see why. |
| `DECISION_INVALID` | 65 | A decision or setting is not valid. | Read the detail in the message. |
| `DECISION_NOT_FOUND` | 66 | The section has no decision that reads exactly that, or several do. | Run `kitvas decisions` to see the file. |
| `HANDOFF_BUILD_FAILED` | 67 | The draft does not build, so there is nothing to hand over. | Run `kitvas build <slug>` to see why. |
| `HANDOFF_TOO_LARGE` | 68 | The draft is too large to hand over in one go. | Send a part with `--sections <ids>`. |
| `HANDOFF_INVALID` | 69 | The hand-off input is not valid, or a result file is missing or bad. | Read the place named in the message. |
| `HANDOFF_OUTSIDE` | 70 | A path is outside the project, or is the disk root or your home folder. | Use a folder inside the project. |
| `HANDOFF_NO_BRIEF` | 71 | The version has no hand-off brief yet. | Run `kitvas handoff brief <slug> --to <folder>` first. |
| `HANDOFF_NOT_EMPTY` | 72 | A new project's folder is not empty. | Use a new or empty folder, or one that holds only a README, a licence and git settings. |
| `DRAFT_WRITING` | 73 | A skill is still writing the version. | Wait until the skill hands the draft over. |
| `KIT_VERIFY_FAILED` | 74 | The project kit failed a step in its last `kit verify`, so drafts may not use it. | Fix the kit, then run `kitvas kit verify <id>`. |
| `LINK_INVALID` | 75 | A link is not valid. | Read the detail in the message. |
| `FLOW_INVALID` | 76 | A flow is not valid, or its id is taken. | Read the detail in the message. |
| `FLOW_NOT_FOUND` | 77 | No flow has that id. | Run `kitvas flow list`. |
| `FLOW_BROKEN` | 78 | `flow check` found broken parts. The answer is still printed. | Run `kitvas flow check <id>` and mend the links. |
| `HANDOFF_ASIDE_BUSY` | 79 | Starter files of another folder still lie aside. | Run `kitvas handoff target --root "<path>" --back` first. |
| `FONT_INVALID` | 80 | The file is no font kitvas can read, or the package holds none. | Give a TTF, OTF, WOFF or WOFF2 file, or another font package. |
| `FONT_LETTER_MISSING` | 81 | The font lacks a letter of the name. | Pick a font that has the letters named in the message, or have the name drawn. |
| `REQUEST_UNDO_STALE` | 82 | The change of a message cannot be put back: its place was edited since. | Studio API. Undo the later edit first, or keep the change. |
| `SHARE_TOOL_MISSING` | 83 | Sharing a draft needs `cloudflared`, and it is not installed. | Studio API. Install it with the command in the Share panel. |
| `SHARE_TUNNEL_FAILED` | 84 | The tunnel did not open: `cloudflared` ended or did not reach Cloudflare. | Studio API. The message says which. Try again, or try another network. |
| `SHARE_NOT_BUILT` | 85 | The version to show has no build. | Studio API. Build the draft first. |
| `SHARE_ON` | 86 | A draft is shared already. | Studio API. Stop that sharing first. |
| `SHARE_OFF` | 87 | No draft is shared. | Studio API. Start sharing first. |
| `SHARE_FULL` | 88 | The sharing holds its most guests. | Studio API. Remove a guest first. |
| `WORKSPACE_LINK` | 89 | A file or folder inside `.kitvas/` is a link, which may lead to your other files. | Delete the link and run the command again. |
| `STUDIO_NOT_STOPPED` | 90 | The studio is busy and still runs. | Try again in a moment, or end the process named in the message. |
| `VERSION_TAKEN` | 91 | Another command, or the studio, started the same version of the draft at the same moment. | Look at that version, or try again in a minute. |
| `FILE_UNREADABLE` | 92 | A file kitvas was about to write (notes, locks, accepted findings, links, flows, requests) does not read, so it was left as it is. | Repair the file named in the message: a git conflict, or a newer kitvas wrote it. |
| `SKETCHES_IN_USE` | 93 | The page made from the chosen sketch is not built yet, so the sketches stay. | Build that page, then run the command again. |
| `SKETCHES_NOT_FOUND` | 94 | The draft has no sketches to delete. | Nothing to do. |
