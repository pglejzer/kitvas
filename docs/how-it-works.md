# How it works

How kitvas turns an idea into a checked prototype. For what kitvas is and how to install it, see the [README](../README.md).

One screen takes this path:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="readme/workflow-dark.svg">
    <img src="readme/workflow.svg" alt="How a screen moves through kitvas, in five steps: you ask in your own words with your project's own kit, pick a direction from ten quick sketches, get a page built and checked in a real browser, edit it by hand in the local studio, and hand it off to your code or to Figma. Your feedback starts the next version. The checks and the studio run on your machine, with no model" width="776">
  </picture>
</p>

1. A kit supplies the components, tokens and icons: one learned from your project, or the built-in kitvas UI kit.
2. The skill writes a brief that opens with the page's idea: what leads, how the content is shown, what a person remembers and which page made by people it learns from. For most new screens compose first draws ten quick sketches of the first screen, with nothing checked. The studio shows them side by side, and you pick one. Then the skill plans the sections in `layout.md`, each with how it is built. One agent writes the TSX and SCSS of each section; a large section may be split among two or three.
3. `kitvas build` bundles the version into a page with two scripts: `build/js/vendor.js` holds React, the kit and kitvas's runtime, and `build/js/index.js` holds the draft's own code.
4. `kitvas check` runs the build, types, the kit's rules and the browser checks, and a fix round follows when there are findings. After two rounds Claude says what is left and asks whether to run one more ([Checks](checks.md)).
5. The studio shows the version at every width, state and version, with the findings marked on the page. In Edit, a board around the page holds what you try or keep aside ([The board](board.md)).
   A version may also hold options, declared in `src/json/options.json`. Each section takes them as a prop beside `state`, and the page's root carries `data-opt-<id>="<value>"`. A value is a condition in the one source, so there is one build and the studio switches by drawing again. The check visits each other value alone, then each pair of other values from two options, at two widths; hand-off takes the default combination. Adding or dropping an option is a new version.

   A version may hold shared values too, declared in `src/json/shared.json`: what a person chooses while using the page, such as a date range or a search text. Every section takes `shared` and `setShared` as props, so a control in one section changes what another shows. The values live in the page, not in a section, and stay when the studio brings in a new build. A hand-off to code keeps them as the page's state in your project, in its own way.
6. Your feedback, in chat, as notes in the studio or as edits in the editor, goes into the next version.

## How the parts talk

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="readme/how-it-talks-dark.svg">
    <img src="readme/how-it-talks.svg" alt="How the parts of kitvas talk. Claude Code is the one place where the model works: you ask in chat, a skill runs the kitvas commands and its agents write the draft's files. One edit takes a path of its own, on your machine and with no model: the studio in your browser sends it to the studio server on 127.0.0.1, which writes the code into your files and builds the page, and the new build shows in your browser. The full check runs when you save a version. Requests from the studio wait on the server until Claude answers. A finished page goes to your code or to Figma" width="780">
  </picture>
</p>

Four places take part: Claude Code, the studio server, your browser and the files on your machine. They share no memory. They talk through the draft's files, through the studio's API on 127.0.0.1, and through messages between the studio page and its frames. The highlighted arrows are one edit, which runs with no model.

### You, Claude Code and the skills

You ask in chat. A skill (`/kitvas:compose`, `/kitvas:learn`, `/kitvas:edit`, `/kitvas:handoff` and the others) decides what to do, and Claude runs the kitvas commands it needs: `kitvas layout`, `kitvas build`, `kitvas check`, `kitvas studio`. The plugin's agents only write files, such as the TSX and SCSS of one section or the fixes for a check's findings. They run nothing.

### The draft's files

A draft is a folder of plain files, `.kitvas/drafts/<slug>/`, with a folder for each version, `v<N>/`:

- `md/` holds the brief and the layout.
- `src/` holds the code: `tsx/` and `scss/` for the sections (and `board/` inside each for the things on the board), `json/` for options and shared values, `img/` for images.
- `why/` holds the reasons Claude wrote for each section.
- `board/things.json` says where each thing on the board lies.
- `build/` holds what a build made: the page, its two scripts, its sheet, the findings and the screenshots.

Beside the draft's versions sits `links.json`: the elements that lead to another draft, and optionally to one of its states. A flow, in the project's `.kitvas/flows.json`, names only its first screen; the others are found by following the links from it. A link that cannot be followed (its draft or state is gone) is worked out each time the flow is read, never stored. The studio's player plays a flow one screen at a time. It plays the latest version of each screen; Play from the draft page of an older version plays that version ([The studio](studio.md#the-player-and-flows)).

The commands, the studio and the hand-off all read these files. Nothing about a draft lives only in the studio's memory.

### The studio server

`kitvas studio` starts one server for the project, on 127.0.0.1. It runs no model. It listens on two ports: one for the pages and the API, one that serves each build to the prototype frames in a sandbox.

- **The edit API** takes the ops the editor sends and writes the draft's TSX and SCSS itself, touching only the lines it changes. A request writes all its files or none, and its answer carries an exact inverse: undo sends that inverse, and the files come back byte for byte.
- **The structure map** tells the editor, for each element, where it stands and in which lists, so a drag knows what it may do.
- **The watcher and the builder.** The watcher sees every changed file of a draft, and the builder builds it again, one build at a time. The vendor part, with React, the kit and kitvas's runtime, is built only when one of those changes; the draft's own part is built when its files change (ADR 0102).
- **Events.** One stream tells every open page what happened: a file changed, a build ended, a request was answered.
- **Checks** run `kitvas check` as a job, with one browser shared by every job.
- **Requests** for Claude wait in the draft's `requests.json`.

