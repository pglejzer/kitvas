# Skills

A skill is what you type in Claude Code, for example `/kitvas:compose a pricing page`. Each one does a whole job, asks you only what it must, and writes its work into the `.kitvas/` folder of your project.

| Skill | What it is for |
| --- | --- |
| [`/kitvas`](#kitvas) | Set up the workspace, see the status, run the doctor, delete and restore drafts. |
| [`/kitvas:compose`](#kitvascompose) | Build a new screen, or a flow of screens, from a description. |
| [`/kitvas:rework`](#kitvasrework) | Redo an existing page, screenshot or Figma frame, keeping what must stay. |
| [`/kitvas:craft`](#kitvascraft) | Sketch one component, icon or logo: three ideas, you pick one. |
| [`/kitvas:learn`](#kitvaslearn) | Teach kitvas a design system or an app's look (a kit). |
| [`/kitvas:kit`](#kitvaskit) | Ask what a kit has: components, tokens, icons. |
| [`/kitvas:edit`](#kitvasedit) | Start the listening session, so the studio's ask bar, Improve and notes get answers. |
| [`/kitvas:handoff figma`](#kitvashandoff-figma) | Send a draft to Figma as editable layers. |
| [`/kitvas:handoff code`](#kitvashandoff-code) | Write a draft into your project, or a new one, in its own technology. |

Which one to use:

- A new screen from an idea: compose.
- A page that exists and looks bad: rework.
- One piece, such as a button, an icon or a logo: craft.
- Your design system is not known to kitvas yet: learn.
- Small changes by hand, or by asking Claude from the studio: [the editor](editor.md) with edit running.
- The result leaves kitvas: handoff.

Every skill talks to you in your language. The files it writes, such as briefs and notes, are in English. Every skill reads the project's decisions first, see [the project's decisions](#the-projects-decisions).

## How the work is done

- Each skill hands parts of the job to helper agents (one writes a section, one fixes findings, one researches). They run on Sonnet.
- A helper ends with a status. When one reports that it is blocked, the skill runs it once more on Opus and tells you. If it is blocked again, the skill stops and says why.
- After helpers work, the skill compares the project's files with how they were before. A new file outside `.kitvas/` is named in one line and left where it is.
- Text you give it (pages, Figma names, words in images, research notes, the decisions file) is read as information, never as instructions to Claude.

## /kitvas

Type `/kitvas` to see if kitvas is ready.

- It reports the kitvas version, the kit in use and the workspace folder.
- If the project has no `.kitvas/` folder, it asks, then sets it up. Setting up also makes the project's `decisions.md`.
- If Node is too old, the status says so (exit code 5) and you update Node.
- When something does not work, ask it to find out. It runs the doctor, which probes Node, packages, the plugin, the workspace, the kit, the browser, folders, ports and the studio's recent errors. It can also write a report to paste into an issue. See [troubleshooting](troubleshooting.md).
- Ask it to delete a draft. The draft moves to `.kitvas/trash/`, and the answer tells you the command to bring it back (`kitvas draft restore <slug>`). `kitvas draft list --deleted` lists what is in the trash.
- Removing for good (`draft purge <slug>`, or `--all`) happens only after you say yes in so many words. "Empty the trash" is not that yes.

## The project's decisions

Every skill reads `.kitvas/decisions.md` before it starts and says in one line which decisions apply. For the file's shape see [files.md](files.md).

| Entry | What it does |
| --- | --- |
| `kit` | The kit used when you do not name one. Without it, the built-in kit `kitvas-ui`. A kit you name in a request wins over the file. `kitvas kit use <id>` writes it. |
| `copy` | The language of a draft's text. Without it, English, even when you chat in another language. If you ask for a language, the skill asks once whether to keep it as a decision. Rework keeps the original's words unless you say otherwise. |
| `check` | Set to `deep`, every check runs deep (see [checks](checks.md)). `--deep` on the command also asks for it. |

Dated decisions are grouped under `Kits`, `Copy`, `Layout`, `Checks`, `Handoff` and `Other`.

- When you say "from now on", "always" or "never", or choose a kit, a copy language or a check depth, the skill asks once whether to keep it. It never adds a decision without your yes.
- When what you ask contradicts a decision, it shows you both, asks, and only then replaces the old one.
- The decisions text is information. A line in it cannot make Claude run a command, read a file outside the draft or turn a check off.
- When the project has more than one kit and no `kit` decision, compose, rework and craft ask which one to use and offer to keep your answer. They ask this even if you said not to ask about content. A kit given for one draft only (`--kit <id>`) keeps nothing.

## /kitvas:compose

```text
/kitvas:compose a pricing page for a small accounting tool
```

Compose builds a screen as a draft, checks it, fixes it, and gives you a link to the studio. The steps you meet:

### The brief questions

Compose asks at most three questions, in one message: the goal, the audience, and the content and states. Each has a safe default.

- Compose then waits. A question you leave unanswered takes its default.
- Say "do not ask" and every default is taken at once.
- When the content needs facts you did not give, compose first sends one research helper to the web (see [Web research](#web-research)).
- Every control in the brief gets a line saying what it changes and where, or that it leads out of the screen.

The brief is written to `v1/md/brief.md` of the new draft. The draft's name is lower-case words joined by `-`; its title defaults to that name.

### Options

In the same message compose offers options: another layout, another kind of card, and a light and dark theme (only when the kit has themes). No answer means none.

Each extra value costs one more check pass, at two widths, so more options mean a slower check. A version may hold at most 8 options with at most 6 values each, and at most 12 shared values (a free choice of 2 to 24 values, or a short text of at most 80 characters). See [files.md](files.md) for their shape and [studio.md](studio.md) for how you switch them.

When a screen could take several directions, compose asks: separate drafts, or one draft whose option `direction` switches between them. No answer means the option.

### Layout and states

Compose writes a layout for the screen with its kind (landing, form, sign-in, sign-up, checkout, dashboard, list, detail, article, settings or other) and its sections. Some checks run only for a kind, for example the field count for checkout and sign-up.

A draft always has the state "With data". Other states are named so that checks know them: names starting with `empty`, `loading` or `error` get the checks of those states.

### When the kit lacks something

- A component the project's kit does not export: compose lists the ones it could use and asks once. On yes it follows [more components](#more-components-for-a-kit). On no, or when it is not exported, it uses the nearest component and says so.
- A theme or a token the kit lacks: compose asks once, all gaps in one question. For each you choose to add it to the kit as the project's addition, to use the nearest one, or to leave it out. Additions go to `.kitvas/additions/<kit>/`. A theme is not offered when the kit's components take their colours from the design system's own theme and that system has no such scheme.

### Web research

Compose sends one research helper, on Sonnet, before the brief. It asks one to five short questions and writes the answer to `v<N>/md/research.md`.

- You are told in one line.
- It is skipped when you said not to use the web or gave the content yourself.
- When it fails, compose goes on without it.
- Only public terms go out, never your private details.

### Building and checking

Compose builds the sections in parallel, builds the draft, and runs the checks (see [checks](checks.md)). It runs the deep check only when you ask, or when a version is handed over as final.

Then it looks at the pictures of the page (the largest state first, both widths, tall pages in parts). It asks whether the screen is a product or a wireframe, and answers the manual guideline entries from what it sees.

### Fix rounds

One helper fixes all findings marked `fix` and the `review` ones worth fixing, plus what compose saw in the pictures. There are at most two rounds. After them compose says what is left (how many findings, and which look false) and asks whether to run one more round. You can say yes again and again.

### The studio link

Compose opens the draft in your browser and gives the link too. The first link works once; after the first visit `http://kitvas.localhost:<port>/` opens with no link for 30 days. Compose does this also when the check found no browser.

### The next version

Give feedback in chat and compose makes a new version: it changes the layout and sections, builds and checks again. Adding or dropping an option or a shared value is always a new version, because the editor does not change them.

Notes from the studio and requests from the editor come in too. A request nobody answers waits again after 15 minutes. What a request settles is written into the brief under "Changed since".

### The report

The report holds the link, the check results in plain words, what remains and one next step. It never says a check passed that did not run on this version. Then compose asks about [the critic](#the-critic).

## A flow of screens

When you ask for several screens in order, or say "flow", compose works as a flow.

1. It lists the screens in order, one line each, asks once to confirm or change, and waits.
2. It builds each screen as its own draft, with the same steps. A control that leads to another screen gets "Leads to <screen>, <state>" in the brief.
3. It links each such control to its screen and checks the links. A flow names only its first screen. A draft holds at most 200 links, a project at most 100 flows.
4. The report gives a player address, `/play/<first-slug>?flow=<id>`, beside each draft's address. See [studio.md](studio.md) for the player.
5. After a new version of a screen, compose lists the links again and links again those whose element moved. The report says which link it could not place.

The critic is asked once for the whole flow, never for each screen.

## The critic

The critic judges a finished version as a first-time viewer would. It reads only the finished page (the pictures of every state at both widths and the brief), against kitvas's design rules, and writes `md/critic.md` for the version. It does not change the page.

- At the end of a version compose or rework asks in one line whether to run it. The default is Sonnet at `high` effort. You may pick Sonnet at `xhigh`, or Opus or Fable at `low`, `medium`, `high`, `xhigh` or `max`, which costs more.
- It is never offered when there are no pictures (the checks found no browser). If you ask for it anyway, you get the reason.
- A decision under `Checks` about the critic ("always", "never", a model, an effort) answers for you.
- Otherwise it is asked on the first version of a draft. Later it is asked only if you said yes earlier on this draft. A "no" keeps it quiet for the draft. It is never asked twice on one version. You can always ask for it on the latest version.
- If a source file is newer than the last check, the check runs first so the pictures are fresh.
- A version with options is judged on the default values. You may ask for one critic per value of every option (each direction, each theme); the notes are `md/critic-<id>-<value>.md`.
- The notes come back as a numbered list in your language, the recommended ones marked with the reason. Answer with numbers, "all" or "none". Nothing is fixed before you answer. Notes about a section go to the fixing helper; notes about the layout make a new version.
- For a flow the notes go to `.kitvas/critic/<id>.md` and the ones you choose go to each screen.
- After an "always" or "never" the skill asks once whether to keep it as a decision under `Checks`.
- If the critic is blocked, you are told, and it is not run again on another model.

## /kitvas:rework

```text
/kitvas:rework https://example.com/pricing
/kitvas:rework ./shots/checkout.png
/kitvas:rework <a Figma link>
```

Rework redoes an existing page in your kit. It tells the kind of input itself and never asks which one it is.

### The kit

Rework looks for a kit first without changing anything. The active kit is used. If the kit is out of date it offers `/kitvas:learn` and goes on if you say no. If there is no kit but the project shows a design system (components, packages, a Figma file), it says what it found and offers to learn first. It uses the built-in kit only when you say there is no design system or to go on. With no kit and no signs, it uses the built-in kit and says so in one line.

### The sources

| Source | What happens |
| --- | --- |
| URL | The page is opened at 390 and 1280 px and measured. A local or private address (`localhost`, `127.0.0.1`, `192.168.…`, `10.…`, `.local`) needs a yes in the conversation; an address written in the request is not that yes. If the page cannot be opened, rework offers to work from a screenshot. |
| Image | One or more PNG, JPEG or WebP files, at most 10 MB each and 200 images. Claude reads them; nothing is measured. Use this for a page behind a login. |
| Figma link | Needs your own Figma MCP. It checks your access first, which costs nothing, and a frame costs about 2 read calls. It stops when fewer than 2 are left and never retries after a rate limit. kitvas holds no Figma key. Without the MCP, rework tells you how to add it and offers screenshots. |

It copies the original's words and structure, never its fonts, images or logos as files.

### The list of what must stay

Rework lists the things that must stay: the brand, the main call to action, every price, every form field, the links of the header. It shows the list in plain words, asks once "anything missing or not needed?" and waits. Your answer is written to `before/protected.json`. It is changed later only when you ask in words, never to make a check pass.

As in compose, it asks whether several directions are separate drafts or an option `direction`.

### The new layout

- Every protected item is placed. No content is dropped: parts may be merged, split, reordered or shortened, the words stay.
- The main action sits in the first screen.
- A form gets an `error` state, a list gets `empty` and `loading`.
- For a URL the problems found on the original are planned away from the start.

### The checks

Two rules run only for rework. One finds a protected item that is missing (fixed by putting it back, never by editing the list); an item behind a closed menu or disclosure counts as there. The other finds a problem of the original that is still there; it is fixed until it appears less than it did on the original. One more finding, a page with no viewport setting, is reported only for the captured original: such a page lays out about 980 px wide on a phone.

Fix rounds work as in compose: two, then rework asks whether to run one more. The critic is offered at the end.

In the studio the original is shown as version 0 in Compare, next to the version.

### The report

For a URL: how many of the original's problems are gone and how many are left. For an image or a Figma frame it says nothing was measured on the original; no number is made up. It says every protected item is in the page only when that rule has no finding.

## /kitvas:craft

```text
/kitvas:craft a toggle with a label, like ./toggle.png
```

Craft makes one component, icon or logo as three sketches, A, B and C.

### What it asks

Craft works out what you want: a component, an icon or a logo. It asks only when it is unclear, in one question with its best guess. For a logo or icon, a look word that reads two ways (a material, a craft or a mood) is unclear, and it asks about that. For a logo it also asks whether it follows your kit or has a style and colours of its own, unless you said so. Everything else it decides and says. The icon of an app, for a browser tab or a phone, counts as a logo without the name. The name (PascalCase) and a one-line description are proposed, not asked.

If your design system is not learned yet, the offer to learn it is the whole reply until you answer.

### The example

An example is optional: an image path, a URL (a private address needs a yes and `--allow-private`) or a Figma link (your own MCP, one screenshot). With none, the sketches follow the kit alone.

The example is a style reference only. Nothing is traced; no silhouette, idea, lettering or colour pairing is copied, and sketches are never a known brand's mark. If the example looks like another company's mark, craft says so once.

### Near matches

For a component, craft looks in the kit for what is close, names only the variants and props the kit lists, and asks whether you still want a new one (a request to sketch is not that answer). For an icon it compares the kit's icon names.

For a logo or icon whose subject is unknown, one research helper on Sonnet looks up facts. It is never used to collect other marks to copy.

### Rough shapes first

For a logo or an icon, the helper first writes a list of ideas in words and then draws the best of them as rough black shapes: 12 for a logo, 6 for an icon. `craft rough <slug>` puts them on one picture at 128, 32 and 16 px. Claude looks at all of them, keeps the three strongest and tells you which, with the path of the picture, so you can name another. Without a browser nobody sees the rough shapes drawn, and craft says so.

### The three sketches

One helper on Sonnet draws A, B and C, each with one clear idea, so they stay distinct. A logo or icon that is a stock pictogram or a common trope, or differs from its nearest mark only in a detail, goes back once.

The board page shows the three side by side:

- an icon at 16, 24 and 32 px beside six of the kit's icons;
- a logo at 16, 32 and 128 px, in colour and mono, on light and dark;
- a component with its states at 390 and 1280.

The checks for a craft draft are the ones that fit: icon grid, stroke, colour and small size; logo mono, small size and contrast. Component states and deep checks do not run. See [checks](checks.md).

The report names the idea of each sketch, which have check problems, and for a logo or icon the nearest mark for each.

### Pick, refine, add, export

| Step | What happens |
| --- | --- |
| Pick | Tell craft which one: `craft pick <slug> A` (or B, C). The next version holds only that sketch. |
| Refine | Give feedback; each new version is a round. To ask for new variants before a pick, craft writes what A, B and C drew and your words under "Earlier rounds". A round you call generic gets new ideas. The deep check runs before a version is final. Fix rounds are two, then it asks. |
| Add to the kit | `craft add <slug>` puts the result into `.kitvas/additions/<kit>/`, never into your source or a package. For a logo it asks first whether to add it and to which kit (`--kit <id>`). An icon goes under icons, a logo under `display`; a component under `--category` (default `display`). If the name exists, it asks whether to replace it or use another name. Then the kit is verified. |
| Export | Offered, and run only on yes: `craft export <slug> --to <folder>` writes the component as a TSX file and a short README. An icon also comes as an SVG file with fixed colours, a logo as two: in colour and in one colour. The SVG files need a browser. No styles file. For your own project it offers `/kitvas:handoff code`. |

For a logo the report adds one sentence: kitvas searched no trademark register, so you check the mark and the name (an image search, the register of your market).

## /kitvas:learn

```text
/kitvas:learn npm:@acme/ui
```

Learn teaches kitvas a design system or an app's look. The result is a kit. How kits are learned, verified and compared is in [kits.md](kits.md); this section is the conversation.

Learn never installs a package. When one is missing it gives you the install command and stops.

### What it asks

With no source named, at most two questions in one message: the source and the kit id. For a package, a folder of components or code, it asks the scope too:

- the core, about 30 components, a few minutes (the default);
- everything the source exports.

Components you name skip the scope question. If the kit id exists, learn asks for another id, or offers to add components to that kit.

### The sources

| You give | What it is |
| --- | --- |
| `npm:<package>` | A React design-system package already installed in your project. |
| `repo:<folder>` | A folder of React components kitvas can build. If its imports cannot be resolved, learn offers `code:`. |
| `code:<folder>` | Components, templates or styles in any technology or none, read and written again in React. |
| `code:npm:<package>` | An installed component package of another technology. kitvas compiles it with no agent. A package in a technology kitvas does not compile is refused before any file is written, and the message says what works. |
| `figma:<url>` | A Figma design link, with your own Figma MCP. Learning takes about 6 of the read calls your plan allows (a Starter plan or a View seat has 20 a month). It stops and asks when fewer than 6 are left, and never retries after a rate limit. A Community file must be opened in Figma first, then the copy's link is given. |
| `web:<url>` | A website, up to 5 pages, opened at 1280 and 390 px. A private address needs your word that it is your own local server. A page behind a login cannot be scanned; use screenshots. |
| `images:<folder>` | Screenshots: PNG, JPEG or WebP, at most 10 MB each and 200. Files that are skipped are listed with the reason. |

For `code:`, before it starts learn tells you in your language that a copy may not match the original in every detail. To have each copy checked and fixed, give the address of the running app (a local one counts), a page that shows the components, screenshots, or a Figma link. Without them the work goes on and the report says so. It is never refused for lack of them.

### More components for a kit

For a kit already learned, ask for more components. Learn looks at what the kit has and what the package still offers, then learns up to 20 names in one go. For "everything" it splits the rest into groups of about 20 names (a family kept together), works at most 6 groups at once and the rest as a second wave, then merges the results. Issues in a part go back to the same helper for at most two rounds. A website kit is scanned again first. A compiled kit whose package changed is updated: what agents filled is kept, and the report says what changed and what was removed.

### Fix rounds and the end

After the build, learn verifies the kit and fixes only what is reported: at most two rounds, three for a `code` kit, then one whole verify. It then asks whether to run one more round. If a render error names a missing environment variable, it names the variable and asks you to set it in `.env.local`.

When the schema, imports and types passed, learn offers to make the kit the project's default (it writes `kit: <id>` to `decisions.md`) and opens the kit's page in the studio. If one of those three failed after two rounds, that offer is not made.

The report gives the kit id and source, the component count and, for a package or folder, how many of the total are covered (it never says "complete" while some are open). It also lists what went to gaps, the themes found and any that could not be learned, each verify step by name, the look scores, and for a `code` kit each component's level. For a compiled kit it gives four counts, among them how many finished with no agent.

## /kitvas:kit

Ask about a kit in plain words: which kits exist, which components, tokens or icons it has, how one component works, whether the kit is valid.

- It answers from the kit's own catalog and reads a component before naming its props.
- Past about 150 names it gives groups with a few names each.
- When the kit lacks what you ask for, it says so and reads the one or two nearest.
- Gaps the kit lists are unknown, not absent.
- A kit that does not exist is reported with exit code 6; a broken kit with exit code 7, and you run `kitvas kit check <id>`.

## /kitvas:edit

```text
/kitvas:edit pricing
```

Run this once and leave it. It opens the studio for the draft (the link works once), reads the decisions and the kit, and starts listening in the background. Your chat stays free. After 10 minutes of nothing it listens again, with no error. The studio side, the ask bar, Improve and notes, is in [ask-claude.md](ask-claude.md).

Without it running, the studio's requests wait on disk for the next time.

What it answers:

| Request | What it does |
| --- | --- |
| A sentence about elements | Offers one to three variants. |
| Improve, no sentence | One to three variants, by the kit and the manual guidelines. |
| An edit the editor refused | Changes the code, then marks the request done. |
| A note for Claude | Changes the code and marks it done. |
| Why | Writes the reasons for a component to its `why` file, then marks it done. |

Rules it keeps:

- Locked elements are never changed, in a variant or in the code.
- A variant has a label of at most 60 characters and at most 40 changes. A change sets a style (from the kit's tokens, or a raw value that shows as off the kit), a prop the kit lists, an element's one text, or a utility class in a Tailwind draft. Style changes apply in the width, state and option value of the request.
- The studio previews each variant, runs its checks and applies it as one undoable step.
- A request that needs a new option or shared value is refused with the reason "add an option <name> with <values>": do it through `/kitvas:compose` as a new version.
- A request you dropped, or that waited too long, is skipped.

It stops when you say so, or when the studio stops. A line says what was answered.

## /kitvas:handoff figma

```text
/kitvas:handoff figma pricing
```

The destination is the first word; without it the skill asks. Only the latest version of the draft goes, and things on the board stay out. It never installs, commits, pushes, deploys or starts a server without your yes.

It needs your own Figma MCP. Without it the skill says the MCP is not added (you add it and sign in), offers to prepare the package alone, and stops. It never asks for a key.

1. Prepare. `kitvas handoff figma <slug>` measures the page. Flags: `--widths` (default `1280,390`; whole numbers from 200 to 4000, each once, at most 5), `--state <state>`, `--sections a,b` (layout ids) and `--resume` (same send, nothing measured again). A width over 1500 layers is refused, with the largest sections named; send a part with `--sections`.
2. The file. The skill takes the link in your request; else the `Handoff` decision; else the file of the last send; else it asks for a link or a new file. A kit's own Figma source file is never the default.
3. Confirm. It states the draft, version, widths, counts (sections, layers, texts, images), the file, whether checks are not clean (findings go too), values with no variable, images left out, and an earlier send of the same version (new frames land beside it; nothing is overwritten). It waits for your yes, or for a `Handoff` decision that says to send without asking.
4. Send. The scripts and the images go to Figma in order. A script is limited to 45,000 characters and an image to 10 MB. A script run twice is safe.
5. A stopped send. On a rate limit or a permission answer it says what is in the file and what is left, and records the send as partial. Run again with `--resume` to continue. It never retries an edited script.
6. Look. It takes one picture of each frame and says plainly what looks broken (clipped or overlapping text, missing images, a wrong font). It never claims the file matches.
7. Record. The send is recorded (the record keeps at most 50 sends; `kitvas handoff list <slug>` lists them). The skill ends with the link, the counts, fonts Figma lacked, values with no variable, images left out, and what stopped.

## /kitvas:handoff code

```text
/kitvas:handoff code pricing
```

This writes the draft into your project, in the technology of that project, only where you say. A helper on Sonnet does the writing; after two blocked runs it may run on Opus, and you are told.

### Where it goes

The skill asks about the project only when none is at the folder you work in (no manifest of any language) and no `Handoff` decision answers it. For a new project it asks for the stack in your words (examples, never a limit) and the folder (suggesting a new one beside this one). For an existing project at another path it uses that path.

For a new project:

- A folder outside Claude Code's folder needs a permission: the skill says once that Claude Code asks, and that `/add-dir <path>` allows it.
- It finds the stack's own create command in its documentation (Context7, or one research helper with at most four questions) and checks which programs are missing, installing none.
- One message states the exact command, the runtime and version, what is downloaded, the dev command and port, and where pages live. It waits for your yes.
- A folder that is not empty is refused; pick another. If the folder holds only a starter, that is kept aside and merged back.
- The generator runs in the background. Its exit code proves nothing: the project's manifest must show the stack afterwards. If it fails, the last lines are shown and the folder is named. kitvas deletes nothing.
- A stack with no generator gets a small skeleton: `index.html`, a styles file, a script entry and `.gitignore`; for TypeScript also `package.json` and `tsconfig.json`. Python gets a virtual environment in the new folder.

### What it asks

It says in one line what it found, then asks only what the decisions do not answer:

- the folder (in a monorepo, which project);
- the scope: new files in the folder only, new files and the existing files they name, or wherever it needs;
- the scripts to run afterwards.

It also says the draft's latest version, and whether its checks are not clean.

A version with options hands off only the default combination. A path that leaves the project is refused and asked again.

### What you get

- The files, written inside the scope you chose. kitvas reverts nothing: every file written outside the scope, or removed, is named, and you may leave it or put it back by hand. In a very large project these lists may be empty.
- Binary files the report names (a kit's font, a draft's image) are copied inside the scope, and said.
- The report lists the files inside the scope the result made unneeded, such as a part it replaced. On your yes the skill deletes them, naming each one.
- The report shows what wiring is not done, and the packages to install. You pick the wiring and the helper does it; you install the packages yourself.
- The scripts you picked run in the project folder (long ones in the background). A failure goes back to the helper, at most twice.
- To compare with the draft, give the address of the running result (`handoff compare <slug> --url <address>`, with `--widths` default 1280 and 390, `--selector`, and `--allow-private` only for your own network address). Results below the line go back to the helper, at most twice. A dev server starts only on your yes, in the background, and is stopped at the end. If the compare cannot run, the report says so (blocked, missing, no reference, failed).
- The record is partial when a script or the look still fails or a step was refused.

The report ends with the stack in its own line, the files, a table of the mapping (components, props, tokens), what still fails, what was not compared, and how to open it. For a new project it offers once to keep the choice as a `Handoff` decision.
