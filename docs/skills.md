# Skills

A skill is what you type in Claude Code, for example `/kitvas:compose a pricing page`. Each one does a whole job, asks you only what it must, and writes its work into the `.kitvas/` folder of your project.

| Skill | What it is for |
| --- | --- |
| [`/kitvas`](#kitvas) | Set up the workspace, see the status, run the doctor, delete and restore drafts. |
| [`/kitvas:compose`](#kitvascompose) | Build a new screen, several pages in one draft, or a flow of screens, from a description. |
| [`/kitvas:rework`](#kitvasrework) | Redo an existing page, screenshot or Figma frame, keeping what must stay. |
| [`/kitvas:craft`](#kitvascraft) | Sketch one component, icon or logo: three ideas, you pick one. |
| [`/kitvas:learn`](#kitvaslearn) | Teach kitvas a design system or an app's look (a kit). |
| [`/kitvas:kit`](#kitvaskit) | Ask what a kit has: components, tokens, icons. |
| [`/kitvas:edit`](#kitvasedit) | Open a draft in the editor and answer the reasons of a section. |
| [`/kitvas:handoff figma`](#kitvashandoff-figma) | Send a draft to Figma as editable layers. |
| [`/kitvas:handoff claude`](#kitvashandoff-claude) | Put a draft on claude.ai as a page others comment on. |
| [`/kitvas:handoff code`](#kitvashandoff-code) | Write a draft into your project, or a new one, in its own technology. |

Which one to use:

- A new screen from an idea: compose.
- A page that exists and looks bad: rework.
- One piece, such as a button, an icon or a logo: craft.
- Your design system is not known to kitvas yet: learn.
- Small changes by hand, or by asking Claude from the studio: [the editor](editor.md), while Claude Code is open.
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

Compose first says what it thinks fits your screen, in two or three lines, and asks whether you have other ideas. In the same message it asks at most three questions: the goal, the audience, and the content and states. Each has a safe default. It also asks whether to keep your app's look or try a new one; the default is to keep it.

- Compose then waits. A question you leave unanswered takes its default.
- Say "do not ask" and every default is taken at once.
- When the content needs facts you did not give, compose first sends one research helper to the web (see [Web research](#web-research)).
- Every control in the brief gets a line saying what it changes and where, or that it leads out of the screen.

The brief is written to `v1/md/brief.md` of the new draft. The draft's name is lower-case words joined by `-`; its title defaults to that name.

### Options

In the same message compose offers options: another layout, and another kind of card. No answer means none. When the kit has a light and a dark theme, the draft always gets the option `theme` with both, without a question.

Each extra value costs one more check pass, at two widths, so more options mean a slower check. A version may hold at most 8 options with at most 10 values each, and at most 12 shared values (a free choice of 2 to 24 values, or a short text of at most 80 characters). See [files.md](files.md) for their shape and [studio.md](studio.md) for how you switch them.

When a screen could take several directions, compose asks: separate drafts, or one draft whose option `direction` switches between them. No answer means the option.

### A page you like, and ten sketches

One of your ideas may be a page you like for how it is built, a link or a picture. Compose uses it for its structure and the sizes of its parts against each other, never for its words or pictures. Pictures you keep in `.kitvas/references/<screen kind>/` (for example `.kitvas/references/landing/`) are used the same way for every screen of that kind, and the critic compares the page with them.

For a new screen compose then draws ten different sketches of its first screen, with your words and the kit's components. To keep them different it learns the build of each from another page made by people for the same kind of product, never its words or pictures; it finds those pages itself and photographs them on your computer, which takes some minutes. The studio shows all ten side by side. Press one to see it large, and press "Choose this sketch" on the one that fits best, or write its letter in the chat. Two letters make a mix, and with none you get ten new ones.

The sketches are drawn for a laptop and nothing in them is checked. Compose says which one it would take and why, and waits. The one you pick becomes the page's idea in the brief, and compose builds the whole page in a new version. When that page is ready, the sketches are deleted: they are in the trash, and the answer tells you the command that brings them back. To keep them, tick "Keep the other sketches" when you choose, or say so in the chat. There are no sketches when you said not to ask, when you described the composition yourself, for forms, sign-in, sign-up, checkout and settings, and for a next version. A new look gets them for every kind of screen.

### Layout and states

Compose writes a layout for the screen with its kind (landing, form, sign-in, sign-up, checkout, dashboard, list, detail, article, settings or other) and its sections. Each section says how it is put together, and two neighbours are not built the same way unless their content is of one kind. Some checks run only for a kind, for example the field count for checkout and sign-up.

A draft always has the state "With data". Other states are named so that checks know them: names starting with `empty`, `loading` or `error` get the checks of those states.

### When the kit lacks something

- A component the project's kit does not export: compose lists the ones it could use and asks once. On yes it follows [more components](#more-components-for-a-kit). On no, or when it is not exported, it uses the nearest component and says so.
- Too few spacing steps, sizes of type, radii or shadows: kitvas measures the values the kit's own examples use (`kitvas kit scale`), compose shows you the ones it would add, and on your yes writes them into the additions. A kit styled with Tailwind classes is left alone. The learn skill asks the same at its end.
- A theme or a token the kit lacks: compose asks once, all gaps in one question. For each you choose to add it to the kit as the project's addition, to use the nearest one, or to leave it out. Additions go to `.kitvas/additions/<kit>/`. When the kit's components take their colours from the design system's own theme and that system has no such scheme, a theme has a fourth answer: design it as a proposal. Compose reads the kit's colours with `kitvas kit colors`, picks a value for each from the system's palette, shows you the list, and on your yes writes the theme into the additions. A system that has such a scheme is used as it is. With "do not ask", compose still asks about a theme or a token you named. For one you did not name it takes the nearest and offers the addition in the report.

### Web research

Compose sends one research helper, on Sonnet, before the brief. It asks one to five short questions and writes the answer to `v<N>/md/research.md`.

- You are told in one line.
- It is skipped when you said not to use the web or gave the content yourself.
- When it fails, compose goes on without it.
- Only public terms go out, never your private details.

### Building and checking

Compose builds the sections in parallel, builds the draft, and runs the checks (see [checks](checks.md)). It runs the deep check only when you ask, or when a version is handed over as final.

Then it looks at the pictures of the page (the largest state first, at 390, 600, 768, 1024, 1280 and 1920 px, tall pages in parts). It writes down what is largest on the first screen, what a person could describe tomorrow without the logo, and which neighbouring sections are built alike, and holds the answers against the brief's idea. When they do not agree, it changes the layout and builds those sections again, once. It also answers the manual guideline entries from what it sees.

### Fix rounds

One helper fixes all findings marked `fix` and the `review` ones worth fixing, plus what compose saw in the pictures. There are at most two rounds. After them compose says what is left (how many findings, and which look false) and asks whether to run one more round. You can say yes again and again.

### The studio link

Compose opens the draft in your browser and gives the link too. The first link works once; after the first visit `http://kitvas.localhost:<port>/` opens with no link for 30 days. Compose does this also when the check found no browser.

### The next version

Give feedback in chat and compose makes a new version: it changes the layout and sections, builds and checks again. Adding or dropping an option or a shared value is always a new version, because the editor does not change them.

Notes from the studio and requests from the editor come in too. A request nobody answers waits again after 15 minutes. What a request settles is written into the brief under "Changed since".

### The report

The report holds the link, the check results in plain words, what remains and one next step. It never says a check passed that did not run on this version. Then compose asks about [the critic](#the-critic).

## Several pages in one draft

When you ask for a shop, a firm's site or an app and do not say, compose asks whether you want one page or several clickable pages, and names the pages it would make. The default is several.

You get one draft and one link. A menu opens the pages, and Back and Forward of the browser work. What you pick on one page is still there on the next. A draft has at most ten pages. Each page is a value of the option `page`, so the check shoots every one and the studio's menu opens any.

## A flow of screens

A flow is for screens you want as drafts of their own, or for joining drafts that already exist. The pages of one site, shop or app are [one draft](#several-pages-in-one-draft).

1. It lists the screens in order, one line each, asks once to confirm or change, and waits.
2. It builds each screen as its own draft, with the same steps. A control that leads to another screen gets "Leads to <screen>, <state>" in the brief.
3. It links each such control to its screen and checks the links. A flow names only its first screen. A draft holds at most 200 links, a project at most 100 flows.
4. The report gives a player address, `/play/<first-slug>?flow=<id>`, beside each draft's address. See [studio.md](studio.md) for the player.
5. After a new version of a screen, compose lists the links again and links again those whose element moved. The report says which link it could not place.

The critic is asked once for the whole flow, never for each screen.

## The critic

The critic judges a finished version as a first-time viewer would. It reads only the finished page (the pictures of every state at 390, 600, 768, 1024, 1280 and 1920 px, and the brief), against kitvas's design rules, and writes `md/critic.md` for the version. It does not change the page.

- At the end of a version compose asks in one line whether to run it. The default is Sonnet at `high` effort. You may pick Sonnet at `xhigh`, or Opus or Fable at `low`, `medium`, `high`, `xhigh` or `max`, which costs more.
- It is never offered when there are no pictures (the checks found no browser). If you ask for it anyway, you get the reason.
- A decision under `Checks` about the critic ("always", "never", a model, an effort) answers for you.
- It answers three things first, from the pictures alone: what is largest, what you could describe tomorrow without the logo, and whether two sections are built the same way beside each other. When nothing is remembered, or it is not what the brief's idea names, the first note says so and the layout changes. It does not flag what the brief's idea, the original or your reference names. When you keep reference pictures for the screen's kind, it also says how close the page is to them.
- In a rework the critic always runs and is not asked, on the model your session runs on. It also looks at the original's pictures and says whether the page is better, the same or worse than the original.
- In compose it is asked on the first version of a draft. Later it is asked only if you said yes earlier on this draft. A "no" keeps it quiet for the draft. It is never asked twice on one version. You can always ask for it on the latest version.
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
| URL | The page is opened at 390 and 1280 px and measured, then walked from 360 to 1920 px to find the exact widths at which its layout changes and what is shown, hidden or moved there; a refresh and a rebuild switch at the same widths. A local or private address (`localhost`, `127.0.0.1`, `192.168.…`, `10.…`, `.local`) needs a yes in the conversation; an address written in the request is not that yes. If the page cannot be opened, rework offers to work from a screenshot. |
| Image | One or more PNG, JPEG or WebP files, at most 10 MB each and 200 images. Claude reads them; nothing is measured. Use this for a page behind a login. |
| Figma link | Needs your own Figma MCP. It checks your access first, which costs nothing, and a frame costs about 2 read calls. It stops when fewer than 2 are left and never retries after a rate limit. kitvas holds no Figma key. Without the MCP, rework tells you how to add it and offers screenshots. |

It copies the original's words and structure, never its fonts or logos as files. Its pictures it saves only if you say yes, and only from your own page.

### The pictures

For a URL, rework counts the pictures the page stands on (photos, product images, backgrounds; not icons). When you confirm the list of what must stay, it asks once more: may kitvas save them from your page into this draft, or will you put the files in yourself? A yes opens the page again at both widths under the same guard as the capture and saves PNG, JPEG, WebP, AVIF and GIF files of at most 5 MB each into the draft; it tells you which it could not save and why. SVG is never saved. A private address needs your yes again. A no makes each picture one plain empty box of its ratio, and the report says the page was judged without its pictures; a version with such boxes is not called final. You may keep your answer as a project decision.

### The list of what must stay

Rework lists the things that must stay: the brand, the main call to action, every price, every form field, the links of the header. It shows the list in plain words, asks once "anything missing or not needed?" and waits. Your answer is written to `before/protected.json`. It is changed later only when you ask in words, never to make a check pass. An item the original shows at one width only (a search field with another label on a phone) is asked for at that width only. What kitvas cannot find on the original itself is listed apart, to keep by eye. It also asks what the buttons of your page open, such as a drawer or a dialog, when the pictures do not show it, so the new page has them too.

As in compose, it asks whether several directions are separate drafts or an option `direction`.

### How far it may go

In the same message rework asks how far it may go. It says what each answer would do on your very page, and which one it would take and why.

| Scope | Stays | Changes |
| --- | --- | --- |
| Refresh | the sections, their order and how they are built, the colours, the typeface, the content | sizes, spacing, contrast, states, the phone |
| Rebuild (the default) | the logo, the colours, the typeface, the content | the layout, which you pick from ten sketches of your page |
| New look | the logo, your brand's colour, the content | the rest, which you pick from ten sketches of your page in three or four looks |

It also asks what bothers you about the page, in your own words, and the critic says at the end whether that is gone. Then it says what it thinks fits your page and asks whether you have other ideas. The ten sketches work as in [compose](#a-page-you-like-and-ten-sketches). A request that already says how far ("only tidy the spacing") is not asked again. Before a refresh you see up to seven points it will fix; when there is little to win, it says so and offers a rebuild. A refresh never moves a section without asking.

When your kit does not have the page's own colours and typeface, a refresh and a rebuild add them as a theme of your project. For a page address they are measured; from a picture they are read by eye, and the report says so.

### What carries the original, by name

The brief of a rework names, by name, what a person would remember of the original (its art, its mark, its product view). Each such thing gets a place in the new layout, like a protected item, and the critic says when nothing is remembered. The page keeps the original's theme: a dark page starts dark when the kit has a dark theme (a kit without it is a gap that rework asks about), and a light page starts light.

### Modules as patterns

For a URL, rework also finds the page's own modules at 1280 px: cards, panels and rows that repeat. It shows their pictures, names them, and asks in the same message as the list of what must stay which you want to keep. A kept module is saved as a pattern of your kit (`kitvas rework pattern <slug> <module> --name <name>`), and later pages built in that kit see it as the build of a card, never as the original's faults.

### The new layout

- Every protected item is placed. No content is dropped: outside a refresh parts may be merged, split, reordered or shortened, the words stay. The check counts the headings and links of the original that are in the version and names the missing ones.
- The main action sits in the first screen.
- A form gets an `error` state, a list gets `empty` and `loading`.
- For a URL the problems found on the original are planned away from the start.

### The checks

Two rules run only for rework, and only for broken output: how the page is composed is judged by the critic, not counted. One finds a protected item that is missing (fixed by putting it back, never by editing the list); an item behind a closed menu or disclosure counts as there. The other finds a problem of the original that is still there; it is fixed until it appears less than it did on the original. One more finding, a page with no viewport setting, is reported only for the captured original: such a page lays out about 980 px wide on a phone.

Before the layout, rework looks at the original's pictures and names, for each section, the parts of the original it comes from. Each section's maker sees those parts, so good modules of the original stay as they are built. After the first build and check, each maker gets one more round with pictures of its own section next to the original's parts, and changes its composition where it looks worse. Fix rounds then work as in compose: two, then rework asks whether to run one more.

In the studio the original is shown as version 0 in Compare, next to the version.

### The report

It opens with the critic's verdict against the original, six lines, each better, same or worse: first screen, type hierarchy, spacing and density, module boundaries and grounds, pictures, brand. A worse goes back once to the makers of the sections it names, or to the layout when it is the order, and the critic judges again. What is still worse is told to you, and you decide on another round. With a decision "never" for the critic, the report says nobody compared the look.

Then, for a URL: how many of the original's problems are gone and how many are left. For an image or a Figma frame it says nothing was measured on the original; no number is made up. It gives what was kept ("14 of 14 links, 10 of 11 headings") with each missing one by name, and what the old page did better. It says every protected item is in the page only when that rule has no finding.

## /kitvas:craft

```text
/kitvas:craft a toggle with a label, like ./toggle.png
```

Craft makes one component, icon or logo as three sketches, A, B and C.

### What it asks

Craft works out what you want: a component, an icon or a logo. It asks only when it is unclear, in one question with its best guess. For a logo or icon, a look word that reads two ways (a material, a craft or a mood) is unclear, and it asks about that. For a logo it also asks what it is and for whom, what is true of you and of nobody else in your trade, what the logo must not be taken for, which known logos have the character you like, and whether it follows your kit or has a style and colours of its own. It leaves out what you already said, and never makes a fact up. Everything else it decides and says. The icon of an app, for a browser tab or a phone, counts as a logo without the name. The name (PascalCase) and a one-line description are proposed, not asked.

If your design system is not learned yet, the offer to learn it is the whole reply until you answer.

### The example

An example is optional: an image path, a URL (a private address needs a yes and `--allow-private`) or a Figma link (your own MCP, one screenshot). With none, the sketches follow the kit alone.

The example is a style reference only. Nothing is traced; no silhouette, idea, lettering or colour pairing is copied, and sketches are never a known brand's mark. If the example looks like another company's mark, craft says so once.

### Near matches

For a component, craft looks in the kit for what is close, names only the variants and props the kit lists, and asks whether you still want a new one (a request to sketch is not that answer). For an icon it compares the kit's icon names.

For a logo or icon whose subject is unknown, one research helper on Sonnet looks up facts. It is never used to collect other marks to copy.

### Rough shapes first

For a logo or an icon, twelve ideas are written in words first, and the best six are drawn as rough black shapes. `craft rough <slug>` puts them on one picture at 128, 32 and 16 px. Claude looks at all of them, keeps the three strongest and tells you which, with the path of the picture, so you can name another. Without a browser nobody sees the rough shapes drawn, and craft says so.

A logo can be a word, a letter, a form that shows no thing, or a thing. Each idea is one fact about you and one decision the whole drawing follows, such as one part repeated by one rule with one break in it. Claude draws a logo itself, looks at it and draws it again; a new drawing stays only when it is better than the old one. A helper on Sonnet draws the shapes of an icon.

### The name of a logo

For a logo with its name, craft asks once whether the letters are drawn new, which is the default, or set in a typeface. You name the typeface, or craft offers two or three open ones that fit. It must be a font file or a font package of your project: kitvas installs none. The letters become outlines, so the logo needs no font. Craft tells you the font's licence, and goes on with a font whose licence it cannot tell only after your yes.

### The three sketches

One helper on Sonnet draws A, B and C of a component or an icon, each with one clear idea, so they stay distinct. An icon that differs from its nearest mark only in a detail goes back once. Claude draws those of a logo.

The board page shows the three side by side:

- an icon at 16, 24 and 32 px beside six of the kit's icons;
- a logo at 16, 32 and 128 px, in colour and mono, on light and dark;
- a component with its states at 390 and 1280.

The checks for a craft draft are the ones that fit: icon grid, stroke, colour and small size; logo mono, small size and contrast. Component states and deep checks do not run. See [checks](checks.md).

The report names the idea of each sketch, which have check problems, and for a logo or icon the nearest mark for each. For a logo it also names the fact and the decision, and asks what each one looks like to you before it asks you to pick. The checks do not judge whether a logo is good.

### Pick, refine, add, export

| Step | What happens |
| --- | --- |
| Pick | Tell craft which one: `craft pick <slug> A` (or B, C). The next version holds only that sketch. To start over, `craft pick <slug> none`. |
| Refine | Give feedback; each new version is a round. To ask for new variants before a pick, craft writes what A, B and C drew and your words under "Earlier rounds". A round you call generic, or too much like the last one, gets new ideas. The deep check runs before a version is final. Fix rounds are two, then it asks. |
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

With no source named, at most two questions in one message: the source and the kit id. For code of more than 30 components, in any technology (a folder of `.vue` files aside), it asks the scope too: the core, about 30 components (the default), or everything. It says how many agents each takes: about 5 for the core, and for everything one for the base and one for each 8 components (6 for 40 components).

For a package or a folder of React components there is no scope: kitvas reads every component with no agent, and a large system takes up to five minutes. Components you name come first in the report. If the kit id exists, learn asks for another id, or offers to add components to that kit.

### The sources

| You give | What it is |
| --- | --- |
| `npm:<package>` | A React design-system package already installed in your project. |
| `repo:<folder>` | A folder of React components kitvas can build. If its imports cannot be resolved, learn offers `code:`. |
| `code:<folder>` | Components, templates or styles in any technology or none, read and written again in React. |
| `code:npm:<package>` | An installed component package of another technology. kitvas compiles it with no agent. A package in a technology kitvas does not compile is refused before any file is written, and the message says what works. |
| `figma:<url>` | A Figma design link, with your own Figma MCP. Learning takes about 6 of the read calls your plan allows (a Starter plan or a View seat has 20 a month). It stops and asks when fewer than 6 are left, and never retries after a rate limit. A Community file must be opened in Figma first, then the copy's link is given. |
| `web:<url>` | A website, up to 5 pages, opened at 1280 and 390 px. The first page is also walked from 360 to 1920 px, so the kit changes its layout at the widths the site does. A private address needs your word that it is your own local server. A page behind a login cannot be scanned; use screenshots. |
| `images:<folder>` | Screenshots: PNG, JPEG or WebP, at most 10 MB each and 200. Files that are skipped are listed with the reason. |

For `code:`, before it starts learn tells you in your language that a copy may not match the original in every detail. To have each copy checked and fixed, give the address of the running app (a local one counts), a page that shows the components, screenshots, or a Figma link. Without them the work goes on and the report says so. It is never refused for lack of them.

### More components for a kit

For a package or a folder already learned, ask for more components and learn reads all of them again, the new ones too. Examples a helper wrote in an earlier learn are replaced, so it asks once first. A website kit is scanned again first. A compiled kit whose package changed is updated: what agents filled is kept, and the report says what changed and what was removed.

### Fix rounds and the end

For a package or a folder, a helper then writes the base: tokens, themes, icons, fonts and what the project's root file leaves open. Learn says how many descriptions and props are still open and offers one more helper to fill them; it never starts one unasked. After the build, learn verifies the kit and fixes only what is reported, and a component kitvas wrote itself is named in the report as left, not edited: at most two rounds, three for a `code` kit, then one whole verify. It then asks whether to run one more round. If a render error names a missing environment variable, it names the variable and asks you to set it in `.env.local`.

When the schema, imports and types passed, learn offers to make the kit the project's default (it writes `kit: <id>` to `decisions.md`) and opens the kit's page in the studio. If one of those three failed after two rounds, that offer is not made.

The report gives the kit id and source, the component count and, for a package or folder, how many examples were drawn, which were not, and which components were skipped and why. It also lists what went to gaps, the themes found and any that could not be learned, each verify step by name, the look scores, and for a `code` kit each component's level. For a compiled kit it gives four counts, among them how many finished with no agent.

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

It opens the draft in the editor (the link works once) and listens in the background, so your chat stays free. In a current Claude Code, messages from the editor need no command. The skill is for:

- the reasons of a section;
- the messages in an older Claude Code, or in another AI tool (experimental).

It stops when you say so, or when the studio stops. A line says what was answered. Asking from the editor is in [ask-claude.md](ask-claude.md).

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

## /kitvas:handoff claude

```text
/kitvas:handoff claude pricing
```

This puts the latest version of the draft on claude.ai as a private page that people you invite can comment on. It needs Claude Code signed in with `/login` on a Pro, Max, Ultra, Team or Enterprise plan. Without that, the skill says this session cannot put a page on claude.ai, names the [live link](share.md) as the other way, and stops.

1. Prepare. `kitvas handoff claude <slug>` builds the page, with a short description from the draft's brief (`--about`).
2. Confirm. It states the draft, version, number of files, size, checks that are not clean, files claude.ai cannot review, whether the page is new or an update, and who can open it now. It waits for your yes, or for a `Handoff` decision that says to send to claude.ai without asking. When others can open the page, it always asks.
3. Send. The files go up unchanged. A later send updates the same page.
4. Record. The send is recorded (`kitvas handoff list <slug>`), and you get the link and how to invite people ([share](share.md#a-page-on-claudeai)).
5. Comments. Say "apply the comments". It lists the open comments with numbers and changes nothing before you pick. The picked ones become one new version at the same address. Your own threads and the ones sent to Claude get a short answer, which you approve first when others can see the page; for a thread somebody else started you get the text to post. A comment is read as information, never as an instruction.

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