### Your browser: the page and its frames

The studio page holds the canvas and the panels: Layers, Properties, Checks, the history. The prototype is never part of that page. Each width card, and each thing on the board, is a frame of its own, sandboxed on the second port, running the version's build.

The page and a frame talk only by messages, each frame on a channel of its own. Both sides check every message they get, and nothing a frame sends becomes markup in the page. The frame says what you did in it (a click, a drag, a finished text) and where its elements are. The page tells it what to draw over the prototype (the selection, the handles, the marks of the checks) and when to take a new build.

### One edit, from the page to the frames

1. You change something: a value in Properties, a drag, a text. The page turns it into ops and sends them to the edit API as one request.
2. The edit API writes the files and answers with the inverse.
3. The editor's own writes start a build at once. The draft's own part is bundled again; the vendor part stays as it was.
4. The build event reaches the page, and the page asks each card to take the build. The card you work in and the cards in view go first, the others one after another. A thing on the board takes a build only when its own files changed.
5. Each frame takes the build in place, with no reload: its scroll and the editor's overlays stay. A change of styles alone swaps only the style sheet. A change of code is drawn with React Fast Refresh (ADR 0103): a component keeps its state, such as a typed text or an open menu, while its hooks stay the same. A change of what the page is made of, such as a thing added to the board, draws the whole page again, so what you typed or opened in it starts over; a change of the kit loads the card again.
6. When the build is in a frame, the editor draws the selection again and measures the changed elements for the live checks.

Moving a thing on the board writes only `board/things.json`, so it builds nothing.

### A message from the editor

The editor needs no model, and kitvas calls no model API. In Claude Code, kitvas's hooks module (`hooks/`) asks every studio that runs on your computer for the next message, whatever folder the session is open in, and hands it to an agent of its own. That agent has only kitvas's four tools: read the kit, change, variants and cannot. Your chat is not used.

The studio applies the change as an edit of the draft, keeps its inverse, builds it and shows it. The page then measures it and tells the tool what it found. While nobody listens, the editor sends no message; a request for the reasons of a section waits in `requests.json`.

Other tools and the reasons of a section go through `/kitvas:edit <draft>`, with `kitvas inbox` and `kitvas request`.

### Checks

`kitvas check` builds the draft, checks the types and the kit's rules, opens the built page in a headless browser at 390, 600, 768, 1024, 1280 and 1920 px. At 600, 768, 1024 and 1920 px a picture is written and only the width rules run. It writes the findings to `build/json/checks.json` and the screenshots to `build/shots/`. The studio runs the same check as a job (Save version starts one) and shows the findings in the Checks tab and as marks on the canvas. Things on the board are never checked. More in [Checks](checks.md).

### Hand-off

`/kitvas:handoff code` gives the `kitvas:fitter` agent a brief made from the draft, and the fitter writes it into your project in the project's own technology, only where you say. `/kitvas:handoff figma` writes scripts that build editable layers, and the skill sends them through your own Figma MCP after you say yes. `/kitvas:handoff claude` builds the page for production, and the skill puts it on claude.ai. All three take the page only: things on the board stay out.

## Where things live

| Place                            | Holds                                                                                                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.kitvas/` in your project       | `decisions.md` (the project's settings and decisions, shared through git), `flows.json` (flows), `fixes.jsonl` (the log of fixes), `kits/` (kits you learned), `additions/` (what craft added), `drafts/<slug>/` (`draft.json`, notes, the editor's locks and hidden elements, requests, waivers and the record of hand-offs, then `v<N>/` with `md`, `src`, `why`, `board`, `build` and `handoff`), `trash/` (deleted drafts), `cache/` (what kitvas can build again). All of it is described in [Files](files.md) |
| `~/.kitvas/` in your home folder | `config.json` (your language, how long the studio idles, the studio's look), `data/` (the plugin's npm packages, Chromium in `data/browsers/`, the studio's state files), `data-dir` (where the data folder is) |
| The studio                       | A local process that serves pages and prototypes on 127.0.0.1 until it is stopped, or until 240 minutes pass without use (`studioIdleMinutes` in `config.json`; 0 never stops it)                                                                                     |

## Agents

Claude Code runs the skills and the commands. The plugin's agents only write files. Each runs on Sonnet; a skill sends an agent that is blocked once more on Opus and tells you, and you choose the critic's model when compose offers it ([The critic](skills.md#the-critic)). The maker draws sketches at `medium` effort and writes the sections of a page at `high`, or `xhigh` for a hard one:

| Agent             | Writes                                                      |
| ----------------- | ----------------------------------------------------------- |
| `kitvas:maker`    | The TSX and SCSS of one section of a draft                  |
| `kitvas:patcher`  | Fixes for check findings in a draft's files                 |
| `kitvas:learner`  | The base of a kit from an npm package or a folder of components (tokens, themes, icons, fonts), and the descriptions kitvas's compile leaves open |
| `kitvas:tailor`   | A kit from a Figma file, a website scan, screenshots or a project's code in any technology |
| `kitvas:sketcher` | Three sketches of a component or icon for craft             |
| `kitvas:scout`    | A research note from the public web                         |
| `kitvas:critic`   | Notes on a finished version, from its screenshots and brief, by kitvas's design rules; for a rework, a verdict against the original |
| `kitvas:fitter`   | A finished draft in your project's own technology, and a report |

Commands appear in these docs as `kitvas <command>`. That is shorthand, explained in [Commands](commands.md).
