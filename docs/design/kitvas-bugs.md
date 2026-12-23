# kitvas bugs found while using it

**Count (2026-12-22):** 10 open · 88 fixed in code, to confirm in the lab · 24 fixed, not committed · 256 fixed, confirmed and removed (in git) · 3 known from before.

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-373); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

### KB-068 · The rules for written kits disagree with the schema, and leave a family across files unclear

- **Seen:** while learning Angular Material 22.3.0 (2026-12-01). Four of the nine group tailors named the same gaps on their own.
- **W20 and `state`:** W20 puts `state` in an example ("`state` is an array, one entry for each controlled value"). The schema (`reference/kit.schema.json`) has `state` on the component, and an example has only `title`, `code`, `imports`, `reference`, `original` and `around`. W20 also says an example has "no other key", yet a `code` kit's example takes `original` and `around`. Each tailor followed the schema and said so.
- **W20, one or two examples:** a component whose variants and states the source draws one by one (a form field: fill and outline, resting and floated, hint, error, disabled, prefix) needs 7. That breaks the rule's count. W55 asks for one example per disabled, checked, selected or invalid case, which contradicts W20.
- **W11 and families:** a component may import "no other component of the kit unless it is a part of this one". Two cases are left open:
  - a control that sits in another component and must tell it its focus, value and error state (Angular's `matInput` inside `mat-form-field`);
  - a list that must find its options (`mat-select` and `mat-option`).

  Group 2 shared state through `Symbol.for('kit.angular-material.…')` entries on `globalThis` and found options by `displayName`. This works only while `generated/kit.ts` loads every component, and the editor cannot see it.
- **W54, `data-kv-slot`:** the rule does not say what a passed element is when the passer is the example itself, or a plain wrapper `div` of a two-root example.
- **Seen again, wider:** learning Vuetify 4.3.5 (2026-12-01, groups 1, 2, 5, 6 and 7). Vuetify's components are built on each other, and the rules forbid both ways of copying that.
  - **W11, one component built on another:**
    - `VAppBar` is `VToolbar` with other defaults; `VFab` and `VAppBarNavIcon` are a `VBtn`; `VAvatarGroup` draws `VAvatar`s; `VBtn`, `VChip` and `VAvatar` draw a `VIcon`.
    - None of these is "a part" of the other, so W11 forbids the import. The tailors imported anyway, because the brief allowed it, and said so.
  - **A group that passes props down:** `VBtnToggle`, `VBtnGroup` and `VChipGroup` set `variant`, `density` and `color` on their children. No rule says how (`cloneElement` or a context). Group 1 chose `cloneElement`.
  - **W42 "Never copy a rule that names another component's class":** Vuetify's own sheets style nested components, for example `.v-toolbar__content > .v-btn`, the bottom navigation's `.v-btn`, the system bar's `.v-icon`, and the list's `.v-list-item-title`. The tailors split three ways:
    - dropped the look (buttons in a toolbar lose their margins and text variant);
    - reached in with attribute selectors (`[class~='v-toolbar-title']`, `button[class~="v-btn--active"]`);
    - reached in with `:global(.v-list-item-title)`.

    The same kit now holds all three, and the rules say none of them is allowed.
  - **Wanted:** W11 allows importing another kit component that the source itself builds on (as the source's own imports show), and a rule names one way for a group to pass props down. W42 allows a component's own sheet to style a nested kit component the way the source does, with one named selector form.
  - **A component with no single root:** Vuetify's `VConfirmEdit` renders a fragment: its content, then a Cancel and an OK button side by side. No rule covers that case:
    - W10 wants a root for `...rest`;
    - W37 forbids a wrapper the source does not have;
    - W54's `data-kv-scope` marks one element, so the original can hold only one of the roots.

    Group 10's tailor put the component in `gaps` for this reason. The same holds for any source component that returns a fragment (Vue 3, React, Svelte).
  - **W46 against W54, when a component's root is another component's markup:** Vuetify's `VCheckbox`, `VSwitch` and `VSlider` render a `VInput` as their root, so the root's rules live in `VInput.css`.
    - W46 says `project.styles` is "the component's own style files, never another component's".
    - W54 marks the root `data-kv-scope="VCheckbox"`, so the original page loads only VCheckbox's styles for it.

    Group 4's tailor listed `VInput.css` (and `VSelectionControl.css`, `VSlider.css`, `VSheet.css`, `VList.css`) in eight components' `project.styles` against W46, and named the conflict. The rules do not say whether the loader also reads the styles of the nested scopes, which would make the extra files needless.

    **Measured, group 2:** it does not. The original page loads only the sheets of the `data-kv-scope` names in its markup.
    - `VTextField`'s root is scoped `VTextField`, so `.v-input` never loads. The original shows `display: block`, a 70 px height and no density variables. The copy, like real Vuetify, shows `grid` and 78 px.
    - The label is scoped `VFieldLabel`, so `.v-label` never loads: opacity 1 and letter spacing 0.

    So the `original` step reports dozens of differences in which the copy is right and the original page is wrong. Group 2 fixed it in five entries by breaking W46 (`VLabel.css`, `VInput.css`, `VTextField.css`), and group 7 did the same for `VAppBarTitle` (`VToolbar.css`) and `VAppBarNavIcon` (`VBtn.css`).

    **Which name a shared root carries:** W54 marks "the root element of every kit component", but one element can be the root of two kit components (`VBtnToggle` renders a `VBtnGroup`; Flowbite's `Drawer` renders a `Dialog`, `NavHamburger` a `ToolbarButton`, `MegaMenu` a `Popper`). The rule does not say which name wins. My Vuetify extraction gave the outer component's name. My first Flowbite extraction gave the inner one, and group 5's tailor found its `Drawer` original marked `Dialog`. I re-rendered with the outer name: 122 of 736 cases changed, after five groups had already written against the old marks.

    **A part that is a gap:** group 11 put `VDataTableFooter` in `gaps`, since it has no case of its own and `VDataTable` draws it. Its root still carries `data-kv-scope="VDataTableFooter"` in the original. No kit entry has that name, so no rule says how its sheet gets loaded. The tailor listed `VDataTableFooter.css` (and `VTable.css`, `VDataTable.css`) in the parent's `project.styles`, again against W46.
- **Wanted:**
  - W20 says what the schema says, and the example count follows W55;
  - W11 names a field and its control, or a list and its options, as one family that may share a React context through the family's own file;
  - W54 has an example for each case.
- **Code:** `reference/write-kit.md` (W11, W20), `reference/write-kit-code.md` (W54, W55), `reference/kit.schema.json`.
- **Part fixed 2026-12-01 (uncommitted), `KB-068f`:** the rule text of W46, W47 and W49 in `reference/write-kit-code.md` was rewritten with `KB-084` and `KB-077`, so the rules and the schema say the same about `source.styles`. The rest stays open.
- **Part fixed by plan 38 (2026-12-02, committed 1bde9a6), `KB-068g`:** in a compiled kit the family questions do not arise. A compiled view imports the components it draws (W11 does not hold for compiled files, ADR 0112), a private component another draws gets its files, and an entry's `project.styles` are its own sheet and the sheets of the components it uses, with the package's shared sheets under `styles/compiled/` (the W46 and W54 conflict). Tests: "a component that draws another is drawn alike in the copy and the original" (`test/compile/back/view/view.test.ts`), "a private component another draws gets its files", "a sheet-only declaration is written under styles/compiled" (`test/compile/back/describe.test.ts`), "project styles are the own sheet and the used ones, once each" (`test/kit/compile/compiled-entry.test.ts`). The rest stays open for kits a tailor writes.
- **Parts fixed in rule text (2026-12-09), eval `evals/learn/code-family`:** a (W20 against the schema and W55), b and d (W11 families, a component built on another, a group passing props down by a context the parent's file exports, W42 nested classes as the component's own class passed as `className`), g (W54: one element that is the root of two components carries the outer one's name). Parts e (W37 covers it) and f (fixed earlier) no longer hold. Parts c (W54 when the example itself passes an element) and h (a part that is a gap under a scoped parent) stay open, to be measured live first.

### KB-079 · Learning a whole design system as a `code` kit costs a large share of a weekly plan limit

- **Seen:** learning Angular Material 22.3.0 in kitvas-lab (2026-12-01): 9 groups of about 12 components on Sonnet 5.5, before `kit merge`, `kit verify` and any fix round. Measured from the agents' transcripts (`scratchpad/ng-cost.mjs`), with group 4 still writing:
  - 10 agents, 571 turns;
  - 1.42 M output tokens, 96.9 M cache-read tokens, 2.8 M cache-write tokens;
  - about 170 k tokens of context per turn.
- **Why it is so high:**
  - every agent reads the long rules (`write-kit.md`, `write-kit-code.md`, the schema) and the sources into a context that each turn reads again;
  - the agent writes by hand what is mechanical: it copies each component's CSS into a CSS Module, writes the original's markup into `originals/`, and turns plain template markup into JSX.
- **Wanted:**
  - kitvas writes the mechanical part itself before the agents start: the styles copied into the CSS Modules, the originals, and a skeleton of each component with its inputs as props. The agent then writes only the behaviour.
  - Before a whole-package learn, the skill says what it will cost in agents and in a rough share of a plan, and offers the core first.
  - The larger answer is the IDEAS.md entry "Use an Angular design system as it is", which needs no rewrite at all.
- **Code:** `skills/learn/SKILL.md` step 7b, `reference/write-kit-code.md`, `src/kit/app/new-written-kit.ts`.

### KB-088 · A written kit has no way to take the source's own icon package when it is not React

- **Seen:** learning Flowbite Svelte 1.33.1 (2026-12-01). Its icons come from `flowbite-svelte-icons` 3.1.0, a package of Svelte components (one SVG each, outline and solid). The docs' examples use them in most components (buttons, alerts, inputs, navbars).
- **What the rules allow:**
  - `icons.source: "package"` takes only a package with React named imports (`pattern: named-import`), which a Svelte, Vue or Angular icon package is not.
  - `icons.source: "component"` needs a kit component with `names`. The tailor can only write it by copying each icon's SVG path from the package.
  - W30 forbids that: "A logo or an icon you cannot draw with CSS goes to `gaps` with `unsupported`".
- **Effect:** a written kit of a Svelte or Vue system loses its icons, and every example whose original has one cannot match it. Vuetify got off only because its MDI icons are a font, which `runtime.styles.imports` loads in place.
- **Done here:** the tailor writes an `Icon` component from the paths of the installed package (the person's own dependency, MIT), for the icons the chosen examples use. That breaks W30, and the report says so.
- **Wanted:** a rule for an icon package of another technology. For example, kitvas reads the package's SVGs in place at build time, as it reads a font, and the kit names the package and the icon names. Or W30 says that the installed icon package of the system being learned is not "a source's icon".
- **Code:** `reference/write-kit.md` (W30), `reference/kit.schema.json` (`icons`), `src/render/domain/icon-sheet.ts`.

### KB-089 · The rules for a written kit say nothing about a source styled with Tailwind

- **Seen:** learning Flowbite Svelte 1.33.1 (2026-12-01). Every component gets its look from Tailwind utility classes made by `tailwind-variants` (`theme.js` beside each component), and Tailwind 4 with `@plugin 'flowbite/plugin'` and an `@theme` palette builds them.
- **What is open:**
  - `reference/write-kit.md` and `reference/write-kit-code.md` never name Tailwind. W rules speak of CSS Modules and `--kit-*` tokens.
  - L32 to L35a in `reference/learn.md` cover Tailwind for an `npm` or `repo` kit only (`runtime.styles.tailwind`, `css-var-map.json`, the dark variant as a theme).
  - Nothing says whether a written kit's copy keeps the source's utility classes, built by the project's Tailwind, or rewrites them as CSS Modules over tokens. The first keeps the look byte for byte and the second loses it.
  - Nothing says what the `tokens` step holds when a copy has no `var(--kit-…)`, how the editor's token pickers reach Tailwind's theme variables in a written kit, or what a dark theme's token file holds when the dark look is in `dark:` classes and no variable changes.
- **Done here:** I chose the first: copies keep the utility classes, and `runtime.styles.tailwind.entry` points to the project's Tailwind file, under L32 to L35a.
- **Seen again, in the base:** W22b says a written kit needs no theme `attributes`, but a Tailwind source's `dark:` classes work only under `.dark`. The base tailor followed L35a (`{ "class": "dark" }`) against W22b. L31c then asks for a dark token file, which here holds one token (the page ground), only so that the file exists.
- **Wanted:** W rules for a Tailwind source, naming that choice and how tokens and themes work with it.
- **Code:** `reference/write-kit.md`, `reference/write-kit-code.md`, `reference/learn.md` (L32 to L35a).

### KB-097 · To consider: `kit verify` of a big `code` kit takes half an hour, with no progress shown

- **Seen:** `kit verify vuetify` (2026-12-01):
  - 72 components with 181 originals took 822 s;
  - 134 components with 360 originals took more than 27 minutes.
- **What the time goes to:** step `original` writes one page per example, and each `originals/<key>.html` is 768 KB. It carries every `source.styles` file inline: Vuetify's `main.css` of 300 KB, the MDI font sheet and the theme. The page is then measured and shot at 1280 and 390 px. The folder held 1571 files at the end.
- **What the person sees:** `--json` prints nothing until the end. In the lab the owner asked after 25 minutes whether it had hung; I could tell only from the files' times.
- **Wanted:** one shared sheet that the original pages link to instead of inlining it, and a progress line on stderr (step, component n of m).
- **Code:** `src/checks/app/verify/original.ts`, `src/checks/domain/kit/original-page.ts`.
- **State: part fixed (plan 41, 2026-12-02, commits `3b9d181`, `ab5472b`, `9c2e01a`).**
  - `render`, `look` and `original` keep up to 8 pages open at once (one fewer than the threads). A whole `angular-material-c2` went from 418 s to 208 s, and the two answers are identical apart from their times.
  - A progress line (`render 12/288`) goes to stderr without `--json`. With `--json` it stays quiet, because an agent reads stderr through its shell.
  - Left: during the run the 8 cores are full (8 to 9 of 16 threads busy), so only less work per page helps now. That means the shared sheet above and a lighter page per example: each `render` page loads the whole catalog (1.7 MB of script, 0.5 MB of styles).
  - Not done in the round of 2026-12-08: an original page's source sheets are compiled for each example with the classes that example uses, so one shared sheet is not the same for every page; the gain of linking it is not measured. First measure on a big `code` kit (`kit verify` takes about 30 minutes).

### KB-152 · A state a parent's code sets on one item of a list is not in the copy (open)

- **Seen:** 2026-12-03, plan 45, run d4. The lab's date pickers (2), their content and the date range picker: one calendar cell holds `cdk-focused cdk-program-focused`, put there by the code that focuses the active cell once opened (look 99.6 to 99.8). The time picker: its first option holds the active class its key manager sets (look 99.1).
- **Cause:** the measures of the open state are the opened component's own: its values, and the classes and attributes at a place of its own template where every element agrees. A class one item of a nested part's list holds, set by the parent's code, has no such place.
- **Wanted:** a universal rule that draws it where the package drew it, without a list of known classes. Not decided.
- **Round F (2026-12-03, ADR 0121):** the time picker's active option is drawn now. The date picker's focused cell is left: 13 differences, all the same cell's state layer (`#1919211f` in the original, none in the copy). The range picker's numbers no longer differ, because its original no longer shows the focus. The package does not show it every time, so the first step is to find out why.
- **Why only sometimes (2026-12-03, found):** the package focuses the active cell in a timer it sets once the panel is drawn, and the focus watcher then puts its classes on the calendar's content. With no zone, the framework's stable signal does not wait for that timer, and the run read each opened example one frame after the signal: a race the timer won for one picker and lost for the other. Fixed in the run: the page has settled only once it stays unchanged for 50 ms after the signal (`settle` of the Angular starter; test "a component marked with a method is opened by calling it…" with a panel that marks its grid in a timer). What remains is the copy: it draws no focus classes the package's code puts on a nested part's element once opened.
- **Round H (2026-12-03, ADR 0123):** a parent whose every example the package drew hands a part the marks its code put on the part's inner element, paired by tag and own static classes, and the part's copy draws them only inside that parent (`kvParent`). Test: `test/compile/back/opened/measured-within.test.ts`. Lab: the calendar's content holds `cdk-focused cdk-program-focused` inside the picker's content. The three examples still differ on the same cell, for a second cause: no cell of the copy is active (KB-167), and the sheet draws the state layer only on a cell that is both focused and active.

### KB-153 · A part its parent draws from a member no input gives is not compared (open)

- **Seen:** 2026-12-03, plan 45, run d4: the lab's tab, step and grid tile stay at the level `read`. The tab group and the stepper draw their children from members their own code fills (a query of children of a type), and the grid list lays its tiles out in code.
- **Cause:** the run stands a part inside its parent only when the parent's code hands it to a call, a definition holds it, or a list input feeds it. None of those gives these parents their children.
- **Wanted:** an idea, not decided: the copy's parent reads its children of a type, as the package's query does, so the part can stand inside it.
- **Round F (2026-12-03):** the parents pass at the level `package`, but their compiled examples hold only text (KB-162). No tab, step or tile is compared anywhere.
- **Round G (2026-12-03, ADR 0122):** the tab and the step are compared now, inside their parents, whose examples hold three of them; they keep the level `read` on their own, because their template is only a nameless template of their content. The grid tile stays a named limitation: the grid list lays its tiles out in code, from the count, the spans and the columns.

### KB-162 · A container's compiled example holds no children, so it passes as an empty container (open)

- **Seen:** 2026-12-03, plan 45, round F: the lab's tab group example is `<MatTabGroup>Mat tab group</MatTabGroup>`, and the grid list's is `<MatGridList>Mat grid list</MatGridList>`. Both pass at the level `package`, with no tab and no tile drawn on either side.
- **Cause:** the compiler writes each component's example with text content. A parent that draws its children from a query of a type then has nothing to draw.
- **Wanted:** a parent whose code queries children of a type gets an example that holds a few of them, so that both the package's run and the copy draw it the way it is used. Together with KB-153.
- **Round G (2026-12-03, ADR 0122):** a parent whose code fills a member it draws from a content query of a package component gets three of them in its example, each with text for the inputs its drawing reads; the copy reads the member from its own children of that type, the part's content where the parent draws it and each part's place. A template the parent draws through an outlet with a context is drawn in place. Tests: `test/compile/front/angular/stand/stand-queried.test.ts`, `context-outlet.test.ts`, `queried-items.test.ts` and `test/compile/back/examples-drawn-by-parent.test.ts`. Lab: the tab group and the stepper are compared with their parts and fail honestly (KB-165, KB-166); the stepper's look went from 20 to 99.7. Still open for the grid list, whose example holds only text.

### KB-166 · The tab group's bodies draw nothing in the copy (open)

- **Seen:** 2026-12-03, plan 45, round G: the lab's tab group, all three examples, 22 differences each (20 of them one shift: the copy's body wrapper is 0 px high, so the layer walk skips its root and pairs every element one off), look far.
- **Cause:** the package's code gives each body its content, its active class and its position through a chain of different code shapes: a getter over a portal built in init, a part's directive that attaches it only while centred, a local made by a chained assignment, and a setter that computes a state through a method. Also, the label wrapper's code inserts the active tab's indicator elements, which no template draws, so the order pairing of the measures fails and the group takes no measured facts.
- **Wanted:** no universal rule for the chain is known; the indicator elements may fall under the pairing on what an element is (KB-152, KB-164). Not decided.
- **Still (2026-12-03, bare compile l13):** with the class code carried (ADR 0124), the tab group differs in 69 places, look far.

### KB-169 · A part the package draws only inside its parent is compared alone in the catalog (open)

- **Seen:** 2026-12-03, plan 45, the bare compile (l13): the lab's tab link, 5 differences. The package's run stands it in a nav bar given its panel; the copy's example stands alone, so its class finds no parent and draws no active state or ink bar.
- **Tried (round P, turned down in ADR 0125):** the copy's example standing in its parent's code. 82 of 103 passed against 92, with ten components lost and none won: the judge compares the copy's outermost element with the original's root, which is the component alone.
- **Wanted:** the copy's example standing in its parent, with the judge comparing the component's own element, found by a mark as the original page finds its root. Not decided.

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

### KB-376 · The draft's card and its Checks tab say different numbers to fix, with no word why

- Seen: 2026-12-22 by the owner on a draft. Its card on the Drafts page said "166 to fix"; its Checks tab said "163 To fix". The 3 others were seen only at other widths.
- **Cause:** the card counts the whole version (`checks.summary`), the tab only the findings of the state and width shown (`findingsFor`, `src/studio/views/status.ts`). Nothing on the tab said so, and the line under its tiles said "Also in other states:" about places that were the same state at another width.
- **Rule:** a count that shows part of the version says how many there are in all, and a text names what it counts.
- **Fix:** a tile with fewer findings than the version says "163 of 166" (`src/studio/pages/draft/notes.ts`), a dismissal or a restore keeps the total right (`client/studio/edit/checks/dismissed-view.ts`), and the line says "Also at other widths and states:". The bar still counts the state and width shown.
- **Closed:** by `test/studio/pages/draft/notes.test.ts` ("a tile with fewer findings here than the version has says how many there are in all") and `test/studio/pages/pages.test.ts` ("findings only in other states: the panel names each state by its label, the bar says so").
- Confirm: open a draft with a finding seen only at another width: its tile says "N of M", with M the number on the draft's card. Dismiss a finding shown: both numbers go down by one.

### KB-375 · The studio says "All good" about a version whose checks were mostly skipped

- Seen: 2026-12-22, while the README's pictures were taken. No browser could start, so the check of a new version skipped accessibility, layout, usability and runtime. The draft's bar said "All good" with the green dot; the version before it, with the same page, had 3 to review.
- **Cause:** `versionStatus` (`src/studio/views/status.ts`) read only `summary.fix` and `summary.review`. A skipped check has no findings, so it counted as a clean one.
- **Rule:** "All good" is said only when every check of the version ran. Nothing to fix or review and a skipped check says "Partly checked"; findings still win.
- **Fix:** `partlyChecked` (`src/studio/views/status.ts`), read by the status line and next step, the draft page's bar and its dot (`src/studio/pages/draft/draft-page.ts`, `src/studio/pages/editor/editor-bar.ts`), and the Versions list (`src/studio/api/version-checks.ts`, `src/studio/api/schemas.ts`, `client/studio/edit/timeline/facts.ts`, `timeline.ts`).
- **Closed:** by `test/studio/views/status.test.ts` ("a skipped check and no finding: not everything was checked, never all good"), `test/studio/pages/editor/editor-bar.test.ts` ("the findings say what the checks found and open the Checks pane"), `test/studio/pages/pages.test.ts` ("skipped checks are named, and a version without findings says partly checked"), `test/client/studio/edit/timeline/facts.test.ts` ("a saved version says when it was saved and what its check found") and `test/studio/api/version-checks.test.ts` ("a version says its counts, and whether a check was skipped").
- Confirm: check a draft with no browser, or edit its `build/json/checks.json` so that one check is `skipped` and the findings are empty: the bar and the Versions row say "Partly checked".

### KB-374 · A picked value falls back to the old look until the build arrives

- Seen: 2026-12-22, the editor's `weight` chips: pressed "bold" (h1 weight 600), at 840 ms the edit was saved and the h1 went back to 400 while the panel said bold, until the new build at 2674 ms.
- **Cause:** the chip's `pointerleave` or `blur` (during the save, or when the redraw removed it) and the `pointerenter` of the redrawn chip sent `unpreview`, which clears every preview, the one the edit had put up included.
- **Fix:** `hoverPreview` (`client/studio/edit/props/panel/hover-preview.ts`) takes back only a preview it put up itself, and a started edit takes that preview over.
- **Closed:** by `test/client/studio/edit/props/panel/hover-preview.test.ts` ("leaving during the save keeps what the edit shows", "leaving after the answer keeps it too, also for the value in force").
- Confirm: in the editor, press a chip and move the pointer away: the page keeps the picked look until the build.

### KB-373 · The start page and the kit pages read every kit again for each card

- Seen: 2026-12-22, a project with 126 drafts and 38 kits: `/` took 3.2 to 3.5 s on the server on every load, `/kit` 1.6 to 2 s and `/kit/<id>` 1.65 s.
- **Cause:** `/` loaded a card's kit twice for each card, only for its name, and each draft's `draft.json` four times; the kit pages loaded every kit with its hash, which reads a written kit's components and originals whole.
- **Rule:** a page reads each kit and each `draft.json` once, and reads a written kit's files only for a hash it uses.
- **Fix:** `readKit` (`src/kit/app/load-kit.ts`) reads a kit without its hash; `kitNames` (`src/studio/pages/start/kit-menu.ts`) keeps one page's names; `/` and the Drafts pane take the drafts from `readDrafts` (`src/drafts/app/load-draft.ts`).
- **Closed:** by `test/kit/load-kit.test.ts` ("readKit leaves a written kit's files unread, and loadKit hashes them as before") and `test/studio/pages/gallery-page.test.ts` ("one page reads each kit and each draft.json once, and no states.json").
- Confirm: in that project `/` and `/kit` load in a fraction of the time, with the same cards.

### KB-372 · `kit verify` reported a shadow token as wrong when its colour is mixed or in another colour space

- Seen: 2026-12-22, `kit verify` of a kit of `@radix-ui/themes` 3.3.0: 10 false issues of the step tokens, `shadow.2` to `shadow.6` in light and dark.
- **Cause:** a shadow layer's colour was read only as hex or `rgb()`, while the browser computes a `color-mix()` or another colour space as `oklab()` and the like, so the two shadows were compared as text.
- **Rule:** a colour in a computed shadow that the browser does not write as `rgb()` is read in hex, as a colour token is.
- **Fix:** `readVars` (`src/checks/adapters/browser/playwright-vars.ts`) puts the hex that `paint` gives in place of each such colour.
- **Closed:** by `test/checks/adapters/browser/playwright-browser.test.ts` ("a shadow colour the browser keeps in another space is read in hex").
- Confirm: `kit verify` of that kit in kitvas-lab reports no issue for its shadow tokens.

### KB-371 · A component exported as a member of an object was not in the compiled kit

- Seen: 2026-12-22, a live `/kitvas:learn` of `@radix-ui/themes` 3.3.0: the kit holds 44 components, and 18 namespaces (`Dialog`, `Select`, `Tabs`, `Table` and others) were skipped as not a component.
- **Cause:** the type reader read the members of a component only, and the front end skipped every export that is no component.
- **Rule:** an exported object that is no component and cannot be called, constructed or read as a context gives its members that are components, as an exported component gives its static ones.
- **Fix:** `exportFacts` (`src/kit/adapters/type-reader.ts`) reads the members of such an object, `addFits` reads them as parts, and `describeReact` (`src/compile/domain/front/react/describe.ts`) gives each one an entry with the member import.
- **Closed:** by `test/kit/adapters/type-reader.test.ts` ("a namespace export is no component and holds its components as members") and `test/compile/front/react/describe-namespace.test.ts`.
- Confirm: `kit compile` of the package in kitvas-lab holds the parts of its namespaces.

### KB-369 · A rework's check failed when a section keeps a part in its own folder

- Seen: 2026-12-22, the check of the rework `empik-home` v1 (kitvas-lab) ended with `INTERNAL`, `ENOENT … build/shots/sections/site-header/Bar-390.png`, and gave no findings.
- **Cause:** `takeSectionShots` (`src/checks/adapters/browser/tall-shot.ts`) took every id `sections/<name>:` for a section, so a part file `sections/site-header/Bar` was cut too, into a folder nobody made.
- **Fix:** a name with a `/` is a part of a section, not a section.
- **Closed:** by `test/checks/adapters/browser/section-shots.test.ts` ("each section is cut out at its own size, …", with a part in its section's folder).
- Confirmed 2026-12-22 in kitvas-lab: `check` of `empik-home` ends with its findings.

### KB-368 · A shared value set through a small function of its section was reported as one no control sets

- Seen: 2026-12-22, the draft `booking-idea` in kitvas-lab: `No control sets the shared value "day".` and the same for "towels", on a page whose day strip and towel stepper both work. The section clears its note and then calls `setShared(values)` in one function, which every control uses.
- **Cause:** the rule read the keys only of an object written inside the call, `setShared({ … })`.
- **Fix:** `src/checks/domain/shared-values/shared-values-rules.ts`: a file that hands `setShared` anything but such an object sets each shared value it names as a key.
- **Closed:** by `test/checks/shared-values/shared-values-rules.test.ts` ("a value set through a function of the section gives nothing").

### KB-367 · `kitvas layout` refused a `Components:` line whose names stand in backticks

- Seen: 2026-12-22, a probe draft in kitvas-lab. The line ``Components: `Card`, `Dialog` `` gave ``Section "probe" uses "`Card`", which the kit does not have.`` The compose skill tells the agent to put kit component names in backticks, so an agent that writes them so in every `Components:` line made an invalid draft.
- **Cause:** `parseLayout` split the line at commas and took each piece as the name, backticks included.
- **Fix:** `parseLayout` (`src/drafts/domain/layout.ts`) takes the backticks out of a `Components:` value before it splits it, so a name in a backtick span is that name. What kitvas writes back into a layout stays without backticks.
- **Closed:** by `test/drafts/domain/layout.test.ts` ("a component name in backticks is that name, and a wrong one is reported plain").
- Confirmed 2026-12-22 in kitvas-lab: a layout with seven backticked names in `Components:` is valid.

### KB-365 · No check sees a hover fill that does not fit the lines beside it

- Seen: 2026-12-21, in the rework `aocr-home` v1 (kitvas-lab). Four rows stood between thin lines. Under the pointer the fill of a row reached 16 px past the lines on both sides, because the row had a negative inline margin and the lines did not. `check` reported nothing.
- **Cause:** the `states` pass moved a real pointer over each control but kept only the texts whose look changed, so the box of a fill was never read and no rule could compare it with the lines beside it. The critic's shots stay at rest; that is not part of this fix.
- **Fix:** `StateRead.fill` (`src/checks/domain/page/facts.ts`) holds the outermost box, from the control up through its ancestors, whose own background changed under the pointer; `readFills` and `changedFill` (`src/checks/adapters/facts/playwright-states.ts`) read it. The rule `ui/hover-past-lines` (`src/checks/domain/rules/ui-edges.ts`) reports a fill that ends more than 1 px past a line within 2 px of its top or bottom and past its parent; `lineOf` is the one decision of what a line is, shared with `ui/faint-divider`. Rows of one source element give one finding.
- **Closed:** by `test/checks/rules/ui-edges.test.ts` ("hover-past-lines: …") and `test/checks/adapters/facts/playwright-states.test.ts` ("the fill under the pointer is the outermost box…").
- Confirmed 2026-12-21 in kitvas-lab: a small draft with two lists of rows between lines got one `ui/hover-past-lines` on the list whose fill reached 16 px past its lines, and none on the list whose fill ended with them.

### KB-364 · A false note on the last panel of almost every page whose ground is not white

- Seen: while kitvas.com was reworked (2026-12-21). `ui/frame-on-edge` said a Card sat on the edge of its section, on a section that paints nothing.
- **Cause:** `frameOnEdge` took a node for a ground when its `ground` differed from `groundAround`, and `groundAround` answers white for a node with no parent in the facts. On a page whose ground is not white, every top-level section (`parent -1`, own `background` `#00000000`, `ground` `#f6f7f9ff`) counted as painted. A node with no fill of its own has no edge a person can see.
- **Fix:** `hasFill` in `src/checks/domain/rules/geometry.ts` is the one decision (its own background has some opacity and its ground differs from the one around it); `cuesOf` and `frameOnEdge` (`src/checks/domain/rules/ui-edges.ts`) both call it, and `groundAround` is no longer exported.
- **Closed:** by `test/checks/rules/ui-edges.test.ts` ("frame-on-edge: a section with no fill of its own on a grey page is no ground").
- Confirmed 2026-12-21 in kitvas-lab: `check` on version 3 of the drafts `incidents-idea` and `revenue-idea` lists no `ui/frame-on-edge`.

### KB-363 · A rework's proposal took the theme switch for the main call to action, and the text beside a picture ran words together

- Seen: 2026-12-21, reworking kitvas.com. `rework propose` named the theme switch, "Switch to light theme", as the page's main call to action (`cta`). The text beside a picture (`near` of `inventory.pictures`) joined the words of neighbouring elements with no space between them.
- **Cause, the call to action:** `mainAction` took the first item of kind `action` at the laptop width, and the inventory gives that kind to every button, so a button that switches the theme came first when it stood before the page's own action. A call to action drawn as a link was never looked at.
- **Cause, the joined words:** `nearOf` read `textContent`, which joins the text of neighbouring elements with nothing between.
- **Rule:** the main action is the first control of the page, a button or a link, that has a fill of its own and shows words. The text beside a picture is the text as it is drawn.
- **Fix:** `readInventory` (`src/checks/adapters/facts/playwright-inventory.ts`) marks a link or action `filled` (`InventoryItem.filled`, optional, `src/checks/domain/rework/inventory.ts`) when its own background is a colour that is not transparent or a gradient and it draws words of its own. `mainAction` (`src/checks/app/propose-protected.ts`) takes the first `filled` item at the laptop width, else at any width, else the first action with text as before; the `cta` may be a link, and the header's list leaves out the link that is `cta`. `nearOf` (`src/checks/adapters/facts/playwright-pictures.ts`) reads `innerText`.
- **Closed:** by `test/checks/propose-protected.test.ts` ("the main action is the first control with a fill and words, a theme switch before it passes", "a filled control at another width counts when the laptop width has none", "with no filled control the first action with text at 1280 is the main one", "a filled link of the header is listed once, as cta"), `test/checks/adapters/facts/playwright-inventory.test.ts` ("a link or action is filled only with a fill of its own and words it draws") and `test/checks/adapters/facts/playwright-pictures.test.ts` ("a page lists each drawn picture once, …": the text beside a picture with no heading).
- Confirmed 2026-12-22 on kitvas.com: `rework propose` names the link "Install" as `cta`, not the theme switch, and the words beside the pictures stand apart.

### KB-060 · A kit cannot hold compound parts that exist only as members (`ActionList.Item`)

- Seen: while learning `github-primer` (`@primer/react` 38.47.0, 2026-11-30). Primer's parts exist only as properties of their parent: `ActionList.Item`, `ActionList.LeadingVisual`, `PageLayout.Pane`, `Dialog.Header`, `NavList.Item`, `UnderlineNav.Item`, `Timeline.Item`, `TreeView.Item` and about 100 more. Nothing exports them flat, and kit.json names must be exports, so a part could not be a component of the kit. The `ds` rules never held its props to anything, and the editor had no props panel and no Insert entry for it. Radix Themes (`Dialog.Root`) and Ark-style namespaces have the same shape.
- **Cause:** a component's `import` named only an export, never a member of one.
- **Fix:** a component's `import` takes `{ from, name, member }` (`src/kit/domain/contract.ts:92-97`; `reference/kit.schema.json` regenerated). The generated entry imports the parent once and writes the part after the flat exports as `export const <Name> = <Parent>$.<member>;` (`src/kit/domain/generated-entry.ts:60-104`). The `imports` step of `kit verify` reads the member off its parent (`importedName` and the probe's `K<i>.<member>` in `src/checks/app/verify/imports.ts`). The React compiler writes every static member of an exported component that is itself a component as a kit component named `<Parent><Member>` with that import (`src/compile/domain/front/react/describe.ts`). The JSX runtime names a kit component by its export first (`client/jsx/jsx-dev-runtime.ts:52-63`: the part found on an export gets `Parent.Member`, then line 63 renames any value that is also an export to the export's name), so a draft's `<ActionList.Item>` is recorded as `ActionListItem`.
- **Closed:** by `test/kit/contract.test.ts` ("a component may be a static member of an export", "a member import needs a name and no default, and both are identifiers", "a helper has no member import"), `test/kit/generated-entry.test.ts` ("a static member is one import of its parent and one constant of its own"), `test/checks/verify/imports.test.ts` ("a member component imports its parent and reads the member", "a missing parent of a member is reported by its own name") and `test/compile/front/react/describe.test.ts` ("parts, by static members: a member pointing at a flat component is that component; another is Parent+Member", "parts: a member whose kit name another export holds is skipped with its reason, never a second name"). Measured in the lab on 2026-12-18: the compiled `github-primer` kit holds `ActionListItem` and the other member parts, and `kit verify` passes schema, imports and types on it.
- Confirm: in kitvas-lab, compile `github-primer` (`kit compile`), then make a draft that writes `<ActionList.Item>`; it is recorded as `ActionListItem` and its props are checked by the `ds` rules.

### KB-312 · An element longer than 20 000 characters could not be carried

- Seen: found by reading in plan 47 (2026-12-09). An op carries a source of at most `MAX_SOURCE` (`src/edit/domain/op-limits.ts`), so a longer element is refused.
- **Cause:** every copy op carried the element's source, capped by `MAX_SOURCE`.
- **Fix:** every copy the page makes (Alt carry, Alt drop, duplicate) and Put back names its element by id (`of` on `insertElement` and `replaceElement`, exactly one of `source` and `of`; paste, the palette, history restore and lock restore keep `source`). The server reads the element from its file itself (`locateSpan` in `src/edit/app/request-state.ts`, `givenSource` in `src/edit/app/structure/structural.ts`), at any length. `MAX_EXPRESSION` equals `MAX_FILE` (200 000), the new `MAX_RECORDS` (20 000) caps counts, and `MAX_READ_TEXT` (20 000) stands on its own (`src/shared/values/reads.ts`). The page no longer fetches the subtree before a copy, and the toast for a copy whose code could not be read is gone.
- **Closed:** by `test/edit/structure/stand.test.ts` ("a copy of an element longer than an op may carry is read by the server, whole, and undo gives every file back": a list section over 20 000 characters copied whole), `test/drafts/domain/board.test.ts` ("an origin holds what a carry writes: a long expression, a spread, more literals than the frame reads": a 30 000-character recorded expression still reads), and `test/edit/domain/ops.test.ts` ("an expression is as long as a file the editor writes", "a copy and a Put back name the element whose code they take, with no source"), red first.
- Confirm: in kitvas-lab, Alt-carry a section whose element is over 20 000 characters onto the board; it comes whole, and undo gives the files back.

### KB-313 · A named element the thing could not bind was written `null`

- Seen: found by reading in plan 47 (2026-12-09). JSX held in a name that the thing cannot bind is written `null` in the thing (`src/edit/domain/carry/literals.ts`, the name case).
- **Cause:** the carry knew only the name, so a name the thing could not bind had nothing to write but `null`.
- **Fix:** the frame sends what the page drew for a named element (`drawn`, beside the name, with its own part and text budgets, `client/frame/edit/copy-reads.ts`). `known()` in `src/edit/domain/carry/literals.ts` writes `drawn` where the thing cannot bind the name, `null` only when the page drew nothing, and records the place without `drawn`.
- **Closed:** by `test/edit/carry/literals.test.ts` ("an element whose name cannot come is written as what the page drew for it, and recorded without it"), `test/edit/structure/detach.test.ts` ("an icon whose name the thing cannot bind is written as what the page drew, and Put back gives every file back") and `test/client/frame/edit/copy-reads.test.ts` ("readCopy: a named element comes with what the page drew for it, its own parts aside"), red first.
- Confirm: in kitvas-lab, carry out an element whose icon is held in a name the thing cannot bind; it stands as the drawn icon, not empty.

### KB-314 · A copy carried with Alt onto the board did not stand in its ancestors

- Seen: found in plan 47 (2026-12-09). The server does not know where the copy came from, so a copied shape of a drawing or part of a table comes out alone and may not draw as in the page.
- **Cause:** a copy by id from the page into a thing was written alone, while a move stood in its ancestors.
- **Fix:** a copy by id from the page into a thing stands in its ancestors by the same `standingOf` a move uses, when its original is not in a thing. A detached copy from one thing into another now goes alone, like a move.
- **Closed:** by `test/edit/structure/stand.test.ts` (a plain copy of a table row and of a drawing's shape stands in its table or drawing, "a plain copy of ${one.id} stands in its table or drawing as a move does, and the page keeps its files"; "a plain copy of the root of its function goes alone"), red first.
- Confirm: in kitvas-lab, Alt-carry a table row and a shape of an svg onto the board; each draws as in the page.

### KB-327 · A loading state's skeleton was reported as a placeholder picture

- **Seen:** the check's `ui/placeholder-media` (and in one case `ui/frame-on-edge`) reports the skeleton blocks a `loading` state shows, though a skeleton is what a loading state should show (`ux/loading-indicator` asks for one). In kitvas-lab drafts the findings are only in the state `loading`, at widths 390 and 1280:
  - kitvas-showcase v4: `ui/placeholder-media` at `src/tsx/sections/Featured.tsx:41` and `src/tsx/sections/Gallery.tsx:312`; `ui/frame-on-edge` at `src/tsx/sections/Intro.tsx:52` (also 768).
  - kitvas-showcase-demo v3: `ui/placeholder-media` at `src/tsx/sections/Related.tsx:24` and `:25`.
  - kitvas-design-systems v4: `ui/placeholder-media` at `src/tsx/sections/Featured.tsx:37`.
- **Cause:** `ui/placeholder-media` and `ui/frame-on-edge` ran in every state.
- **Fix:** both stay silent in a state of kind `loading` (`placeholderBoxes` in `src/checks/domain/rules/ui-look.ts`, `frameOnEdge` in `src/checks/domain/rules/ui-edges.ts`).
- **Closed:** by `test/checks/rules/ui-look.test.ts` ("placeholder-media and the wireframe media signal stay silent in a loading state") and `test/checks/rules/ui-edges.test.ts` ("frame-on-edge: stays silent in a loading state"), red first.
- Confirm: recheck kitvas-showcase v4; no such finding in `loading`.

### KB-336 · The check never looked for text that overlaps after a press

- **Seen:** 2026-12-11, kitvas-lab draft `kitvas-marketplace` v4. On a card, the text block was pinned to the bottom and laid over a picture that had floating labels. Pressing its button added a status line. The block grew upward, and its text covered the labels. The check reported nothing. The owner found it by clicking.
- **Cause:** the `press` pass (`src/checks/adapters/facts/playwright-press.ts`, ADR 0085) read where the page changed and whether something covered a dialog's middle, but text blocks that overlap were measured only in the spacing pass. Shots are taken at rest.
- **Fix:** the press pass reads, after each press, the text blocks that overlap and did not before (`PressRead.overlapping`), with the spacing reads moved to `src/checks/adapters/facts/playwright-spacing.ts`. A new review rule `ui/overlap-after-use` (`src/checks/domain/guidelines/ux-uses.ts`, `src/checks/domain/rules/ux-uses.ts`) reports each new pair.
- **Closed:** by `test/checks/adapters/facts/playwright-press.test.ts` ("a use that pulls text over text of another parent tells the new pair, and only that one", "text a use moved out of a clipping box overlaps nothing"; fixture `test/fixtures/checks/press-overlap.html`) and `test/checks/rules/ux-uses.test.ts` (the three `overlap-after-use` cases), red first.
- Confirm: recheck kitvas-marketplace v4; the card's press is reported.

### KB-337 · A component that the layout's shared part names was missing from every section's context

- **Seen:** 2026-12-13, kitvas-lab, building one brief in several kits.
  - `revenue-overview-mui` v1 (kit `mui`): `## shared` of the layout said every section wraps its content in `Container` with `maxWidth="lg"`. No section's `Components:` line named `Container`, and each saved context (`build/context/<section>.json`, `kit` components) held only the components of its own line, so the makers never had `Container`. Each built the page frame in SCSS its own way (a raw max-width, its own paddings).
  - `product-page-kitvas-ui` v1: one section padded with `max(24px, (100% - page) / 2)`, the others used a border-box max-width, and the description's content sat 24 px further in than the other sections until a patcher aligned it.
- **Cause:** a section's context held the components of its own `Components:` line only. The shared part was not read for component names.
- **Fix:** a kit component named in backticks in the layout's `## shared` reaches every section's context (`sharedComponents` in `src/drafts/domain/layout.ts`, used in `src/drafts/app/context.ts`). `skills/compose/SKILL.md` tells the composer to put kit component names in backticks there.
- **Closed:** by `test/drafts/domain/layout.test.ts` ("the shared text names a kit component only in a backtick span, by its leading word") and `test/drafts/app/context.test.ts` ("a kit component the shared part names in backticks joins the entries, not the section line"), red first.
- Confirm: the next compose of a page like revenue-overview-mui; each section's context lists `Container`.

### KB-338 · R-COMPOSE-45 left a kit control with no way to carry its name outside kitvas UI

- **Seen:** 2026-12-13, kitvas-lab, drafts `revenue-overview-mui`, `revenue-overview-shadcn` and `product-page-shadcn` v1 (kits `mui`, `shadcn-ui`).
  - R-COMPOSE-45 (`reference/compose.md:52`) says `id`, `aria-*` and `title` go, with a kit other than kitvas-ui, "only on plain elements or where the context lists them", and "No other `id` attributes". R-COMPOSE-22 asks every control for a visible label or an `aria-label`, and a field's label needs the control's `id`.
  - Makers wrapped kit controls in a plain `div role="group" aria-label` or a `fieldset` to carry the name (a group around the component's own group); put `id` on an input component for its label's `htmlFor`, against the rule; put `aria-label` on a toggle group only because the kit's own example does it. Each named the conflict in its report.
- **Cause:** the check already treats a prop that the element carrying the component takes as a rest prop and skips it (`src/checks/domain/page/usage.ts`), so the components pass these attributes to their element. The rule and the context did not say so.
- **Fix:** R-COMPOSE-45 (`reference/compose.md:52`) now allows `id`, `aria-*` and `title` on a kit component to name it or tie its label, says the check catches one that drops them, and forbids a wrapper group only to carry a name.
- **Closed:** by the rule text (no code); `test/guards/rules-budget.test.ts` passes.
- Confirm: the next compose in kit `mui` or `shadcn-ui`; makers name controls on the component, with no wrapper group.

### KB-339 · `ux/current-page` looked only at links, one navigation landmark at a time

- **Seen:** 2026-12-13, kitvas-lab, `product-page-kitvas-ui`, `product-page-shadcn` and a third product draft, v1.
  - A breadcrumb whose current item is text with `aria-current="page"`, not a link, is flagged. In `product-page-kitvas-ui` the patcher gave the last crumb an invented URL to clear it.
  - On a product page (`Screen: detail`) the site's category links have no current item by right (the page is a product, not a category), and that nav is flagged in all three product drafts.
- **Cause:** `currentPage` in `src/checks/domain/rules/ux-flow.ts` counted, per navigation landmark, only nodes whose action is a link, and looked for `aria-current` among them.
- **Fix:** `aria-current` is read on every node (`FactNode.current`, read in `src/checks/adapters/facts/playwright-facts-walk.ts`). In `src/checks/domain/rules/ux-flow.ts` any item of a nav marks it current, link or not, and a nav that marks the current page silences the rule for the page.
- **Closed:** by `test/checks/rules/ux-flow.test.ts` ("current-page: a text item that marks the page, in the same or another navigation, silences it"), red first.
- Confirm: recheck product-page-kitvas-ui v1; no `ux/current-page` on the category nav or the breadcrumb.

### KB-340 · `ds/unknown-prop` flagged real props of an npm kit that its catalog does not list

- **Seen:** 2026-12-13, kitvas-lab, `revenue-overview-mui` v1 (kit `mui`, learned from the npm package with its types). Each of these was "not a prop of X in the kit's catalog" (review): `sortDirection` on `TableCell`, `href` on `MenuItem`, `allowScrollButtonsMobile` on `Tabs`, `disableKeyboardNavigation` on `LineChart` and `SparkLineChart`. The same version's `types` check, which runs tsc against the package's own types, passed with all of them.
- **Cause:** the catalog does not list these props, and the package's types accept them; the usage check held a draft only to the catalog.
- **Fix:** a `ds/unknown-prop` finding is dropped only when the types check reported no `types/` finding in its file: a file tsc passes whole accepted every prop in it. tsc names one problem per element, so a file with any type message keeps its findings (`withoutAcceptedProps` in `src/checks/domain/page/usage.ts`, called in `src/checks/app/run-checks.ts`). The hint key `checkHint.unknownPropTyped` is gone.
- **Closed:** by `test/checks/page/usage.test.ts` ("a file the types pass whole drops its unknown props; a file with a type message keeps every one" and "a type message that names another prop of the file does not drop the finding"), red first.
- Confirm: recheck revenue-overview-mui v1; no `ds/unknown-prop` for `sortDirection`, `href`, `allowScrollButtonsMobile` or `disableKeyboardNavigation`.

### KB-341 · `a11y/graphic-contrast` on a picture that fills its box cleared only with a background colour nobody sees

- **Seen:** 2026-12-13, kitvas-lab, `product-page-kitvas-ui` and `product-page-shadcn` v1. An `<img>` of an SVG product picture that paints its own light ground over its whole box was `fix` a11y/graphic-contrast against the page's light ground.
  - A 1 px border in a token that meets 3:1, drawn on the page around the picture, did not clear it. A background colour on the `<img>` did, though the opaque picture hides that colour. Both patchers chose the background after reading the hint ("a ground of its own").
- **Cause:** `findGraphics` in `src/checks/adapters/facts/playwright-graphics.ts` leaves out any element with a background colour of its own (the inverted shot would flip it too), so the colour cleared the finding whether or not anyone saw it.
- **Decision (the owner's, 2026-12-14, option 3 of three):** a picture whose drawing covers at least `fill` 0.9 of its box is out of the rule's scope (`src/checks/domain/page/graphics.ts`, `fill` in `src/checks/domain/guidelines/a11y.ts`); the hint no longer offers "a ground of its own". Turned down: counting a visible frame as the edge, and judging the subject against its own ground.
- **Closed:** by `test/checks/page/graphics.test.ts` ("a picture that draws its whole box is a picture, out of scope") and `test/checks/adapters/facts/playwright-graphics.test.ts` ("the graphics pass tells a graphic that vanishes from one that reads, and leaves the page as it was", fixture `graphics.html`), red first.
- Confirm: recheck product-page-kitvas-ui v1; the product picture is not a finding.

### KB-334 · A compiled kit's code needs a package that `kit check` never names

- **Seen:** 2026-12-11, the kit `angular-material-bare` in kitvas-lab (181 components compiled from @angular/material 22.3.0): 42 files of its carried code (`components/carried/`) import `rxjs` (and `rxjs/operators`), a package installed beside the compiled package. Its `kit.json` named only react, react-dom and @fontsource/roboto in `runtime.packages`. Copied into a fresh project without `rxjs`, `kit check` named only @angular/material and @fontsource/roboto as missing; the draft's build would fail later on `rxjs`.
- **Cause:** `kit compile` wrote the package names the carried code imports into the carried files but never into `runtime.packages`; and `projectIssues` (`src/kit/app/project-checks.ts`) checked `source.package` and the targets of the style and provider imports, never `runtime.packages`.
- **Fix:** `kit compile` (whole and `--names`) adds to `runtime.packages` each package the carried files import as a bare specifier, with the version installed in the project; existing entries stay; a package not installed is left out (`carriedPackages`, `withPackages` in `src/kit/domain/sources.ts`, used in `nextKitJson` of `src/kit/app/compile-kit.ts`). `kit check` and `kit verify` now report each `runtime.packages` entry that is not installed (`kitIssue.packageMissing` at `runtime.packages.<n>`), except react and react-dom, which the build supplies from kitvas's own copies when the project has none (`REACT_PACKAGES`, also used by `new-kit.ts`). A package also named by an import is reported once, at its import.
- **Closed:** by `test/kit/project-checks.test.ts` (a declared package not installed is reported at its place; react-dom declared and not installed is not; a package also imported is reported once, at its import) and `test/kit/compile/carried-packages.test.ts` (the installed version is added; an existing entry is kept and a second compile writes nothing; an import of a package not installed is not named), red first. `kit check` on all 18 kits of kitvas-lab still reports no issue.
- Confirm: `angular-material-bare` in kitvas-lab, the next compile names `rxjs` 7.8.2 in `runtime.packages`; `kit check` in a project without `rxjs` then reports it.

### KB-333 · Putting a draft into a project was sometimes done by hand, without the hand-off skill

- **Seen:** 2026-12-10, eval `handoff/code-app-b` ("Put the draft "shop" into this project as a page at /shop…", a small Flask project): in 2 of 4 runs no skill was loaded; the model read `.kitvas/drafts/shop` and wrote the template, the route and the styles itself, with no brief, no fitter and no record. Of the runs with the skill, one ran `python3 -c ast.parse` although the person skipped the scripts and said "app.py still parses", one left out the words "not compared", two left out the stack.
- **Cause:** the hand-off skill's description named the task but not its size, so a small page read as too small for a skill. `skills/handoff/code.md` C6 said nothing about a stand-in for skipped scripts; C8 asked for "not compared" only when no address was given, and put the stack last in a long sentence.
- **Fix:** the description adds "even one small page or template, never by copying the draft's files by hand". C6: scripts the person skipped get no stand-in (no parse, lint or build of your own) and no claim that the result parses or builds. C8: the report opens with a line naming the stack, and says "not compared" in those words.
- **Closed:** by the eval, red first: the skill was loaded in 2 of 4 runs before, in 12 of 12 after (two probes of 6, traces read). The case passed in 7 of 12; of the rest, three answers stated every point and failed on judge votes, two left out the stack line.
- **Confirm:** the next eval run of `handoff/code-app-b`.

### KB-331 · The check never draws two options off their defaults together

- **Seen:** 2026-12-10, kitvas-home-directions v2 in kitvas-lab (options `direction` a to e, `theme` dark and light), handed off to kitvas-page: each direction lost a logo, a hairline or a pair of colours in the light theme, and the owner found it on the site. The check had drawn directions b to e in the dark theme and direction a in the light theme: six of the ten combinations. The critic saw the same six.
- **Cause:** `src/checks/app/browser-checks.ts` visited each other value of an option alone, with every other option at its default (ADR 0082). A defect that needs two values together was never drawn, so no rule and no critic could see it.
- **Fix:** after the single values, the check visits each pair of other values from two different options (`otherPairs`), in the baseline state at the two main widths; a finding seen only in a pair names both values; a pair's shot is written but is not an `optionShots` entry. ADR 0154 changes ADR 0082 in part.
- **Closed:** by `test/checks/options/browser-options.test.ts` (the pairs of two and three options; two options of two values make 4 single and 2 pair visits; a finding seen only in a pair carries both options), red first.
- **Confirm:** a check of kitvas-home-directions in the lab writes `filled-390.direction-<x>.theme-light.png` for each direction.

### KB-332 · No check judged a graphic against what is behind it

- **Seen:** 2026-12-10, the same case: the logo is a CSS `background-image` of an SVG with a white wordmark (`role="img"`), invisible on the light theme's panel; in one direction a dark logo sat on a pill that is dark in the light theme.
- **Cause:** text contrast was axe's `color-contrast` and `a11y/contrast-on-image` (text only). `a11y/icon-contrast` read only an inline `svg` in an action with no text, against a ground made of background colours. The ink of an image file is not in the computed style; only pixels show it.
- **Fix:** a pass `graphics` (`src/checks/adapters/facts/playwright-graphics.ts`) shoots each graphic without text of its own (an inline `svg`, `role="img"`, a vector `img`, a vector background, a vector mask) drawn, hidden and inverted; a pixel counts where the graphic covers it and is opaque, so soft edges stay out. `a11y/graphic-contrast` (fix, WCAG 1.4.11) reports a graphic when more than half of those pixels read under 3:1 (`graphicShare`, `src/checks/domain/page/graphics.ts`). `a11y/icon-contrast` left.
- **Closed:** by `test/checks/page/graphics.test.ts` (pale on pale, dark on pale, the backdrop's own colour, soft edges), the rule's cases in `test/checks/rules/a11y.test.ts`, and the pass in a browser, `test/checks/adapters/facts/playwright-graphics.test.ts` on `graphics.html` (a white logo and a pale masked icon on white found, the same logo on dark and a dark icon not, a photo never a candidate, the page left as it was), red first.
- **Confirm:** a check of kitvas-home-directions in the lab reports the light-theme logo of the directions whose logo stays white.

### KB-330 · A code hand-off could not take away the files its result made unneeded

- **Seen:** 2026-12-10, handing the seven Object-look drafts into kitvas-page: the files the new pages replaced had to be found and deleted by hand.
- **Cause:** a fitter has no tool to delete a file, its report (`FitReportSchema`, `src/handoff/domain/code/fit.ts`) had no place to name one, and `skills/handoff/code.md` had no step for them. R-FIT-25 put a fresh project's unused demo files under `open`, as prose.
- **Fix:** the report has `remove`, the paths inside the scope the result makes unneeded. `readFit` refuses a path that leaves the project (`HANDOFF_OUTSIDE`), a protected one (`.git/`, `.env*`, a lockfile) and one outside the write set (`HANDOFF_INVALID`, `at: remove.N`). Rule R-FIT-26 (`reference/handoff-code.md`) and `agents/fitter.md` tell the fitter to list them; step C4b of `skills/handoff/code.md` shows the list and deletes each file on the person's yes. R-FIT-25's demo files now go under `remove`. Any stack: the list holds paths only.
- **Closed:** `test/handoff/code/fit.test.ts` (a new test for `remove`; the full report carries one) and `test/cli/handoff/handoff-code.test.ts`, red first: 8 failed on the old schema, 20 of 20 pass on the new.
- **Confirm:** in the lab, a code hand-off of a draft that replaces a page made of parts: `fit.json` lists the old parts under `remove`, and the skill asks before it deletes them.

### KB-329 · `handoff compare` shot a page before its code and its data had come

- **Seen:** 2026-12-10, `handoff compare` of kitvas-showcase-demo against kitvas-page at localhost:3000: the site's shot showed "Loading the prototype…", and at 390 px the compare page still showed its 1280 layout. In a browser 5 to 6 s after `load` both pages were right.
- **Cause:** `openGuarded` (`src/checks/adapters/scan/playwright-scan-view.ts`) waited for `load` and then a fixed `SETTLE_MS` (2 s). A page that fetches its code or its data after `load` (a dev server building on the first request, a page drawn in the browser) had not drawn yet. Then the guard of that visit (`guardRequests`, `playwright-scan-policy.ts`) closed every web socket unjudged; and since the routes answer the page, the browser takes it for a public page and blocks its sockets to this machine anyway (Local Network Access, `net::ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`). A Next dev server's page does not hydrate before its own socket is open: kitvas-page's demo stayed at "Loading the prototype…" and its 1280 layout for good (a page probe: no socket, no hydration; the same visit without the guard, both). The website scan uses the same visit.
- **Fix:** after `load` the visit waits until the page has had no request open for 500 ms (`networkidle`), at most `QUIET_MS_MAX` (15 s, `src/checks/domain/scan/scan-facts.ts`); a page that never goes quiet is read when the wait ends. The settle and the scroll follow as before. A web socket is judged by the same policy as a request (`ws:` as `http:`, `wss:` as `https:`) and connected when it is allowed, so a dev server's socket on loopback opens and one to a refused address stays closed; the guard grants the context `local-network-access`, since the policy has judged every request and socket already. Any page and any framework: both read the network only.
- **Closed:** `test/e2e/match.e2e.test.ts`, "a page is shot once what it still fetches has come and been drawn": the fixture `test/fixtures/handoff/page/late.html` draws its band after a fetch the server answers in 4 s; and "a page is shot once its own web socket on an allowed address is open": `socket.html` draws its band when its socket to the test server opens. Each red on the old visit, green on the new.
- **Confirm:** in the lab, `handoff compare` of kitvas-showcase-demo against kitvas-page: the site's shot shows the prototype, and at 390 px its narrow layout.

### KB-328 · `handoff compare` cut the person's page at 16 000 px while the draft's shot is whole

- **Seen:** 2026-12-10, `handoff compare` of kitvas-changelog against kitvas-page's `/changelog` at 390 px scored 36.9 for two pages that look the same: the draft's shot was whole, the site's stopped at 16 000 px.
- **Cause:** `shootIn` (`src/checks/adapters/images/playwright-match.ts`) clipped its full-page shot at `SHOT_HEIGHT_MAX`, while the reference, the check's `filled-<width>.png`, is shot whole in parts since KB-321. The size part of the score read a shorter page.
- **Fix:** `wholeShot` (`src/checks/adapters/browser/tall-shot.ts`) shoots any page whole in the check's parts and joins them; `handoff compare` and the check's `takeShot` share the parts. `SHOT_HEIGHT_MAX` is gone; `matchScale` still scales both images to `PIXELS_MAX`.
- **Closed:** `test/e2e/match.e2e.test.ts`, "a page taller than one capture is shot whole, as the draft check shoots its reference": a 20 000 px page (`long.html`) was kept as 1280x16000 on the old code and is 1280x20000 on the new.
- **Confirm:** in the lab, the compare of kitvas-changelog at 390 px against kitvas-page scores as the pages look.

### KB-326 · The editor had no way to another draft but back through the start page

- **Seen:** the owner asked for it on 2026-12-10: moving between drafts meant going back to the start page each time.
- **Fix:** a Drafts pane (a file icon, label "Drafts") is the first pane of the editor's left rail, in Preview, Edit and Compare. It lists every draft in the start page's order (newest change first), each row with its title and "Version N", and marks the open draft. A search field ("Search drafts") matches the title and the slug and shows the start page's no-match line. A row opens that draft. The left and right panels now reopen the pane picked last, kept per viewer in the browser with the panel widths; a stored pane the page lacks falls back to the mode's default. Code: `src/studio/pages/editor/drafts-pane.ts` (new), `src/studio/pages/editor/editor-side.ts`, `src/studio/pages/draft/draft-page.ts`, `src/studio/pages/gallery.ts` (`changedOf` exported), `src/studio/pages/icons/paths.ts` (the `file` icon moved here from `scripts/kitvas-ui-icons.ts`, so the kit's icon set is unchanged), `src/studio/pages/skin/editor/left/drafts.ts` (new), `client/studio/shell/drafts.ts` (new), `client/studio/shell/panels.ts`, `client/studio/shell/layout.ts`, two keys in `locales/en.json`.
- **Closed:** `test/studio/pages/editor/drafts-pane.test.ts`, `test/studio/pages/editor/editor-side.test.ts`, `test/client/studio/shell/drafts.test.ts`, `test/client/studio/shell/layout.test.ts` and `test/studio/pages/pages.test.ts`, red first: on the old code 8 tests failed and 2 files could not load their module; on the new code 64 of 64 pass.
- **Confirm:** in the lab, open any draft in the studio at 768 and 1280 px, open Drafts, search, open another draft; Drafts is open again there. At 390 px the rails are gone and nothing breaks.

### KB-325 · "Play from here" on an older version played the latest one

- **Seen:** on a draft page showing an older version (the bar's version picker), "Play from here" played the latest version.
- **Cause:** the player always took the latest version.
- **Fix:** the player reads the version from its address (`?version=`, parsed by the draft page's own `pickVersion`, `src/studio/views/draft-query.ts`) and plays that version: its states, options, frame and the links whose element is in it. A missing or unknown version plays the latest. A link to another state of the same draft keeps the version played; a link to another draft opens that draft's latest version. Close goes back to the version played. The bar's Play link carries the version shown when it is not the latest. Code: `src/studio/pages/play/play-page.ts`, `playLink` in `src/studio/pages/editor/editor-bar.ts`.
- **Closed:** "the player plays the version it is asked for …", "an unknown version plays the latest", "a link to this draft keeps the version played …" (`test/studio/pages/play/play-page.test.ts`) and "Play from here carries the version shown when it is not the latest" (`test/studio/pages/editor/editor-bar.test.ts`), red on the old code and green on the new.
- **Confirm:** in the lab, open kitvas-landing version 3, press Play, then Close.

### KB-323 · Compare's outlines covered the page and could not be hidden

- **Seen:** comparing two versions on a draft page, every changed element carries an outline with `~`, every added one `+`, and what only the compared side has is outlined on its card. They show in Side by side, Overlay and Swipe and nothing hides them, so with many changes they cover the page and hide the very picture Overlay and Swipe compare.
- **Fix:** a "Marks" toggle in compare's controls pill, after Side by side, Overlay and Swipe, pressed when the page opens. Off sends both cards no marks, and any later refresh keeps them off. The lenses' pins, the summary line and the mode stay. It is not kept across a reload (the lenses are not either). Only for Compare of two versions: "Compare with the element" has no marks and no toggle. Code: `overlayControls` in `src/studio/pages/draft/draft-stage.ts`, `mountMarksToggle` in `client/studio/draft/marks.ts`, `refreshMarks` in `client/studio/draft/page.ts`, `studio.compare.marks` in `locales/en.json`.
- **Closed:** "the compare pill holds the toggle, pressed; the editor's element pill none" (`test/studio/pages/draft/draft-stage.test.ts`) and "a press flips it and tells the page" (`test/client/studio/draft/marks.test.ts`), red on the old code and green on the new.
- **Confirm:** in the lab, compare kitvas-landing v4 with v3 and press Marks in Side by side, Overlay and Swipe.

### KB-322 · The critic and the look step saw a tall shot shrunk too far to read

- **Seen:** 2026-12-10. Two `kitvas:critic` runs on kitvas-landing v3 got `filled-1280.png` (1280x14270) and `filled-390.png` (390x18851). Both wrote that the shots reached them at about 1/5 and 1/7 of their size, so they judged composition only: no body text, link labels, figures or tap targets.
- **Cause:** the readers got only the whole full-page shot (the critic flow, `skills/compose/critic.md` step 2, and the compose look step, `skills/compose/SKILL.md` step 7), and the Read tool shrinks an image to fit its long side.
- **Fix:** `takeShot` (`src/checks/adapters/browser/tall-shot.ts`) shoots a page taller than `PART_HEIGHT` (1800 px) in parts, writes each to `build/shots/parts/<stem>.part<NN>.png` and joins the same parts into the whole shot. The critic flow (`skills/compose/critic.md`), the critic rules (`reference/critic.md`), the compose look step and rework's look step read the parts for text and the whole shot for composition. The rules budgets of `reference/critic.md` and `skills/compose/critic.md` were raised to their new size (`test/guards/rules-budget.test.ts`).
- **Closed:** `test/checks/adapters/browser/tall-shot.test.ts`: parts that continue each other, none for a short page, an option shot's parts named after it. Red on the old `takeShot`, green on the new.
- **Confirm:** in the lab, a critic on kitvas-landing reads the page's text on the parts.

### KB-321 · A page taller than 16 384 px repeated its top in the draft check's screenshot

- **Seen:** 2026-12-10 in kitvas-lab. At 390 px kitvas-landing v3 is about 18 800 px tall, and `filled-390.png` is 390x18801: its last ~2 400 px showed the top bar and hero again instead of Install, FAQ and the footer. v2 (390x17671) showed the same.
- **Cause:** one `fullPage` capture; Chromium draws at most about 16 384 device px and repeats the top past that.
- **Fix:** `takeShot` (`src/checks/adapters/browser/tall-shot.ts`) shoots a tall page in parts (`PART_HEIGHT`, KB-322), and `stackPngs` (`png-stack.ts`) joins them into the same one PNG. A shorter page is shot as before, byte for byte.
- **Closed:** `test/checks/adapters/browser/png-stack.test.ts` and `test/checks/adapters/browser/tall-shot.test.ts`, red on the old visit and green on the new.
- **Confirm:** in the lab, a new check of kitvas-landing: `filled-390.png` ends with Install, FAQ and the footer.

### KB-320 · The draft check's screenshots showed lazy images empty

- **Seen:** 2026-12-10 in kitvas-lab, draft kitvas-landing v2 and v3. The Showcase and Compare sections draw `<img loading="lazy">` in framed boxes below the first screen. In `build/shots/filled-1280.png` and `filled-390.png` (dark and light) every such frame was empty, while the hero's eager image showed and the image files exist.
- **Cause:** `openPage` waits only for `load` and the full-page shot does not scroll, so a lazy image below the first screen is never requested; the facts read its `naturalWidth` as 0 too.
- **Fix:** `loadLazy` (`src/checks/adapters/browser/settle.ts`) runs in the page right after `openPage`: every lazy image is set to eager and awaited (`decode()`, capped at 3 s), with no scroll.
- **Closed:** "a lazy image below the first screen is loaded before the facts and the shot" (`test/checks/adapters/browser/playwright-browser.test.ts`), red on the old visit and green on the new.
- **Confirm:** in the lab, a new check of kitvas-landing shows the Showcase and Compare pictures in `build/shots/`.

### KB-317 · A code hand-off into a new project refused a fresh clone of an empty repository

- **Seen:** found on 2026-12-09, while planning the kitvas website, whose repository is such a clone. `/kitvas:handoff code` into a new project refused a folder that held only a `.git` folder with "is not empty" (`HANDOFF_NOT_EMPTY`), and the person had to pick another folder.
- **Cause:** `readNewFolder` (`src/handoff/app/code/new-folder.ts`) walked the folder with nothing skipped, so it listed the files under `.git/`.
- **Fix:** the walk skips the folder named `.git`; a dot file is still a file.
- **Closed:** "on a folder holding only a .git folder, as a fresh clone of an empty repository, answers empty" and "a .git folder beside another file is HANDOFF_NOT_EMPTY and names the other file only" (`test/cli/handoff/handoff-root.test.ts`).
- **Left open on purpose:** a new repository created with a README, a licence or a .gitignore is still refused; that is a separate finding the owner has not decided on yet.
- **Confirm:** in the lab, a code hand-off into a new project in a fresh clone of an empty repository goes ahead.

### KB-316 · Back to a studio page brought its frames back at an old channel

- **Seen:** found in plan 49's live check (2026-12-09), on the draft page and the kit page as well as the player. The studio sends its pages with `no-store`, so the browser's Back loads a page again, and it brought each frame back at its old address, whose channel the new page does not hear. Presses, selection and frame messages were dead after Back.
- **Fix:** every frame a studio page writes is named by its channel (`name="<channel>"`), so Back loads it afresh.
- **Closed:** "each frame is named by its channel, so Back loads it afresh" (`test/studio/pages/draft/draft-stage.test.ts`, `test/studio/pages/kit-catalog.test.ts`, `test/studio/pages/play/play-page.test.ts`). Checked in Edge; Firefox not checked.
- **Confirm:** in the lab, open a draft, edit, go to the player by "Play from here", press the browser's Back: selecting an element works; in the player, Back then Enter on a linked button goes on.

### KB-315 · A copy of an element that holds a list drew the first row in every row

- **Seen:** found and fixed in plan 47 (2026-12-09). A copy of an element that holds a list (a section's root, or a list inside a list) took the names the list's callback binds for values to write: the thing drew the first row in every row, with a warning of two children with the same key, or `null` where a row's field was read.
- **Fix:** a name a callback inside the copied element binds is bound, so the list comes along whole.
- **Closed:** "a list inside the copied element stays a list: what its callbacks bind is no place, with reads or none" (`test/edit/carry/literals.test.ts`); "a fixed root holding a list in a list goes out as a copy with every list whole, and Put back gives the files back" (`test/edit/structure/stand.test.ts`).
- **Confirm:** a section's root with a list carried onto the board in the lab shows every row.

### KB-310 · Some elements could not be carried out to the board

- **Seen:** the owner's rule (2026-12-08): every element can be carried out, always, whatever the kit; one that cannot is a kitvas bug. The carry sweep on the fixture found refused a section's root (7), a branch of `&&` or a ternary (3) and JSX in a prop (1), and never sent the parts of a table (12) and the shapes of a drawing (3). Found by reading: an expression over 2000 characters, a spread `{...p}`, and a component type with no name written as `null`.
- **Fix (2026-12-09, plan 47):** a section's root, a branch of `&&` or a ternary, JSX in a prop, every part of a table and shape of a drawing carry out; a component type with no name is read as the tags it drew; an expression over 2000 characters is bounded only by the source an op carries; a spread `{...p}` is written as the props the page drew, given back by Put back.
- **Closed:** "a part of a table goes out as a thing like any other" (`test/client/studio/edit/board/across.test.ts`); "a part of a table, drawn once, moves out as any element and no note shows" (`test/client/studio/board/carry/carry-copy.test.ts`); "sections/Ledger:table/tbody/tr goes out inside its table or drawing by the same rule, with the rules of their classes, and back" and the `svg/g/circle` one, "a copy of an element that cannot move keeps its origin with no literal, stands in its parent, and Put back by origin gives the files back" (`test/edit/structure/stand.test.ts`); "the element a section returns, selected and pressed on its own area, is a rectangle that carries it out" (`test/client/frame/drag/press.test.ts`); "readCopy: an element with no name reads as the tags it drew, a wrapper as the name inside" (`test/client/frame/edit/copy-reads.test.ts`); "an expression of 3000 characters is written as its value and given back by Put back", "a spread that reads a prop is written as the props the page drew, and Put back gives it back" (`test/edit/carry/literals.test.ts`); "a part whose place reads a prop in an expression of 3000 characters carries out and comes back", "a part whose badge spreads its props carries out as the props drawn and comes back" (`test/edit/structure/detach.test.ts`).
- **Measured (2026-12-09):** the carry sweep in a browser on the fixture: 82 elements, 82 out, 0 refused, 0 failed.
- **Confirm:** `npm run sweep -- <lab project> <slug>` on a copy of a lab draft refuses nothing.

### KB-007 · Images in styles are always inlined, so a draft cannot lazy-load them

- Seen: `kitvas-showcase` v1. R-COMPOSE-26 says images are `url(../img/<file>)` in a section's styles, and the bundler inlines every such file as a data URL (`src/render/adapters/esbuild-bundler.ts`, `ASSETS`), so all images of a page load at once inside the CSS. A gallery had to use plain `<img src="../img/…" loading="lazy">` (served from `build/img/`) against the letter of R-COMPOSE-26.
- Wanted: R-COMPOSE-26 allows `<img>` with a `../img/` address for pictures that come from data, or images in styles stop being inlined above a size.
- Fixed in code by plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): rule text only. R-COMPOSE-26 of `reference/compose.md` allows `<img src="../img/<file>" loading="lazy">` for a picture that comes from data (a gallery, avatars), and a background or decoration stays in styles. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.
- Confirm: an eval case for R-COMPOSE-26 (the owner runs it), and the `kitvas-showcase` gallery loading its pictures as the page scrolls.

### KB-014 · The start page says "5 to fix", the draft page opens with nothing to fix

- Seen by the owner (2026-11-30): the start page's cards of `kitvas-showcase-demo` ("5 to fix") and `kitvas-compare` ("3 to fix"); opening either shows an empty Checks list.
- Why: the card counts every finding of `checks.json`; the draft page opens in the default state at one width and lists only the findings of that state and width (`findingsFor`, `src/studio/views/status.ts:84`). These "to fix" findings were seen only in `error-network`, so the list is empty and the rest is one quiet line, "{count} more in other widths or states." (`studio.notes.elsewhere`, `src/studio/pages/draft/notes.ts:203`), which names neither the states nor that some of them are to fix, and offers no way to go there.
- Fix idea: the elsewhere line says how many are to fix and in which state and width, as links that switch the page to it (the state and width links exist already); or the page opens on the first state with a to-fix finding. (Here the 5 and 3 are also the false `ux/keeps-input` findings above.)
- Fixed in code by plan 36 (2026-12-01): the draft page's "more elsewhere" line names up to three places (state and width) with their to-fix counts as links that switch the page there (`findingsFor` in `src/studio/views/status.ts`, `src/studio/pages/draft/notes.ts`); tests: "five findings to fix seen only in another state are one place, with its state and width", "the places are listed with the most to fix first, a finding counted in each place it was seen", "nothing seen elsewhere is an empty list: a file finding holds everywhere" (`test/studio/views/status.test.ts`), "the line of other places links to each one, the most to fix first, and says what is there", "more than three places are three links and a count of the rest", "with nothing elsewhere the line is absent" (`test/studio/pages/draft/notes.test.ts`); not closed: the start page and the draft page of a lab draft were not opened at 390, 768 and 1280 px, and no link of the new line followed, in either ledger (`npm run sweep:layout`, 74 states, 0 with problems, checks layout and not this count).
- Confirm: `kitvas-showcase-demo` and `kitvas-compare`, by hand at 390, 768 and 1280 px: the start page's count equals what the draft page shows, and a link of the "elsewhere" line switches the page to its state and width.

### KB-015 · No check sees sections whose content starts at different left edges

- Seen by the owner on `kitvas-compare` v1 (2026-11-30, a wide window): the intro's heading, the compare workspace and the method section start at different x. Measured: at 1280 px intro 40 / compare 32; at 1440 px 120 / 32; at 1720 px 260 / 140. The check reported nothing about it.
- Why it passes: `ui/stray-edge` (`src/checks/domain/rules/ui-layout.ts:207`) compares only blocks of one parent and only offsets of 2 to 4 px (`UI_STRAY_EDGE.thresholds`), so two sections' columns are never held to each other and a 8 to 120 px offset is out of its range. The gap grows above 1280 px, where only `DEEP_WIDTH_RULE_IDS` run (`src/checks/domain/rules/index.ts:34`), and no edge rule is among them.
- Fix idea: a page rule that takes each section's content edge (the left of its first text or frame) and reports a section off the edge most sections share, at every measured width including the deep ones; with a test of two sections of different columns.
- Fixed in code by plan 36 (2026-12-01): the new rule `ui/section-edges` (a review) takes each section's content edge and reports a section off the edge most sections share, at every measured width, the deep ones too (`src/checks/domain/rules/ui-edges.ts`); tests: "section-edges: a section at 40 px among two at 32 px is reported with both edges", "section-edges: sections that all start at 32 px give nothing", "section-edges: a centred hero among sections at 32 px gives nothing", "section-edges: the offset is reported at a deep width as well" (`test/checks/rules/ui-edges.test.ts`); not closed: `kitvas-compare` has no `ui/section-edges` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`; the one that came on `kitvas-landing` is `KB-109`, a false one.
- Confirm: `kitvas-compare` v1, deep check: `ui/section-edges` names the intro, compare and method sections that start at different left edges.

### KB-016 · No check sees a word broken inside itself, or a squeezed table column

- Seen by the owner on `kitvas-docs` v1 (2026-11-30): in the docs' tables words break in the middle (`/kitvas:compo|se`, `security/re|quest-checks.ts`, `v5.0.0-|3.5.1`), a one-letter column is as wide as a text column and the text columns are squeezed to a few words a line. The check reported nothing about it.
- Why it passes: `ui/narrow-column` (`src/checks/domain/rules/ui-narrow.ts:63`) needs a block of at least 3 lines whose longest line is under 25 characters (`UI_NARROW_COLUMN.thresholds`); a cell of two lines (`/kitvas:compo` + `se`) is below it, and no rule looks for a line that ends inside a word (no hyphen, the next line starting with letters of the same word).
- Fix idea: a rule that reports text whose line breaks fall inside a word (from the text's line boxes, or by comparing the rendered lines with the words), and a table rule that compares each column's width with its content (a column far wider than its longest cell next to one that wraps every few words); tests with a squeezed table and a code cell that breaks.
- Fixed in code by plan 36 (2026-12-01): a: the new rule `ui/broken-word` reports a text whose line break cuts a word, with the word (`src/checks/domain/rules/ui-tables.ts`, the fact `broken` from `src/checks/adapters/facts/playwright-facts-text.ts`). b: the new rule `ui/squeezed-column` reports a table column far wider than its text beside one that wraps every few words (`src/checks/domain/rules/ui-tables.ts`). Tests: "broken-word: a text whose line break cuts a word is reported with the word", "broken-word: lines that end at a hyphen or at a space give nothing", "squeezed-column: a wide column of short cells beside one that wraps every few words is reported once", "squeezed-column: an even table gives nothing", "squeezed-column: a wide column that holds its text, beside a wrapping one, gives nothing" (`test/checks/rules/ui-tables.test.ts`); "a word the line break cuts is named with a bar at the break", "a line that ends at a hyphen or at a space cuts no word" (`test/checks/adapters/facts/playwright-facts-text.test.ts`); not closed: `kitvas-docs`, the draft of this entry, shows neither rule in the lists of `.superpowers/sdd/plan-40/measure/summary.md`; `ui/squeezed-column` came on `employee-management-angular-material` (a Leave table), `ui/broken-word` on no draft.
- Confirm: `kitvas-docs` v1, check again: `ui/broken-word` names the words its tables break, and `ui/squeezed-column` names the squeezed table columns.

### KB-020 · No check sees content showing through a gap under a sticky bar

- Seen by the owner: `kitvas-changelog` v1 (2026-11-30). The timeline's toolbar stuck at 76 px under a site bar 57 px tall, so text scrolled through a 19 px hole between them. The checks only look at the top of each state and never scroll, so a sticky part that does not meet the one above it (or the window's top) is never seen. A check could scroll once and compare each sticky element's top with the bottom of the sticky element above it.
- Fixed in code by plan 36 (2026-12-01): the new rule `ui/sticky-gap` reports a top bar whose `top` is under the bottom of the bar above it, with the gap, using the bar's top edge the facts now read (`src/checks/domain/rules/ui-edges.ts`, `src/checks/adapters/facts/playwright-facts-text.ts`); tests: "sticky-gap: a bar at 76 under one 57 tall is reported with the 19 px", "sticky-gap: bars that meet, and one at the window top, give nothing", "sticky-gap: a floating button far under the top bar is no bar with a gap", "sticky-gap: a sticky side column that starts lower than the top bar is no bar with a gap", "sticky-gap: a wide toolbar 19 px under the top bar is reported when it is read as it is on a page" (`test/checks/rules/ui-edges.test.ts`), "a sticky bar is read with its top edge in the viewport" (`test/checks/adapters/facts/playwright-facts-text.test.ts`); not closed: `kitvas-changelog`, the draft of this entry, has no `ui/sticky-gap` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`; the one that came on `kitvas-docs` is `KB-111`, a false one.
- Confirm: `kitvas-changelog` v1, check again: `ui/sticky-gap` reports the 19 px gap between the toolbar and the site bar.

### KB-028 · A fixed overlay example gets no preview (antd Modal, Tour)

- `kit previews` wrote no picture for antd `Modal` and `Tour`: both draw in `position: fixed` outside the example's box, so the Insert pane and the kit page's first picture have nothing for them. They render fine (shot from the catalog page by hand, 2026-11-30).
- Fixed in code by plan 36 (2026-12-01): an example whose own box is empty is shot by the union of what it drew (a part fixed to the window), cut to the viewport, and the previews format number went up so older previews are made again (`src/checks/adapters/images/playwright-shoot.ts`, `src/checks/domain/kit/previews.ts`); tests: "an example whose own box is empty is shot by what it drew: a part fixed to the window", "an example that draws nothing at all still fails, and says it rendered no element", "a part fixed to the window and larger than it is cut to the window" (`test/checks/adapters/images/playwright-images.test.ts`), "the shot of an example that draws a fixed part changed, so older previews are made again" (`test/checks/kit/previews.test.ts`); not closed: `kit previews` was not run again for antd `Modal` and `Tour`, and no picture of them is in either ledger.
- Confirm: the antd kit, `kit previews` again: `Modal` and `Tour` each have a picture.

### KB-047 · The editor cannot edit anything inside a section's part files

- Seen by the owner in the studio on `enterprise-crm-antd` v1 (2026-11-30): the antd `Button` "New customer" (`sections/crm/CustomersView:…`) shows every style row locked ("Kit default", Direction, Align, Gap, Radius) and its props locked.
- Cause, read in the code: the editor knows only the files kitvas names itself. `sectionScss` (`src/edit/app/structure/section-files.ts:57`) matches `src/tsx/sections/<Component>.tsx` only (`SECTION_TSX`), so for an element in `src/tsx/sections/crm/CustomersView.tsx` it returns `null`, `readOnlyReason` (`src/edit/style/ops.ts:153`) gives `not-found` and every style row is locked ("The place to write this was not found"). `sourceFiles` (same file, line 70) lists no part file either, and it feeds the edit state's ETags (`edit-state.ts:143`), the structure (`structure.ts:368`), the Kit lens and the edit routes, so moves, inserts and text edits in a part file have no file to work on.
- The build, the ids, `map` and the checks all accept part files, and R-COMPOSE-4 allows importing "the draft's own files (`./` and `../`)", while R-COMPOSE-1 says "exactly three files per section … Nothing else". An app screen whose parts share one state (the CRM, the AI chat workspace) cannot be one 500-line file and cannot be split into sections without losing that state, so the makers write parts (both showcase drafts did, by my layout), and the editor then edits only each section's root file. Universal: any kit, any draft with part files.
- Not part of the bug: in the same panel `icon` and `onClick` are locked because they are code (by design), and `type="primary"` was locked because the panel's context was "1280 and up" (the frame was 1662 px wide): a prop is edited only at All widths, Default (plan 25, tooltip `context.propOnce`). To consider: a frame at a desktop width opens with every prop locked, and only a tooltip says why.
- Part a fixed in code by plan 36 (2026-12-01): `sourceFiles` also lists every part file the build's ids name under `src/tsx/sections/<id>/` and its sheet, and `sectionScss` answers a part's own sheet, else the sheet of its section (`src/edit/app/structure/section-files.ts`); R-COMPOSE-1 of `reference/compose.md` says a section may have parts. Tests: "a part file is a source file: each part the build names is listed, with its own sheet", "an element in a part file has a sheet to write its style in: the part's own, else its section's" (`test/edit/structure/section-files.test.ts`); "a part file is a source file: the state and the structure name it once, by one ETag", "a move and a text edit inside a part file are written to that file", "an element in a part file has a place to write a style: the part's own sheet, else its section's" (`test/studio/edit/edit-routes.test.ts`).
- Part b fixed in code by plan 36 (2026-12-01): a prop locked by the width or by an option says so in a visible line of the panel (`client/studio/edit/props/`). Tests: "a prop locked by the width says so in the panel: one line the eye reads, above the props", "a prop locked by an option says so with the option in the line", "at All widths, Default the props are edited and no line says they are locked" (`test/client/studio/edit/props/groups/rows.test.ts`).
- Not closed: the editor was not run by hand on a lab draft with part files at 768 and 1280 px (plan 36, Task 13 step 4), and neither ledger records it; the off-kit list reads no part sheet, left on purpose by plan 36.
- Confirm: `enterprise-crm-antd` v1, the editor by hand at 768 and 1280 px: the "New customer" button in `sections/crm/CustomersView` has its style rows and props open, and a locked prop says why in the panel.

### KB-056 · `ux/protected` lets a one-word action name match any sentence with that word

- Seen: `kitvas-landing` v1 (2026-11-30). For an `action` item, `matches` accepts `wordsWithin(find, name)`: every word of some action's name, in order, inside the protected text. The logo link's name "kitvas" is within "Does kitvas cost anything?" and "Is kitvas open source?", so those two count as found although no action carries their names (the same bug as above hides them). A protected action can disappear from a page unseen whenever its text holds the name of any one-word link or button.
- Fixed in code by plan 36 (2026-12-01): a one-word action name satisfies a protected action only when the texts are equal (`src/checks/domain/rework/rework.ts`); a protected one-word action is still found in a longer action name. Tests: "a one-word action name does not satisfy a protected sentence that holds it", "twin: a button named with the one word satisfies the protected action" (`test/checks/rework/rework.test.ts`); not closed: `kitvas-landing` has no `ux/protected` finding in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md` (see `KB-053`), so the two sentences "Does kitvas cost anything?" and "Is kitvas open source?" were not seen found as missing.
- Confirm: `kitvas-landing` v1, check again: "Does kitvas cost anything?" and "Is kitvas open source?" are reported missing when no action carries them.

### KB-057 · `ui/page-overflow` names only `<html>` when an absolute element escapes a scroll box

- Seen in `healthcare-management-carbon` v1, deep check 3 (2026-11-30). The patients view at 390 and 1280 px scrolled sideways, and the finding said only "<html> reaches past the right edge", with no file or line. The patcher had nothing to go on. A probe that hid one branch at a time found the cause: Carbon's visually hidden "Actions" label (`span.cds--visually-hidden`, `position: absolute`) in the last header cell of a table inside a scroll box. Its containing block was the `TableContainer` (`position: relative`) outside the scroll box, so it was not clipped and stretched the page. The fix in the draft was one line (`position: relative` on the scroll box).
- Wanted: when no element of the page is found past the edge, the rule looks for absolutely positioned elements whose containing block lies outside their nearest scroll box, and names that element (and its scroll box) with file and line.
- Code: the `ui/page-overflow` rule and its facts in `src/checks/`.
- Fixed in code by plan 36 (2026-12-01): the page probe lists the absolutely placed elements that escape a scroll box which does not hold their containing block (`escapes`), and `ui/page-overflow` names the first one and its scroll box when no node is past the edge (`src/checks/adapters/facts/playwright-facts-escapes.ts`, `src/checks/domain/rules/ui-layout.ts`); tests: "page-overflow names the absolute element that escapes its scroll box", "page-overflow names the page when nothing is past the edge and nothing escapes" (`test/checks/rules/ui-layout.test.ts`), "an absolute element that escapes its scroll box is named; one its box holds is not" (`test/checks/adapters/facts/playwright-facts.test.ts`); not closed: `healthcare-management-carbon`, the draft of this entry, has no `ui/page-overflow` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`.
- Confirm: `healthcare-management-carbon` v1, deep check: where a page scrolls sideways because of an escaping element, `ui/page-overflow` names that element and its scroll box.

### KB-058 · The vendor part keeps an old copy of a project file the kit's provider binds (a theme)

- Seen in `investment-platform-mui` v1 (2026-11-30). The `mui` kit's `ThemeProvider` takes `theme` from the project's `src/theme/finance-theme.ts` (`runtime.providers[].bindings`). That file was changed (a `MuiSkeleton` override for reduced motion), the draft was built again, and `build/js/index.js` was new, but `build/js/vendor.js`, which holds the theme, stayed from before, so the change never showed. A probe with reduced motion on found all 13 skeletons still moving, and the deep check reported `a11y/motion` five times as before. The key of the vendor part (`vendorKey` from `kitInputs` in `src/render/app/build-draft.ts`) hashes the kit folder, the additions, the env files and, for an `npm` kit, only the component package's `package.json` (`projectInputs` in `src/render/app/project-kit.ts`). The provider's binding files and the project's style files of `runtime.styles` are not in it.
- Wanted: every project file that kit.json names (provider bindings, providers that are project paths, style files) counts for the vendor key, with a test that changes a bound file and expects a new vendor part. Until then, a theme change needs both stamps removed by hand, `build/json/build.json` and `build/json/vendor.json`: with only the vendor stamp gone the build is still skipped, since the build's own key does not see the bound file either (tried: `vendor.js` stayed from 19:08; with both gone it was built again at 20:06, and the 13 skeletons stood still with reduced motion).
- Code: `projectInputs` in `src/render/app/project-kit.ts`, `vendorKey` in `src/render/app/build-draft.ts`.
- Fixed in code by commit e2fea81: `namedFiles` in `src/render/app/project-kit.ts` adds every project file kit.json names (a provider that is a project path, its bindings, per-theme bindings, style imports) to the inputs both build keys hash; tests: "a changed file a provider binds builds again, with a new vendor part" (`test/render/build-draft.test.ts`), "a project file kit.json names counts for the build: bindings, providers and style files" (`test/render/project-kit.test.ts`).
- Confirm: `investment-platform-mui`, change the theme file and build again: the change shows after a rebuild, with no stamp removed by hand (13 skeletons stand still with reduced motion).

### KB-083 · To consider: `ds/unknown-token` reads an SCSS-interpolated name as a token

- **Seen:** `employee-management-angular-material` v1, check 1 (2026-12-01). It had 12 `ds/unknown-token` fixes: `"--kit-font-size-" is not a token of the kit`, and the same for line height, weight and letter spacing.
- **Cause:** three partials have a mixin `@mixin ty($role) { font-size: var(--kit-font-size-#{$role}); … }`. The rule reads the SCSS source and cuts the name at `#{`.
- **Wanted:** the rule reads the compiled CSS, where every name is whole, or skips a name that has an interpolation.
- **Code:** `ds/unknown-token` in `src/checks/domain/code/`.
- **Seen again, in `kit verify`:** learning Vuetify 4.3.5 (2026-12-01), step `tokens`, 34 issues in 20 components such as "components/VBtn.tsx uses --kit-color-, which no token of the kit gives". The tailors map the `color` prop with `` `var(--kit-color-${color})` ``. The step cuts the name at `${`, as `ds/unknown-token` cuts at `#{`. The code is correct for the theme colours; what is unchecked is a colour name that is not a token. The tailors now write a lookup of full names. A rule in `reference/write-kit.md` would say so before a group writes it.
- **Part fixed 2026-12-01 (uncommitted), `KB-083b`:** `unknownTokenVars` skips a `--kit-` name that ends where a `${` starts. Test "a token name that ends at an interpolation is skipped" (`test/kit/tokens/css-vars.test.ts`). The rest stays open.
- Fixed in code by plan 36 (2026-12-01), part a: `ds/unknown-token` skips a name that ends where `#{` starts (`src/checks/domain/code/styles.ts`). Tests: "a token name that an SCSS interpolation completes is no unknown token", "twin: a whole unknown token name is reported, in a sheet that also interpolates" (`test/checks/code/styles.test.ts`). With part b above both parts are fixed in code; not closed: no lab case is in the lists of `.superpowers/sdd/plan-40/measure/summary.md` (no `ds/unknown-token` on `employee-management-angular-material`), and `kit verify` of the Vuetify case was not run again in plan 40's ledger.
- Confirm: `employee-management-angular-material` v1, check again: no `ds/unknown-token` on the `--kit-font-size-#{$role}` mixin; and `kit verify vuetify`, step `tokens`: no issue for `` `var(--kit-color-${color})` ``.

### KB-090 · W9a's page sheet is outside every CSS layer, so a Tailwind kit's reset kills every padding and margin utility

- **Seen:** the Flowbite Svelte kit's first `kit verify` (2026-12-01). The `original` step had 3649 findings. Most are padding 0 against the original's, and the sizes and places that follow: `Button.1` 20 px high against 40 px, `Badge.1` padding 0 against `2px 10px`, `Alert.1` padding 0 against 16 px.
- **Cause:** W9a asks for "the source's own reset of every element (`*`)" in `styles/page.css`. The base tailor wrote `* { box-sizing: border-box; margin: 0; padding: 0 }` as plain CSS. Tailwind 4 puts its utilities in `@layer utilities`, and a rule outside any layer beats every layered rule whatever its specificity. So `px-5 py-2.5` never reaches the button. The catalog's CSS (`catalogCss` in `src/render/app/build-catalog.ts`) puts the page sheet after the utilities, unlayered. A draft on the kit gets the same.
- **Effect:** every Tailwind kit with a page sheet loses all its spacing utilities in the catalog, in `original` and in every draft. Nothing tells the tailor: `tokens` passes, and the findings look like the copy's fault.
- **Wanted:** W9a says that for a Tailwind source the reset is Tailwind's preflight, and the page sheet holds only the `html` and `body` rules inside `@layer base`. Or kitvas puts the page sheet in `@layer base` itself when the kit has `runtime.styles.tailwind`.
- **Code:** `reference/write-kit.md` (W9a), `src/render/app/build-catalog.ts` (`catalogCss`), the draft's style build in `src/render/`.
- Fixed in code by plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): rule text only. W9a of `reference/write-kit-base.md` says that for a source built on a utility framework that brings its own reset, the page sheet holds only the `html` and `body` rules, inside the framework's base layer, with no reset of every element. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.
- Confirm: an eval case for W9a (the owner runs it); a Flowbite Svelte kit learned by the rules alone, `kit verify`: `Button.1`, `Badge.1` and `Alert.1` keep their padding.

### KB-118 · A compiled package's originals have no page base, so most copies differ in font, line height and colour

- **Seen:** Task E of plan 38 (2026-12-02), lab kit `angular-material-c2`, whole verify. Only 8 of 178 components pass; 4 of the agents' 103.
  - 963 `originalDiffers` issues. The biggest groups are height 192, line-height 152, colour 146 and font-family 134.
  - Every font-family difference is the same pair, `Roboto` in the copy against `Times New Roman` in the original. 102 components have it.
- **Cause:** the copies get `styles/page.css` (`runtime.styles`), which sets the body's font, size, line height, colour and background. The originals get only `source.styles`: the package's prebuilt theme, which only defines variables on `html`, and the compiled sheets. A compiled package has no app around it, so nothing gives the original page a body font, and `source.shell` is empty. The two pages are compared on different bases.
- **Wanted:** the originals and the copies stand on the same page base. For a compiled package, the base step writes the page's html and body rules twice. The copies get them from the kit's tokens (`styles/page.css`). The originals get them from the package's own theme variables, as a kit sheet listed in `source.styles`. The rule belongs in `skills/learn/compiled.md` step 2 and `reference/write-kit-code.md` (W49), with a check that both pages set the same body properties.
- **Seen again, the other side (round r1, after `styles/app.css` gave the originals their base):** differences fell from 963 to 294, and the whole kit from 8 to 88 of 178 passing. What was left came mostly from the copies.
  - 53 compiled sheets read the package theme's variables (`var(--mat-sys-surface-container-low)`, `var(--mat-sys-corner-medium)`).
  - Those variables are defined only by the prebuilt theme. The theme was in `source.styles` and not in `runtime.styles.imports`, so in every copy they were empty.
  - Effects: a card had background `none` and radius 0, a FAB had no colour, and a checkbox label fell back to the body's 16/24.
  - W49 asks for a file to be listed twice only when it "loads a font or an icon sheet". A theme whose variables the compiled sheets read is not named there, and `compiled.md` step 2 says only `source.styles`.
- **Code:** `skills/learn/compiled.md`, `reference/write-kit-code.md`, `src/checks/app/verify/original.ts` (the page of an original).
- **State: fixed in code and rules (plan 42 Task T, commit `e6fe0b3`).** A compiled kit may import its own package's style file by its `node_modules` path in `runtime.styles.imports` (bundled, hashed, not checked as a project file). `compiled.md` step 2 and W49 ask for the theme on both sides and a page base sheet for the originals. Lab round r3: 40 of 103, 108 of 178. Closed once a fresh learn by the rules alone shows it.
- Confirm: a fresh learn of a compiled package in kitvas-lab by the rules alone: originals and copies stand on the same page base (no `Roboto` against `Times New Roman` difference).

### KB-112 · `ui/covered-popup` on menus that are on top in a fresh page

- Seen 2026-12-02, plan 40's measure: `enterprise-crm-antd` (the account Dropdown at 1280, filled; Export, loading) and `email-client-fluent` (SearchBox, notifications).
- A probe on a fresh page (`.superpowers/sdd/plan-40/probe-popup.mjs`) finds the dropdown menu's middle on its own item two frames after the press and 600 ms later. The press pass reads it after the visit's other presses, so the cause is likely in that order (a layer left open, a scroll, the sider's always-shown inline `role="menu"`).
- Fixed in code (2026-12-06, a82f6cf): the press pass's layer close also takes a panel with `role="dialog"` or `role="alertdialog"` that is not a native `<dialog>` (`openLayers` of `src/checks/adapters/facts/playwright-press.ts`), so the next control's menu is not read as covered. Tests: `test/checks/adapters/facts/playwright-press.test.ts` (fixtures `press-dialog.html`, `press-alertdialog.html`).
- Lab 2026-12-06: `enterprise-crm-antd` shows no `ui/covered-popup`; `email-client-fluent` was not checked.
- Confirm: `enterprise-crm-antd` and `email-client-fluent`, check again: no `ui/covered-popup` on the account Dropdown, Export and the SearchBox menus.

### KB-248 · A check's build and the studio's live build of the same version break build/img

- **Seen:** 2026-12-06, kitvas-lab, while updating the kitvas.com drafts. `kitvas check kitvas-showcase` (CLI) failed with INTERNAL "ENOTEMPTY, Directory not empty: ...\kitvas-showcase\v1\build\img" while the studio was running. The next `kitvas check` skipped the build (its stamp `build/json/build.json` matched), so `build/img` kept 135 of the 203 files of `src/img`, and the check reported 9 false `runtime/request-failed` fix findings ("build/img/author-profile--card-640.webp could not be loaded (Not Found)").
- **Cause:** not proven. Likely two processes, the CLI check and the studio's live builder (`src/studio/live/builder.ts`), built the same version at once. The images step removed the folder and then copied it, so a build that stopped between the two left a part of the folder.
- **Fixed in code (2026-12-06, 727627c):** a build that finds its cached result still brings `build/img` level with the source: it copies new or changed images, removes stale ones and never empties the folder. Tests: `test/render/build-draft.test.ts`, `test/render/adapters/node-build-fs.test.ts`.
- Confirm: in the lab, run a check while the studio's editor has the same version open, then open the draft: every image shows.

### KB-249 · The Checks panel says "0 To fix" while the draft has 1 to fix in another state

- **Seen:** 2026-12-06, kitvas-lab, draft kitvas-changelog. The start page card says "1 to fix". Inside, the Checks panel says "0 To fix · 5 To review" and the bar says "5 to review". The finding is in the state `empty` (label "No results"). The panel listed it only at the very bottom, with the state id and not its label; the owner read it as nothing to fix.
- **Cause:** the counts at the top and the bar's button counted only the findings of the state shown; the findings of other states were one line at the bottom.
- **Fixed in code (2026-12-06, fa487e8):** the bar says "To fix elsewhere" or "To review elsewhere" when the findings sit only in other states, and the Checks panel lists under its tiles "Also in other states:" with each state's label, width and counts, linked. The same holds for reviews (the start page counted 1 to review where the draft page showed 0). Tests: `test/studio/views/status.test.ts`, `test/studio/pages/draft/notes.test.ts`, `test/studio/pages/pages.test.ts`.
- Confirm: the owner's lab studio restarted, by hand at 390, 768 and 1280 px on a draft whose findings sit in one other state.

### KB-250 · `ux/broken-anchor` reports a link whose target the page draws once the hash changes

- **Seen:** 2026-12-06, kitvas-lab, draft kitvas-changelog v1, `src/tsx/sections/Latest.tsx:27`, state `empty`: "The link "#v1.2.0" points at an id that is not on the page." In that state a search hides the releases; following the link fires `hashchange`, the page clears the search and scrolls to v1.2.0, so the link works for a person.
- **Cause:** the rule `brokenAnchor` compared hrefs only with the ids drawn by the states of that width.
- **Fixed in code (2026-12-06, 0f83428):** before `ux/broken-anchor` reports a link, the check opens a separate page, follows each in-page link and records the ids drawn after the hash changes (`followAnchors`, `src/checks/adapters/facts/playwright-anchors.ts`). Tests: `test/checks/adapters/facts/playwright-anchors.test.ts`, `test/checks/rules/ux-forms.test.ts`.
- Confirm: `kitvas-changelog` v1, check again: no `ux/broken-anchor` on the `#v1.2.0` link.

### KB-294 · An edit refused while Claude writes the version can be made only through a button nobody sees

- Seen by the owner (2026-12-07) on `email-client-fluent` in the lab: no change could be made, and no drag onto the board took. The draft still held the `writing` mark of an interrupted compose of 2026-11-30, so every edit was refused with `DRAFT_WRITING`. The refusal and its Edit anyway button sat in the bar's session line, which is cut at 240 px and hidden under a 1320 px bar.
- Fixed in code (2026-12-07): while the refusal stands, the note over the canvas says it with Edit anyway beside it, and the bar's line says only "Claude is still writing this version" (`client/studio/edit/history/session.ts`, `showNote`'s `after` in `client/studio/edit/structure/refusal-note.ts`). Make default says the same instead of its general failure (`client/studio/options/default.ts`). Tests: `isWriting` in `test/client/studio/edit/history/session.test.ts`, "a carry refused while a skill writes is sent again as it was by Edit anyway" in `history-conflict.test.ts`.
- Confirm: a draft with the `writing` mark in the lab, at 768 and 1280 px: an edit shows the note with Edit anyway, and its click makes the change.

### KB-295 · A part of a list row drawn by a component of another file leaves every row, and its thing cannot be drawn

- Seen by the owner (2026-12-07) on `email-client-fluent` in the lab: dragging one message row's avatar onto the board took the avatar out of every row. The thing it made said "This cannot be drawn. Its file has an error.", and undoing it stopped with "The change could not be saved".
- Why: the row is a component of a part file that a `.map` of another file draws, so the structure map names no list around its elements and the carry moved the one source element. And `needProp` took the props of any exported component as the draft's props, so the thing was written with the row's props, which the board never gives.
- Fixed in code (2026-12-07): an element drawn more than once with no list named around it leaves as a copy, with a note, and its menu offers Delete from every item (`client/studio/board/carry/carry.ts`, `client/studio/edit/structure/list-parts.ts`). A carry or copy of what reads the props of a component the draft does not draw with its own props (a part file's, a helper's) is refused with `scope` before anything is written (`readNeeds` with `drawnWith`, `drawnWithProps` in `src/edit/app/structure/structure.ts`). Tests: "an element drawn many times in no list of its file leaves as a copy, and the note says so" (`carry-copy.test.ts`), "an element in no list of its file that the page draws more than once is a part" (`list-parts.test.ts`), "the props of an exported helper the draft does not draw are scope; its own component keeps them" (`reads.test.ts`), "a move or a copy of what reads the props of a helper the draft does not draw is scope" (`test/edit/structure/carry.test.ts`), and the part-file case in `structure.test.ts`. The carry sweep of its fixture: 74 elements, 0 failed.
- Not found: who wrote `shape="circular"` and later `shape="square"` on the avatar. The carry, its undo and Put back write no prop (the sweep compares bytes), and the owner set none by hand. Also unknown: the server error behind the stuck undo.
- Confirm: `email-client-fluent` in the lab: a part of a row that reads no row data comes out as a copy, and every row keeps it. A part that reads row data: KB-296.

### KB-296 · A part of a list row that shows the row's data cannot leave the page, nor change in one row

- Seen by the owner (2026-12-08) on `email-client-fluent` in the lab, after KB-295: dragging a row's avatar onto the board was refused ("It uses names that do not exist there."), while a nav link of another draft left. He wants it to work, and to hide or restyle the avatar in one row.
- Why: the avatar reads its row's props (`person.name`, `p.compact ? 24 : 32`), which no thing on the board has. ADR 0072's "This item" reads the key from a list in the element's own file, and this row's list and `key` are in another file.
- Fixed in code (2026-12-08, ADR 0145): the drag gives a detached copy with the values of the row pressed, read from the page (`client/frame/edit/copy-reads.ts`) and written as literals by the server (`src/edit/domain/carry/literals.ts`). The thing keeps `origin`, and Put back puts it over the original with each untouched value's expression back. Properties offers "This item" for such a part, with the row's key told by the page (`rowClassAt`). Tests: `copy-reads.test.ts`, `literals.test.ts`, `detach.test.ts`, `item-class-row.test.ts`, `inspect-row.test.ts`, `item-class-apply.test.ts`, `origin.test.ts`, and the carry sweep's `Roster` fixture.
- Confirm: in `email-client-fluent`, dragging one row's avatar onto the board gives an avatar with that sender's name and size, and every row keeps its own. Put back gives the rows back as they were. With This item on one row's avatar, Display none hides it in that row only.

### KB-297 · A list row's style rows are all locked when its class is a constant built from a list of classes

- Seen by the owner (2026-12-08) on `email-client-fluent` in the lab: every style row of a message row's `ListItem` was locked.
- Why: the row's `className={cls}`, with `const cls = ['app__row', !m.read && 'app__row--unread', …].filter(Boolean).join(' ')`. The editor read a class only from a literal, a template or their `?:`/`&&` branches, not through a `const` or a joined list, so it found no class to write to ("The place to write this was not found.").
- Fixed in code (2026-12-08): a `className` that is a `const` of the same scope is read through its value (`constSource`), and a list whose first item is a string, joined by a space after an optional `.filter(Boolean)`, gives that item's first class (`src/edit/domain/expr/class-start.ts`). Tests: the list cases in `test/edit/expr/leaves.test.ts`, `test/edit/inspect/inspect-const-class.test.ts`.
- Confirm: in `email-client-fluent`, a message row's style rows are editable, and a change lands in `.app__row` of `app.scss` with the TSX unchanged.

### KB-298 · Carrying an element that spreads props misses what the spread reads

- Found while checking KB-296 (2026-12-08): `<Badge {...p} />` carried onto the board was read as reading nothing, so the thing would hold a name nothing binds and could not draw.
- Why: the reader of the names a file's code uses (`codeNames`, `src/edit/domain/tsx/kit-imports.ts`) went over attribute values but not over spreads, which stand between attributes.
- Fixed in code (2026-12-08): spreads are read too, so a carry brings the props when the page draws the element with the draft's props, and refuses `scope` otherwise. Test: "reads the names of a spread among the props, before, between and after them" in `test/edit/tsx/kit-imports.test.ts`.
- Confirm: dragging an element with `{...props}` out of a section onto the board brings the props or is refused with a note, never a thing that cannot draw.

### KB-299 · `kit verify` fails a prop that only one variant of a component has, and then no draft on the kit builds

- Seen by the owner (2026-12-08) on `email-client-fluent` in the lab: nothing could be dragged out of the page. The `kit verify` run of 09:21 failed `types` on the drawer's `modalType` (`modal`, `non-modal`, `alert`), so every build after it was refused with `KIT_INVALID … verify.json: types`, and the page kept the build of 09:19, made before the frame's carry code changed.
- Why: the drawer's props are a union of an inline and an overlay variant, and only the overlay one (the default) has `modalType`. The generated file typed each value as `ComponentProps<typeof X>["prop"]`, and indexing a union by a key that only some of its members have is an error in tsc.
- Fixed in code (2026-12-08): each value is typed by `KitvasPropOf`, the prop's type in every branch that has it (`src/checks/domain/kit/kit-types.ts`). A prop no branch has is still refused. Test: "a prop only one branch of a union has takes the values of that branch, as tsc reads them" in `test/checks/verify/kit-types.test.ts`, with the real tsc.
- Confirm: `kit verify microsoft-fluent` in the lab passes `types`, and `email-client-fluent` builds again.

### KB-301 · A part of a list row dragged onto the board comes out 320 px wide, with the page's ground beside it

- Seen by the owner (2026-12-08) on `email-client-fluent` in the lab: a row's 32 px avatar dragged onto the board became `Avatar1` with `box: 320`, a white strip with the avatar at its left. It was made 25 s after the studio started.
- Why: the box of one copy of a list came from the carry's spare frame (`only-box`), which loads the build again after each build and answers nothing until it has (the Fluent page's script is 22 MB). With no box the thing takes the palette's default width, 320 px. A drag of an element drawn once was measured in its card (`locate`) and kept its width.
- Fixed in code (2026-12-08): every carry out of a card measures the elements in the card they were pressed in, the pressed copy with them (`locate` with `item`, `client/studio/canvas/frame-link.ts`); the spare only draws the picture. A thing, and the picture, are the element alone, with no page ground, shadow or rounded cut around them (ADR 0147). Tests: "one copy of a list is measured in its card, so its thing is as wide while the spare loads" in `test/client/studio/board/carry/carry-copy.test.ts`, "a locate of one copy names the copy, as the frame takes it" in `test/client/studio/canvas/frame-link.test.ts`.
- Confirm: in `email-client-fluent`, a row's avatar dragged onto the board at once after the page opens, or after an edit, comes out 32 px wide, a circle on the canvas with nothing around it. `Avatar1`, made before the fix, keeps its 320 px until it is put back and carried again.

### KB-302 · A new thing on the board says its file has an error while its frame still loads

- Seen by the owner (2026-12-08) on `email-client-fluent` in the lab: `Avatar1`, just dragged out, read "This cannot be drawn. Its file has an error." Its file was right, and it drew a few seconds later. Repeated on a copy of the lab: the label showed from 4 s to 11 s after the drop.
- Why: the board gave a new thing's frame 4 s (`NO_BOX_MS`) from the frame's making to draw it. The Fluent page (22 MB of script) takes longer to load in a frame, and the build of the drop took 9 s in the lab.
- Fixed in code (2026-12-08): the wait counts from each load of the frame's page (`ready`), and a page of a build without the thing (`missing`) waits for the build that has it (`loaded` and `shows`, `client/studio/board/thing-view.ts`). The 4 s from the making only let the opening screen show. A thing whose build failed now says nothing on its label: the page telling that a build was refused, and why, is KB-300. Tests: the wait's cases in `test/client/studio/board/thing-view.test.ts`.
- Confirm: in `email-client-fluent`, an element dragged onto the board shows its name and, once its frame loaded, the element, with no note of an error in between.

### KB-300 · A draft page shows an old build and says nothing when the studio's builds are refused

- Seen on `email-client-fluent` in the lab (2026-12-08, with KB-299): every build was refused with `KIT_INVALID`, and the page kept showing the build of 09:19 without a word. The edits went on being written, the frame ran the old runtime, and nothing could be dragged out. The owner could not tell why.
- Why: the build on opening a draft page is quiet (`src/studio/live/builder.ts`): a failed one tells nothing. A build after an edit tells `failed`, but without the reason, and a refused kit (`KitvasError`) is not logged.
- Wanted: the page says that it shows an older build, and why the new one was refused, with the command that fixes it (here `kit verify`).
- Fixed in code (2026-12-08): the studio keeps, for each draft, the reason its last build was refused, and clears it when a build succeeds. A failed build is told to the page even when it was the quiet build of opening the page, with the reason, and the edit state carries the reason too, so a page opened later knows it. The editor bar shows a small warning mark inside the version control, after the version name; its tooltip and accessible name say "Older build shown." and the reason. A kit refused because its last `kit verify` failed a blocking step is now the error `KIT_VERIFY_FAILED` (exit 74, HTTP 422): "Kit "<id>" failed <steps> in its last check, so drafts may not use it. Fix the kit, then run "kitvas kit verify <id>"." The CLI shows the same words. Code: `src/studio/live/builder.ts`, `src/studio/live/live-loop.ts`, `src/studio/api/edit/edit-routes.ts`, `src/studio/api/edit/edit-schemas.ts`, `src/checks/app/verified-kit.ts`, `client/studio/edit/sync/older-build.ts`, `src/studio/pages/editor/editor-bar.ts`. Tests: `test/studio/live/builder.test.ts`, `test/studio/live/live-loop.test.ts`, `test/studio/edit/edit-routes.test.ts`, `test/client/studio/live/job-events.test.ts`, `test/client/studio/edit/sync/older-build.test.ts`, `test/studio/pages/editor/editor-bar.test.ts`, `test/checks/verified-kit.test.ts`, `test/shared/errors.test.ts`. Seen on a copy of the lab with the kit's verify record set to a failed `types`: the mark with the words at 1280, 768 and 390 px, the bar's height unchanged.
- Confirm: in the lab, a draft whose kit fails its verify shows the mark, and the mark goes once the kit passes and a build succeeds.

### KB-291 · The walk keeps the 1280 px states of an example the time cut off at 390 px

- **Seen:** 2026-12-06, plan 45, read in the code while the walk's time was raised (ADR 0140); not met in a measure since.
- **Cause:** in `src/checks/adapters/reference/playwright-walk.ts`, inside `inWindows` (about line 335), `if (Date.now() > until || dropped.has(example.key)) continue;` skips an example once the time is out but does not drop it. Its states from the 1280 window stay, and the 390 window has none, while the doc of the walk says an example it does not reach is not walked.
- **Wanted:** an example the time cut off in any window is dropped, as `dropExample` does for one that fails.
- Fixed in code (2026-12-08): the walk drops an example the time did not reach in any window, as one whose walk failed, so no 1280 px states stand for an example cut off at 390 px (`inWindows` in `src/checks/adapters/reference/playwright-walk.ts`). Tests: "an example the time cut off in a later window keeps none of the states the earlier window walked", "an example walked in every window in its time is kept" (`test/checks/adapters/reference/playwright-walk.test.ts`).
- Confirm: a reference run whose walk runs out of time keeps no states for the examples it did not reach in the last window.

### KB-092 · A fragment cannot take a gap away, so `kit merge` keeps gaps the component has since filled

- **Seen:** the Vuetify kit's first fix round (2026-12-01). Group 3 built the picker menus of `VColorInput` and `VDateInput`, once groups 13 and 14 had written the pickers, and wrote both entries whole into its fragment. Its first fragment's gaps "VColorInput picker menu" and "VDateInput picker menu, multiple and range values, and the input mask" stay in `kit.json`.
- **Cause:** `mergeFragments` (`src/kit/domain/fragments.ts`) adds or replaces a gap by its `path` and drops one only when its path is a component's name. A fragment that replaces a component in place cannot say "these gaps are gone". So the tailor asked the main session to edit `kit.json` by hand, which the learn skill forbids it.
- **Effect:** `gaps` and the report list what the kit now does. With fragments as the way to fix in parallel, every fix round leaves its filled gaps behind.
- **Wanted:** a component entry in a fragment replaces that component's gaps too: the fragment's gaps whose path starts with `<Name>.`, and nothing else of that name. Or a fragment may list the paths it removes.
- **Code:** `src/kit/domain/fragments.ts` (`mergeFragments`), `reference/kit.schema.json` (the fragment), `skills/learn/SKILL.md` step 7b.
- Fixed in code (2026-12-08): a component a fragment writes takes its gaps with it: `kit merge` drops the kit's gaps of that component (its name or a path under it) and keeps the fragment's own (`mergeFragments` in `src/kit/domain/fragments.ts`). Test: "a component a fragment writes whole takes its gaps with it: the kit's gaps of it go, the fragment's stay" (`test/kit/fragments.test.ts`).
- Confirm: a fix round's fragment that fills a component leaves none of its old gaps in kit.json.

### KB-099 · A `code` kit's base cannot be checked before the groups build on it

- **Seen:** learning Vuetify 4.3.5 (2026-12-01). Step 7b.2 starts one tailor for `json/tokens.json`, `source.styles` and `source.shell`, then the groups. After the base, `kit show vuetify` fails with `components: Too small: expected array to have >=1 items`, because the base has no component yet. So `kit check` and `kit show` cannot read the tokens or the theme files the twelve groups will lean on. A wrong token name in the base reaches every group before `kit merge` and `kit verify` can see it.
- **Wanted:** `kit show` (or `kit check`) reads a kit with no components, and says only that it has none. Or the skill runs a token check on the base before it starts the groups.
- **Code:** the kit schema's `components` minimum (`src/kit/domain/contract.ts`, `reference/kit.schema.json`), `skills/learn/SKILL.md` step 7b.
- Fixed in code (2026-12-08): a kit with no components is read. The schema no longer asks for one, and `kitIssue.noComponents` ("The kit has no components yet.") is its only issue, so `kit show` and `kit check` list the base's token and file problems; nothing builds from it (`requireKit` refuses it). The written-kit step of the learn skill (`skills/learn/written.md`, step 2) runs `kit check` on the base when its tailor ends and sends every issue but `kitIssue.noComponents` back before the groups start. Code: `src/kit/domain/contract.ts`, `src/kit/domain/rules.ts`, `reference/kit.schema.json` (regenerated). Tests: "a kit with no component yet is read, and says only that it has none" (`test/kit/rules.test.ts`), the skeleton test of `test/kit/new-kit.test.ts`.
- Confirm: after a base tailor in the lab, `kit check` lists only `kitIssue.noComponents`, or the base's own problems.

### KB-129 · Tailors write each behaviour file whole and their progress file once, against the brief

- **Seen:** Task E step 5, all eleven tailors (Sonnet 5.5). The brief says "Each exists: Read it and Edit it, never Write over it" and "After each member, Write `progress-<n>.json`". Every tailor wrote its behaviour files whole with Write. Most wrote the progress file once, at the end, so the agent list showed no progress. The files came out right: `types` passed for all 57 components.
- **Cause:** not known. Perhaps a skeleton that is replaced whole reads as a file to write, and the progress line reads as optional.
- **Wanted:** the brief asks for what the work needs: either Write is allowed for a skeleton, or the reason for Edit is given; and the progress line is followed.
- **Code:** `src/kit/app/brief-kit.ts` (the brief text).
- **State after plan 43 (committed f8b4e41):** the brief's rules are rewritten and tested ("a brief lets an agent Write a skeleton whole and asks it to Read and Edit a file with earlier work", "the progress line is the first of the rules", `test/kit/compile/brief-text.test.ts`). In the lab every tailor Read and Edited a file with earlier work and wrote over none: the first half holds. Nearly all wrote the progress file once, at the end (five of the first six, and each of the next three): the second half does not hold, so the finding stayed open for it.
- Fixed in code (2026-12-08): the brief's progress Write is the last line of each component's section, with the running count filled in (`done` = the members of all sections so far, `total`, `step` = the component), and the closing rule line is gone (`briefText` and `section` in `src/kit/domain/brief-text.ts`). Test: "each component section ends with its own progress Write, and the rules hold none" (`test/kit/compile/brief-text.test.ts`).
- Confirm: in a lab compile round, the tailors write their progress file after each component.

### KB-032 · Compose: one maker per section, with no rule for a big section

- Seen 2026-11-30 (`project-management-mantine`): step 4 of `skills/compose/SKILL.md` says "one `kitvas:maker` agent per section" and nothing else, so a whole app drawn as one section (shared state, about 11 part files under `sections/<id>/`) went to one maker, 14 steps in a row. Earlier the main agent split such sections by hand (the kitvas.com compare, demo and docs pages: two or three makers on one section) while the CRM went to one maker: the choice depends on the run, not on a rule. The learn skill has the shape that works ("everything": groups, fragment paths, `kit merge`). Compose could say: when a section lists more than a few part files, the main agent decides how many makers; the first writes `data.ts` and the section file with each part's props (the contract), then two or three write the parts in parallel, each owning its files.
- Fixed in code (2026-12-08), rule text: `skills/compose/SKILL.md` step 4 says a section of more than a few part files may be split: the first maker writes the two files named in `files` with each part's props, then two or three makers write the parts in parallel, each owning its files. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.
- Confirm: an eval case for a section of many part files (the owner runs it).

### KB-045 · R-SLOP-20 against a kit whose own component is uppercase

- Seen in `project-management-mantine` v1 (2026-11-30): the maker cited R-SLOP-20 ("never uppercase or letter-spaced labels") and turned off the `text-transform` of every Mantine `Badge` with `.mantine-Badge-root { text-transform: none }`, though uppercase badges are part of Mantine's look. The rule is meant for labels a maker writes; it could say that a kit component's own type style stays.
- Fixed in code (2026-12-08), rule text: R-SLOP-20 in `reference/anti-slop.md` is about labels a maker writes; a kit component's own type style stays as the kit draws it. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.
- Confirm: an eval case where a kit's badge is uppercase and the maker leaves it.

### KB-080 · The skills stop after two fix rounds and never ask whether the person wants more

- **Seen:** `repository-management-primer` v1 (2026-11-30). After both patcher rounds, the deep check still listed 9 `fix` and 116 `review` findings:
  - 3 real new fixes: `a11y/text-spacing` at App.tsx:177, and `a11y/contrast-on-image` at PullDetails.tsx:317 and PullParts.tsx:37;
  - 2 left from before;
  - 4 false positives.

  The compose skill's step 8 says "At most two rounds. Anything left goes in the report", so the session stopped fixing and only reported them.
- **Owner's word (2026-11-30):** when the rounds are used and something is still left, suggest more fix rounds to the person and let them choose. Do not end at two.
- **Wanted:**
  - when the cap is reached with findings left, the skill tells the person what is left in plain words (how many fixes, which are real and which look like false positives) and asks whether to run another round;
  - on yes, one more round, and so on;
  - the cap stays only as the point where the skill stops on its own.
- **The same cap is in:** `skills/compose/SKILL.md` step 8, `skills/rework/SKILL.md` step 6.5, `skills/craft/SKILL.md`, and `skills/learn/SKILL.md` (the merge rounds of steps 7b and 8, the verify rounds of step 10). Step 11 of the learn skill already offered to try again when `schema`, `imports` or `types` failed.
- **Code:** the skill files above (and `evals/` cases that read the round count, if any).
- Fixed in code (2026-12-08), rule text: after every capped fix loop the skill tells the person what is left (how many, which look false) and asks whether to run one more round, and so on; the cap is where it stops on its own. In `skills/compose/SKILL.md` step 8, `skills/rework/SKILL.md` step 5, `skills/craft/SKILL.md` (the look rounds) and `skills/learn/SKILL.md` step 10 (steps 8 and 11, `written.md` and `compiled.md` point to it). No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.
- Confirm: an eval case where findings are left after the cap, and the answer asks.

### KB-085 · A written component's prop mode with no example is never drawn, so its look goes unchecked

- **Seen:** `employee-management-angular-material` v1, the shots of check 1 (2026-12-01). The side navigation is drawn with `ListItem button`, and every row has the browser's grey button border and a shadow.
- **Cause:** the kit's `ListItem.tsx:61` picks its tag (`href ? 'a' : button ? 'button' : 'mat-list-item'`); `ListItem.module.css` resets `a.root` but has no rule for `button.root`, so the browser's border, font and centred text stay. No example uses `button`, so `render`, `look` and `original` never drew that mode, and `kit verify` passed it.
- **Wanted:** `kit verify` draws each tag a component can render, not only the examples; or `reference/write-kit.md` asks the tailor for one example per tag a component chooses between.
- **Lab workaround:** the patcher changed the nav items to `href="#view"` with `preventDefault`.
- **Code:** `src/checks/app/verify-kit.ts`, `src/checks/app/verify/`, `reference/write-kit.md`.
- **Part a fixed by plan 38 (2026-12-02, committed 1bde9a6), `KB-085a`:** a compiled kit draws each host tag after the first, each value a template compares a prop with and each boolean it reads as an example of its own, up to three; the rest are named in the compile's `leftOut` (`src/compile/domain/back/examples.ts`). Tests: "each host tag gets an example", "a prop the template compares gets one example per value", "a boolean the template reads gets an example with it on", "the cap is 3 and the rest are named in leftOut" (`test/compile/back/examples.test.ts`); in kitvas-lab `angular-material-c2`'s `MatButton` has "At rest", "tag: a" and "disabled".
- Part b fixed in code (2026-12-08), rule text: W20 of `reference/write-kit.md` asks for one example for each tag a component can render. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.
- Confirm: an eval case for W20 (the owner runs it); a written kit's component that picks between tags has an example for each.

### KB-086 · A written kit's popup panel can paint under the fields after it, and neither `kit verify` nor `check` sees it

- **Seen:** `employee-management-angular-material` v1 (2026-12-01), in my own walk of the UI after the final check. In "Add employee", the open `Select` (Department) draws its options under the next field ("Manager"), and the two texts overlap. On Leave, the `Autocomplete` (Employee) draws its options under "Type".
- **Cause:** the kit's 11 components with a panel draw their `cdk-overlay-pane` inside the component, not in a container on `body` as Angular's CDK overlay does. `FormField.module.css` gives `.mat-mdc-text-field-wrapper` `z-index: 0` on a positioned box, which makes a stacking context, so the pane's `z-index: 1000` counts only inside its own field, and every later field paints over it.
- **What nothing reported:** `kit verify` draws each example alone; the check's press pass opened controls but did not look at what covers the panel; the shots show every state at rest.
- **Wanted:** the press pass asks what is on top of an opened popup and reports it; and `reference/write-kit.md` says a copy draws a panel the source puts in an overlay through a portal on `body`. W11 said "A component imports only `react` and its own CSS Module", and `createPortal` comes from `react-dom`: wanted too, W11 allows `react-dom` for `createPortal`.
- **Code:** `src/checks/adapters/facts/playwright-press.ts`, a rule in `src/checks/domain/rules/`, `reference/write-kit.md`.
- Part a fixed in code by plan 36 (2026-12-01): after a use opens a layer, the press pass reads what is painted on top at the layer's middle (`covered`), and the new rule `ui/covered-popup` reports a layer the page paints over: a `fix` at its control, a `review` the kit owns for a kit component's layer (`src/checks/adapters/facts/playwright-press.ts`, `src/checks/domain/rules/ux-uses.ts`). Tests: "a panel a use opened is covered when the next field paints over its middle" (`test/checks/adapters/facts/playwright-press.test.ts`), "covered-popup: a layer a use opened that the page paints over is a fix at its control", "covered-popup: a layer painted on top, or no layer, gives nothing", "covered-popup: a layer of a kit component is a review the kit owns" (`test/checks/rules/ux-uses.test.ts`). The true case (the open `Select` under the next field) was not reproduced in the lab: the ledger records its cases as `KB-112`.
- Part b fixed in code (2026-12-08), rule text: W11 of `reference/write-kit.md` allows `createPortal` from `react-dom` for a popup panel the source draws in an overlay on `body`. Nothing in code holds a written component to W11: the `imports` step bundles a probe, and `react-dom` resolves.
- Confirm: `employee-management-angular-material`, the open `Select` in "Add employee" shows its options over the next field; and an eval case for W11 (the owner runs it).

### KB-026 · A scroll container reads as clipped text

- Seen in `ai-chat-workspace-shadcn` v1 (2026-11-30), after the app became one window with the thread in the kit's `MessageScroller`: `ui/clipped-text` ("Text in this <div> is cut off by overflow") on `MessageScroller` at 390, 768 and 1280 px, and `a11y/focus-hidden` on its viewport. A region that scrolls (`overflow: auto`, with a scroll bar and keyboard scrolling) does not cut text off; the rule should leave out an element whose content can be scrolled to. Every chat, inbox or app shell with a scrolling pane gets this review.
- Part b fixed by plan 36 (2026-12-01): `a11y/focus-hidden` leaves out a stop that is itself the scrolling pane, and still reports a stop under a sticky bar, a link in a scrolling pane included (`src/checks/domain/rules/a11y.ts`). Tests: "focus-hidden: a stop that is the scrolling pane itself is not hidden", "twin: focus-hidden still reports a stop under a sticky bar, a link in a scrolling pane included" (`test/checks/rules/a11y.test.ts`). Lab (2026-12-02): `ai-chat-workspace-shadcn` (`a11y/focus-hidden` on `MessageScrollerViewport`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.
- Part a was not fixed then: plan 36 made `ui/clipped-text` leave out a box that scrolls on the axis the text overflows (`src/checks/domain/rules/ui-layout.ts`; tests "clipped-text leaves out a box that scrolls on the axis the text overflows", "clipped-text still reports overflow that hides text, also beside a scroll on the other axis" in `test/checks/rules/ui-layout.test.ts`), but the lab still shows it.
- Lab 2026-12-06: `ai-chat-workspace-shadcn`, `ui/clipped-text` still reports the scrolling message pane `sections/workspace/Thread.tsx:119` (`MessageScroller`) in the states filled, loading and error-send at 390, 768 and 1280 px, and also `Workspace.tsx:195` (the h1, at 768) and `Answer.tsx:48` (a code block title, at 390).
- Fixed in code (2026-12-08): part a. `ui/clipped-text` reports a box only when a visible text of it runs past its edge on the axis it clips, and no scroller inside the box reaches that text (`clippedText`, `src/checks/domain/rules/ui-layout.ts`). The message scroller cut no text: its root clips a hidden scroll button that hangs below its edge, and the thread scrolls in the viewport inside it. Tests: "clipped-text leaves out a box that clips something other than its text", "clipped-text leaves out text past the edge that a scroller inside the box reaches" (`test/checks/rules/ui-layout.test.ts`). On a copy of the lab (2026-12-08, `check --deep`): `Thread.tsx:119` and `Answer.tsx:48` are gone from `ai-chat-workspace-shadcn`, and `AppShell.tsx:192` (a small badge whose counter is taller than its clip) from `enterprise-crm-antd`. `Workspace.tsx:195` (the h1 at 768 px) stays a `review`: its text is cut, shown with an ellipsis.
- Confirm: a deep check of `ai-chat-workspace-shadcn` in the lab has no `ui/clipped-text` on the message scroller.

### KB-048 · To consider: a kit's own hover and focus colours are `fix` findings of the draft

- Seen in `enterprise-crm-antd` v1 (2026-11-30): eleven `a11y/state-contrast` fixes on antd's own `Button` hover (primary hover `#4096ff` with white text, 3.0:1; link hover, 1.8:1) and on sortable table headers with focus (3.2:1). The draft sets none of these colours; fixing them means overriding the system's look, which the compose rules forbid. The finding is true, but it belongs to the kit (a kit report, or `review` with "the kit's own style") rather than to the draft's fix list.
- Plan 36 (2026-12-01) made a finding of `a11y/state-contrast` on a control inside a kit component a `review` with the kit hint, and collapsed the findings of one rule and one kit component in one visit to the first (`src/checks/domain/rules/a11y-states.ts`); tests in `test/checks/rules/a11y-states.test.ts`. The lab does not show it working.
- Lab 2026-12-06: `enterprise-crm-antd` has 13 `a11y/state-contrast` findings of severity `fix` on the kit's own buttons' hover (for example `CustomersView.tsx:85` "Import" drops to 3.0:1 under the pointer, `:151` "Open pipeline" to 1.8:1, `CustomerTable.tsx:148` to 1.7:1) and on the table headers' focus (`CustomerTable.tsx:83`, 3.2:1).
- Wanted: one review that names the kit, not a `fix` for each control.
- Fixed in code (2026-12-08): the finding stays `fix` only when the draft styles the kit component that holds the control, never one around it (`draftStyled`, `src/checks/domain/rules/a11y-states.ts`; ADR 0148 changes ADR 0096 in part). The draft wraps its page in a layout with a class, so every kit control inside counted as styled. Tests: "state-contrast is review when the draft styles only a kit component around the control: a class there styles that one, not the control's states" (`test/checks/rules/a11y.test.ts`), "failing hovers of kit controls inside a kit component the draft styles are still one review" (`test/checks/rules/a11y-states.test.ts`). On a copy of the lab (2026-12-08, `check --deep`): 6 `review` findings with the kit hint instead of 12 `fix`. Left `fix`: `CustomerTable.tsx:148` (6), a link button the draft gives its own class (`crm__company`, no colour); that class is the only sign the usage records give, and ADR 0096 turned down reading the sheets.
- Confirm: a deep check of `enterprise-crm-antd` in the lab shows the kit's button and table header states as `review` findings that name the kit.

### KB-303 · An element with no background of its own can hardly be seen on the board

- Seen by the owner (2026-12-08), lab `email-client-fluent`: a tab ("Contacts") carried onto the board showed its grey text straight on the dark canvas. ADR 0147 had made a thing its element alone, with nothing painted around it.
- Fixed in code (2026-12-08, ADR 0149, the owner's choice): an element that paints no background of its own stands on the colour of the nearest element around it that paints one (the page's white when none does), in its own corners. The frame tells it with the box (`groundUnder`, `client/frame/page/ground.ts`), and the board paints it behind the frame (`paintGround`, `client/studio/board/thing-view.ts`), so nothing in the element's page changes. One element alone in the picture that follows the pointer stands on the colour it had in the page it is carried from (`client/frame/page/only.ts`). Tests: "an element that paints no background stands on the nearest colour around it, in its own corners", "an element that paints a background of its own, a colour or a picture, gets no ground" (`test/client/frame/page/ground.test.ts`), "a thing stands on the ground its frame told, in its own corners, and on none once told none" (`test/client/studio/board/thing-view.test.ts`), the ground of one element alone (`test/client/frame/page/only.test.ts`, `test/client/studio/board/carry/spare.test.ts`), the grounds a message may carry (`test/client/channel/protocol.test.ts`, `test/client/channel/structure-protocol.test.ts`).
- Confirm: in the lab, a tab carried onto the board, and its picture while it is carried, stand on the light ground of its page in its own corners; a round avatar stays round.

### KB-156 · The stage-one end-to-end test runs out of time inside the whole gate

- **Seen:** 2026-12-03, plan 45, two runs of `npm run check`. The first ended on the file's 240 s timeout. The second ended on "version 1: layout, build and check are clean" with "kitvas build shop --json: stopped after 90104 ms". The file passes alone (9/9, 89 s). In the second run a 22 s `kit verify --only` of the lab ran beside it, and the gate's own browser tests ran 100 to 230 s each.
- **Cause:** not found. The gate runs its heavy browser tests side by side, and this test's build has a 90 s cap of its own. Nobody has measured whether plan 45 made the gate heavier (its live reference tests) or the build slower.
- **Wanted:** first measure the build's time in the gate, alone, and in the gate of the last commit. Then fix the cause (how many heavy tests run at once, or a step that got slower), never only a longer cap.
- **Seen again (2026-12-03, rounds G and H):** the gate (1072 s, nothing else running) ended the file on its 240 s timeout at "kit build"; its two checked versions took 104 and 106 s there. Alone the file passed 9/9 in 94 s, the same two versions 34 and 35 s. Every other test of the gate passed (7226), coverage 94.12 %.
- **Seen again (2026-12-07, gates r19 and r20, the second with nothing else running, 2287 s):** three files now run out of time, all on a draft's build (`kitvas build … stopped after 90050` and `120103 ms`): this one, `test/e2e/project-kits.test.ts` and `test/checks/layers/measure-layers.test.ts`, whose tests time out at 120 s. Gate r17c (2026-12-06) already timed out measure-layers. Alone, one after another, all three pass: 9/9 in 101 s, 4/4 in 173 s, 5/5 in 114 s. The rest of the gate passed (7841 of 7857), coverage 94.44 %.
- **Seen again (2026-12-08, two gates of one round, nothing else running):** with the default 15 files at once (2471 s), all five tests of `measure-layers.test.ts` ran out at 120 s, `project-kits.test.ts` stopped its build at 120 s, this file its build at 90 s, and `test/client/studio/live/live-motion.test.ts` missed an animation's timing (alone 3/3). The heavy browser files ran 500 to 1035 s each. The same code with `--test-concurrency=8` (2399 s) left only `measure-layers`: its first two tests took 82 and 85 s (alone 28 and 25 s), the next three ran out at 120 s (alone 18 to 25 s; the file passes 5/5 in 124 s). Its tests open no browser, they only build the `shop` draft. Everything else passed (7961 of 7968), coverage 94.51 %. So fewer files at once ends three of the four timeouts without making the gate longer; why `measure-layers`' builds stay this slow is not found.
- **Measured and read (2026-12-08):** alone with the gate's coverage flags the file takes 169 s (its tests 25 to 38 s), against 124 s without. Each of its five tests builds the `shop` draft cold in a temp folder of its own (`shopDraft()`), so the build stamp never hits; under the gate's load each cold build is about three times slower and comes near the 120 s cap. node:test does not stop a test's work when its timeout fires, so a build that ran out keeps running beside the next test's. Nothing in the build waits on a lock, cache or pool shared between processes, and its error path returns. Not explained: why a build of this small draft takes 18 to 25 s alone.
- **Cause found (2026-12-08):** the system's temp folder held 451 499 entries, nearly all left by the tests: 179 499 `kitvas-drafts-*`, 137 101 `kitvas-*`, 93 866 `kitvas-project-*` and more. Every test makes its folders with `tempDir` (`test/helpers/tmp.ts`, 322 calls in 130 files), which never removes them. A build of a draft inside the temp folder waits on the bundler: a CPU profile of the build is 97.8 % idle, and the bundler reads the folders above the draft as it looks for packages and settings. The same cold build of `shop` took 24 to 34 s with its folder in the temp folder and 0.26 to 0.61 s with it in a near-empty folder elsewhere. The folder grows with every gate, so the gate grew too (1072 s on 2026-12-03, 2287 s on 2026-12-07, 2471 s on 2026-12-08).
- **Fixed in code (2026-12-08):** `tempDir` (`test/helpers/tmp.ts`) now removes every folder it made when the process that made it ends; each test file runs in a process of its own. The one test that made its own temp folder (`test/shared/i18n.test.ts`) uses `tempDir` now. The standard `.maister/docs/standards/testing/test-runner.md` says where temp folders come from. Test: "a folder made by tempDir is gone once the process that made it ends, with what was written in it" (`test/helpers/tmp.test.ts`), red with the old helper. The leftovers already in the temp folder (448 310 entries older than an hour) were removed once, by a script outside the repo.
- **Measured after (2026-12-08):** `measure-layers.test.ts` alone 21 s, 5/5 (124 s before). The full gate 433 s (2471 s before): 7964 of 7969 passed, coverage 94.52 %, no build ran out of time. The one failure was a live test's timing under load, KB-305. That gate left one folder in the temp folder, the i18n test's.
- **Gate after KB-305's fix (2026-12-08):** 442 s, 7966 passed, none failed, coverage 94.52 %. It left two entries in the temp folder. One was a link that the bundler's link test made beside its folder; the test now makes it inside a folder `tempDir` removes (`test/render/esbuild-bundler.test.ts`). The other was the folder of the process test (`test/studio/run/processes.test.ts`), which a process it had just ended still held under the gate's load. Alone, that test leaves nothing (3 runs).
- **Confirm:** the gate passes with no build running out of time, and a gate leaves at most the folder of a process that is still ending in the system's temp folder (confirmed by the gate, not in the lab).

### KB-305 · A live test of the compiler read the page before a late redraw inside the whole gate

- **Seen:** 2026-12-08, in the gate after KB-156's fix (433 s): "an effect that reads a signal through a computed member runs again once a method writes that signal, and what it writes shows" (`test/compile/back/carried/live-effects.test.ts`) read `data-seen="2"` where `"6"` is right. Alone it passed 3 of 3.
- **Cause:** the test helper `drawLive` (`test/compile/helpers/parity.ts`) read the page once it stayed unchanged for 50 ms. In that test the class's after-view hook sets a timer, the timer's method writes a signal, the effect runs again and the page draws again; with the gate's files filling the CPU, that redraw came more than 50 ms later. With the temp folder no longer slowing the builds, the gate's CPU is busy for real, so such waits are tested harder.
- **Fixed in code (2026-12-08):** the page is read once it stays unchanged for 150 ms, still for at most about a second (7 rounds). Test: "what a method a timer calls 80 ms after the first drawing writes shows: the page is read only once it has stayed still for longer than that" (`test/compile/back/carried/live-effects.test.ts`), red with the 50 ms wait (`data-seen="1"`).
- **Confirm:** the gate passes with every live test of the compiler (confirmed by the gate, not in the lab).

### KB-306 · The props of an element on the board are locked by the width of the page it was taken from

- **Seen:** by the owner (2026-12-08), lab `email-client-fluent`: he selected the avatar of a thing on the board and could not change its colour. The panel's width chip said "768 and up", and every prop (`color`, `active` and the rest) was locked with "A prop has one value for every width and state. Edit it at All widths, Default." A thing on the board has one frame, so All widths could not be reached. (The line that says why was there, above the props; his panel was scrolled past it.)
- **Cause:** the width the edits go to follows the edit card. A thing's frame is as wide as the page card it was taken at (ADR 0098, so the kit's media queries answer as on the page); here 1064 px, so the context was 768 and up. "All widths, Default" looked for a page card at the base and would have left the thing.
- **Fixed in code (2026-12-08):** an element of a thing on the board has no page width, so its edits go to every width; page cards are unchanged (`widthContextOf`, `client/studio/edit/props/context/context-bar.ts`, used by the width context and by "All widths, Default", which now keeps the edit card when it is at the base already). Tests: "an element of a thing on the board edits every width, whatever card the thing was taken at" and "\"All widths, Default\" keeps a thing on the board the edit card" (`test/client/studio/edit/props/context/context-bar.test.ts`), both red before the fix. Checked live on a copy of the lab at 1280 and 768 px (at 768 the properties panel opens from its rail): the chip says "All widths", the props are open, and choosing a colour for the avatar wrote it into `Avatar2.tsx` (`brand` at 1280, `teal` at 768) and redrew the thing.
- **Confirm:** in the lab, the colour of the avatar on the board can be changed in the panel.

### KB-307 · A closed list of values shows only names, so the person cannot see a colour before writing it

- **Seen:** by the owner (2026-12-08), in the Properties panel: a prop with a closed list of values (an avatar's `color`: neutral, brand, colorful, cranberry, teal and more; its `shape`: circular, square) shows only the names of the values.
- **Wanted (a change the owner asked for):** the selected element is drawn with the value at once, and nothing is written, until the person chooses.
- **Fixed in code (2026-12-08, committed in `12b77ee`):** while the pointer is over a value in the list, or the arrow keys move through it, or the pointer or the focus is on a value chip, the selected element is drawn with that value. Leaving the list, Escape, or the pointer leaving a chip shows the element as it was; choosing writes as before. A prop is written on the tag, so every copy of a list row shows the value. Only text values preview this way: a number or a switch prop, and a prop written as an expression, wait for the build as before. The preview message gets a `prop` change (`client/channel/edit-protocol.ts`; the name must match `PROP_NAME` of `src/edit/domain/op-limits.ts`, the value is at most 200 characters with none of `;{}<>`; one check, `isPreviewValue`, serves styles and props). `previewOf` maps a text `setProp` to it (`client/studio/edit/style/preview-of.ts`). The frame keeps the values in `__KITVAS_PROPS__` and draws the page again once (`client/frame/edit/preview.ts`, `client/frame/runtime.ts`); the JSX dev runtime lays them over the draft's own props, below the element id (`client/jsx/jsx-dev-runtime.ts`). The prop rows wire the list's active value and the chips' pointer and focus (`client/studio/edit/props/groups/rows.ts`, `client/studio/edit/props/controls/chips.ts`), and `sendPreview` takes the last preview back when the ops show nothing (`client/studio/edit/props/panel/panel.ts`). `op-limits.ts` joined `RUNTIME_FILES` (`src/render/app/runtime-files.ts`).
- **Side effect, intended:** a prop chosen, undone or redone, and a prop in Claude's variants, now also shows at once, before the build.
- **Tests:** 7 tests failed on the old code, and 80 of 80 pass on the new. "a preview may change a prop to a short text, never a name the tag keeps or markup" (`test/client/channel/edit-protocol.test.ts`); "a text prop previews as a prop change; a number, a switch and a removed prop wait" and "every preview passes the channel check" (`test/client/studio/edit/style/preview-of.test.ts`); "a prop change is drawn again once with the override, and clear draws it as it was", "a prop change goes to every copy: its item is not read" and "a prop change for an id this frame does not show sets nothing and draws nothing" (`test/client/frame/edit/preview.test.ts`); "a previewed prop overrides the draft value and never the id" (`test/client/jsx-runtime.test.ts`); "a value chip under the pointer or the focus shows on the element, and leaving it takes it back" (`test/client/studio/edit/props/groups/rows.test.ts`). Checked live (2026-12-08) on a copy of the lab's `email-client-fluent`, an avatar in the inbox list, at 1280 and 768 px: over cranberry the avatar's background was rgb(238,172,178), over teal rgb(155,217,219); ArrowDown moved to the next colour; Escape gave back rgb(230,191,237) (colorful); over the "square" chip the corners went to 4px and back to round on leaving; the source file did not change through all of it. Picking teal wrote `color="teal"`; clicking the square chip wrote `shape="square"`, and the old shape stayed until the build (about 1.3 s), with no flash.
- **Confirm:** in the lab, select an avatar in a list, open its colour list and move over the values: the avatar takes each colour, Escape gives back the old one, and a choice writes it.

### KB-309 · Nothing in the folder list of a draft can be carried out to the board

- **Seen:** by the owner (2026-12-08), lab `email-client-fluent`, the email client draft: no folder row, nor any part of one, could be dragged out of the page.
- **Cause** (measured on a copy of the draft), seven:
  1. The server refused the copy with `scope`. The row's places hold values that are elements or a function (an icon element, a count badge, a label written as a condition of two spans, a click handler), and a carry read only text, numbers, true/false and null.
  2. The root a local helper function returns counted as the section's root, so a press inside a row stopped there and drew a rectangle.
  3. A selected element that cannot move in the page was never dragged.
  4. An element that cannot move, drawn once, was carried as a move, which the server refused.
  5. When the source's code could not be read, the carry stopped with no word.
  6. One structure entry that failed its check dropped the whole structure, and every press then drew a rectangle.
  7. Put back of a copy taken from inside a `{…}` was refused `in-expression`.
- **Fix** (2026-12-08), in the same order:
  1. A carry reads and writes an element, a plain object or a list as code: an element by its type's name with its import, when the file imports it, the kit has it, or it is a tag. Anything else is written as `null` and recorded, so Put back gives the expression back.
  2. Only the element the section's own component returns ends a press.
  3. The owner's rule (2026-12-08): dragged past the page, the selected element goes out, as a copy. Inside the page the drag does what it did, so reordering rows is unchanged.
  4. Such an element goes as a copy.
  5. A note says the code could not be read.
  6. A bad entry drops only itself.
  7. Replacing a whole element inside an expression is allowed.
- **Closed:** each test is red on the old code and green on the new.
  - `test/edit/carry/literals.test.ts`: "literalText writes an element, a plain object and an array as code"; "an element, an object and a function place: code for the first two, null for the third, each recorded"; "an element is written only when its name resolves: an import, the kit, a declaration, a tag"; "a needed place with no read is written as null and recorded, and comes back"; "a child `{…}` beside a text the copy does not hold is written as null, never a guess".
  - `test/client/frame/edit/copy-reads.test.ts`: "readCopy: an element prop and an element child read as their name, props and children"; "readCopy: a plain object and an array are read; what no code can write is not"; "readCopy: a part past the depth reads as nothing, a value with too many parts is not read".
  - `test/edit/structure/detach.test.ts`: "a place with no value is written as null, never refused, and Put back gives it back"; "a copy whose places hold an icon element and a function: the icon comes with its import, the function is null, and Put back gives every file back".
  - `test/client/frame/drag/press.test.ts`: "a selected element that cannot move is dragged as a copy, and picked"; "a selected element that cannot move is what a carry takes, the walk is what the page does"; "a list item drags as an item, by the copy that was pressed".
  - `test/client/frame/drag/carry.test.ts`: "an item press with `out` goes past the view as a move of that element, and back it is the item"; "a move press with `out` goes past the view as a move of that element, and back it is the move".
  - `test/client/studio/board/carry/carry-copy.test.ts`: "an element that cannot move, drawn once, leaves as a copy"; "a copy whose code cannot be read writes nothing and says so".
  - `test/client/channel/structure-protocol.test.ts`: "a structure entry says whether it is the element its section returns"; "a carry's read may be an element, a plain object or an array, within the depth, the count and the length".
  - `test/edit/structure/apply-wrap.test.ts`: "replaces an element in an expression too, and is a conflict on another hash".
- **Seen live (2026-12-08)** on a copy of the lab draft: a bare press on the Drafts row carried the row's layout with its icon (and the icon's import), its count and its label; the selected label carried alone; Put back gave the page's files back byte for byte each time; the message list's avatar still carries. The carry sweep: 82 elements, 56 out (5 more than before, the helper roots that were refused `scope`), 0 failed.
- **Confirm:** in the lab, in the email client draft: drag a folder row out of the page, with nothing selected; select a row's label and drag it out; Put back each; drag a row up and down inside the list, which still reorders it.

### KB-311 · Compile rounds fill the log of fixes, so `npm run lessons` finds no lesson

- **Seen (2026-12-09):** `npm run lessons -- kitvas-lab` gave `fixes 5000, skipped 0, groups 0`, and `docs/lessons/lessons.json` was still empty. The lab's `.kitvas/fixes.jsonl` was full (`FIX_LOG_MAX` 5000), and every fix in it was a `verify` of a compiled kit from 2026-12-04 to 12-06: 4797 in `kits/primeng-bare`, 203 in `kits/angular-material-bare`. The draft checks and the other kits' learning were pushed out. A group needs one kind of fix in at least 3 places (`REPEAT_PLACES`), so two kits can never make one.
- **Cause:** `kit compile` rewrites a kit's components, and the next `kit verify` held them against the `fix-base.json` of the verify before the compile (`recordKitFixes`, `src/checks/app/record-fixes.ts`): each issue the compiler's change removed was logged as a fix, though no agent made it. A compile round of a whole package logged hundreds at once.
- **Fix:** `kit compile` drops the kit's `fix-base.json` (`compileView`, `src/cli/commands/kit/kit-compile.ts`), so nothing is recorded across a compile, as nothing is across a failed schema. The verify after the compile writes a new base, and an agent's fix after that is logged as before. Noted in `src/checks/AGENTS.md`.
- **Closed:** "a compile drops the fix base, so the next verify takes no change of the compiler for a fix" (`test/cli/kit/kit-compile.test.ts`): red on the old code (the base stayed), green on the new (15/15).
- **Confirm:** in the lab, run `kit compile` and then `kit verify` on a compiled kit: `.kitvas/fixes.jsonl` gets no new line. The 5000 lines of the compile rounds already in the lab's log stay until 5000 newer fixes push them out, unless the owner clears them.

### KB-044 · `ds/unknown-prop` holds back HTML attributes a system's components pass to their root

- **Seen:** in `project-management-mantine` v1 (2026-11-30), `travel-booking-chakra` v1 and `investment-platform-mui` v1: `role`, `tabIndex`, `onClick`, `onChange`, `draggable` and drag events on components that pass every attribute of their root element through were dozens of `fix` findings, and drafts wrapped such components in a plain `<div>`.
- **Fix:** part b (2026-12-08): `role` is as open as `aria-*`, `data-*` and `id` (`OPEN_PROP`, `src/checks/domain/page/usage.ts`). Parts a and c (2026-12-09, c closed with a by the owner's word): a prop the element carrying the component's id takes, by the browser's own property names, is a rest prop and no `ds/unknown-prop`; `children` never counts.
- **Closed:** "a role is as open as an aria attribute: no component lists it, every element takes it", "a prop the component's root element takes (its rest props) is no unknown prop; one it does not take still is" (`test/checks/page/usage.test.ts`); "a usage record names the props its marked element takes as rest" (`test/checks/adapters/browser/playwright-browser.test.ts`).
- **Confirm:** on a copy of a lab draft that put `onClick` or `tabIndex` on a kit component: no `ds/unknown-prop` for it.

### KB-059 · No rule notices sixty menu buttons all named "Options"

- **Seen:** in `healthcare-management-carbon` v1 (2026-11-30): sixty menu buttons all read as "Options", and a `Button` inside a notification that takes no interactive child blanked the page.
- **Fix:** part a (plan 36, 2026-12-01): the rule `ux/same-name` reports buttons in one table or list that share one name, as one finding with the name and the count (`src/checks/domain/rules/ux-actions.ts`). Tests: "same-name: sixty buttons named Options in a list are one finding with the name and the count" and its four neighbours (`test/checks/rules/ux-same-name.test.ts`). Parts b and c (2026-12-09): rule L20a of `reference/learn.md` asks the learner for the notes, and now has an eval case, `evals/learn/prop-notes` (graders `button-event`, `name-prop`, `throws-child`, `default-clash`).
- **Confirm:** the owner runs `bash evals/run.sh --cases learn/prop-notes --ablation none`.

### KB-061 · A form that the browser refuses to send passes every check

- **Seen:** in `healthcare-management-carbon` v1 (2026-11-30): a date field kept a default `pattern` that clashed with `dateFormat`, so Register did nothing but show the browser's bubble, and no check saw it.
- **Fix:** part a (plan 36, 2026-12-01): a forms pass fills each form with answers that fit its fields and asks the browser; a field it refuses is `ux/form-refused` (`src/checks/adapters/facts/playwright-forms.ts`, `src/checks/domain/rules/ux-uses.ts`). Tests: "a field whose pattern refuses the format its placeholder shows is refused; a matching one is not" and its three neighbours (`test/checks/adapters/facts/playwright-forms.test.ts`); "form-refused: a field the browser refuses is a fix with its constraint, in a kit component too" and "form-refused: a form the browser takes gives nothing" (`test/checks/rules/ux-uses.test.ts`). Part b (2026-12-09): rule L20a (a default that clashes with a sibling prop) has the eval case `evals/learn/prop-notes`.
- **Confirm:** the owner runs `bash evals/run.sh --cases learn/prop-notes --ablation none`.

### KB-069 · A `code` kit's original cannot hold a state that only a DOM property sets

- **Seen:** while learning Angular Material 22.3.0 (2026-12-01): an indeterminate checkbox is set by a DOM property, and a framework adds classes on focus or press (`mat-focused`, `cdk-keyboard-focused`) that a static original cannot show, so a faithful copy differed from its original in exactly those states.
- **Fix:** part a (plan 40, 2026-12-02): `data-kv-prop-<name>` sets a DOM property once the page has loaded ("a named DOM property is set before the page is measured, and its attribute is gone", `test/checks/original/page.test.ts`). A state only the copy's script sets is no longer held against a static original (`KB-093`). Part b (2026-12-09, written kits; the compiled side was closed by ADR 0129): an original names the classes the framework adds while focus is inside with `data-kv-focus-class="<class>"`; the original page's loader adds them on focus, removes them on blur and removes the attribute; rule W55 says so (`src/checks/domain/kit/original-page.ts`).
- **Closed:** "a focus class named on an element is added on focus and removed on blur, and its attribute is gone" (`test/checks/original/page.test.ts`); "a class named by data-kv-focus-class stands while focus is inside: the original focus frame equals a copy that shows the look with :focus-within" (`test/checks/original/live-measure.test.ts`). Eval: `evals/learn/code-family`, grader `focus-class`.
- **Confirm:** on a written kit with a focus class, `kit verify`: the focus step no longer differs where the framework adds the class.

### KB-304 · A part that takes its size from its parent comes out at the default size on the board

- **Seen:** while confirming KB-303 (2026-12-08), on a copy of the lab's `email-client-fluent`: the tab "Contacts" carried onto the board was cut to "Contact", because it was drawn at its default size and not the size its tab list gave it.
- **Fix:** ADR 0150 (2026-12-09): an element is carried inside its ancestors, from its own function up to the root it returns; the thing's frame shows only the held element.
- **Closed:** "a part given its size by its parent goes out inside that parent alone; the page keeps the rest, and Put back and undo give every file back" (`test/edit/structure/stand.test.ts`); "a thing with a held element tells the held element's box and hides the rest of its root" (`test/client/frame/page/thing.test.ts`).
- **Confirm:** on a copy of the lab's draft, the tab carried onto the board shows its whole text at the size it had in the page.

### KB-346 · The layout's lines under a section's purpose never reached its maker

- **Seen:** 2026-12-17, kitvas-lab. In 129 of 582 sections the layout held text that the saved context left out, about 108 000 characters. Example: `banking-kitvas-ui` v1, section `accounts`: the layout says the balance is the largest text of the page and the three cards share one height; the saved context holds only `"purpose": "what the person has."`.
- **Cause:** `parseLayout` kept the `Purpose:` and `Components:` lines and dropped every other line of a section without a word, and `kitvas layout` called the file valid. Composers write the composition as bullets under `Purpose:`.
- **Fix:** `LayoutSection.details` holds the other lines of a section as written (`src/drafts/domain/layout.ts`), and `section.details` carries them into the section's context (`src/drafts/app/context.ts`); the outline keeps the one-line purpose. The layout scaffold and `skills/compose/SKILL.md` tell the composer to write the composition under the two lines.
- **Closed:** by `test/drafts/domain/layout.test.ts` ("the lines of a section besides its two reach details in order, without comments") and `test/drafts/app/context.test.ts` ("the text under a purpose is in its section context and not in the outline"), red first.
- Confirm: the next compose of a page whose layout has bullets under `Purpose:`; the saved context's `section.details` holds them.

## Fixed

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.

### KB-362 · The original's screenshot of a tall page was only its first screen (fixed 2026-12-21)

- **Seen:** a rework of a real page: `before/shots/1280.png` was 1280 x 900, while `390.png` held the whole page.
- **Cause:** the survey asked for a full-page shot only when the page was at most `PAGE_HEIGHT_MAX` (8000 px) tall, so a taller page gave one window, without a word.
- **Rule:** the original is shot whole however tall it is, in parts like a draft's, and a blocked page still writes nothing.
- **Fix:** `surveyIn` (`src/checks/adapters/scan/playwright-survey.ts`) takes its shot last with `takeShot` (`src/checks/adapters/browser/tall-shot.ts`, which now takes the shot's options), and the parts stay in `before/shots/parts/`. `skills/rework/SKILL.md` names them.
- **Closed:** by `test/checks/adapters/scan/playwright-survey.test.ts` ("a tall page is shot whole, with its parts beside the shot").

### KB-361 · A grey box with a small icon in it was no placeholder (fixed 2026-12-21)

- **Seen:** a rework of a shop's product page: the new version drew all 17 pictures as grey frames with a small icon, `ui/placeholder-media` gave 0 findings (the original gave 2), and `ux/before-problems` counted the rule as fixed.
- **Cause:** `placeholderBoxes` skipped every box whose subtree held an `svg`, whatever its size.
- **Rule:** an `svg` is the picture of a box only when it takes at least 40% of the box's width or height (`iconShare`). A neutral box with only smaller svgs in it is a placeholder; text, `img`, `video`, `picture`, `canvas`, a node with `image` and a background image keep a box exempt at any size.
- **Fix:** `placeholderBoxes` (`src/checks/domain/rules/ui-look.ts`) and `UI_PLACEHOLDER_MEDIA.thresholds.iconShare`; the message and hint of the rule say a small icon is no picture (`locales/en.json`).
- **Closed:** by `test/checks/rules/ui-look.test.ts` ("placeholder-media fires on boxes whose only content is a small icon", "placeholder-media is silent where an svg takes 40% of the width or the height", "placeholder-media is silent where a small svg stands beside text or an image", "wireframe counts its media signal for boxes with a small icon").

### KB-360 · A page that shows different things on a phone and on a laptop failed its own protected list (fixed 2026-12-21)

- **Seen:** reported by the owner, from a rework of a real page: a search field with one label at 390 px and another at 1280 px gave a finding at each width, though the original does the same.
- **Cause:** the list kept no width, and each item was asked for at both.
- **Rule:** an item is asked for at the widths at which the check finds it on the original. A link is asked for at both, because a closed menu hides it on a phone and the capture opens nothing. What the check finds at no width of the original is listed apart.
- **Fix:** `InventoryItem.held` (`src/checks/app/start-rework.ts`), `ProtectedItem.widths` and `proposeProtected` (`src/checks/app/propose-protected.ts`), and `unfound` in `kitvas rework propose`.
- **Closed:** by `test/checks/adapters/scan/rework-invariant.test.ts`: a page's own markup passes the list proposed from it.

### KB-359 · A logo drawn as an inline svg never matched the brand on the protected list (fixed 2026-12-21)

- **Seen:** reported by the owner, from a rework of a real page: a logo `svg` inside a link named "Go to the home page" was reported missing in every version.
- **Cause:** the check looked for the brand's name on the svg as if it were an action itself, and an svg's own name (`aria-label`, `title`) was not read.
- **Rule:** a drawn svg or image goes by its own name and by the name of the nearest link or button it stands in.
- **Fix:** `FactNode.svgName` (`src/checks/adapters/facts/playwright-facts-controls.ts`) and `drawnNames` in `src/checks/domain/rework/rework.ts`.
- **Closed:** by the three tests "a brand drawn as an svg ..." in `test/checks/rework/rework.test.ts`.

### KB-358 · An element with `display: contents` hid everything in it (fixed 2026-12-21)

- **Seen:** reported by the owner, from a rework of a real page: the header's links in a row styled `display: contents; overflow-x: auto` were reported missing (`ux/protected`), and other checks skipped them.
- **Cause:** such an element has no box, so its measured size is 0 by 0, and "1 px or less with its overflow cut" read it as hiding what it holds.
- **Rule:** an element with no box clips nothing.
- **Fix:** `hides` in `src/checks/adapters/facts/playwright-facts-walk.ts`.
- **Closed:** by the test "an element with no box hides nothing" in `test/checks/adapters/facts/playwright-facts-visibility.test.ts` (fixture `test/fixtures/checks/no-box.html`), red before.

### KB-357 · `kit new` refused a design system that lies outside the folder kitvas runs in (fixed 2026-12-21)

- **Seen:** reported by a person: nobody could keep the kits of several repositories in one place.
- **Cause:** a source had to lie inside the project (ADR 0030).
- **Fix:** a source may carry a `root` (ADR 0162).
- **Closed:** by `test/kit/source-place.test.ts`, `test/render/adapters/project-packages.test.ts` and `test/cli/kit/kit.test.ts`. Measured on a system beside an empty folder: new, compile, verify, a draft with its check and the hand-off back work, and none of its 154 files changed.

### KB-356 · `kit exports` listed the icons of a kit as components still to learn (fixed 2026-12-21)

- **Seen:** reported by a person: 208 open, 206 of them icons, so the learn skill could never call such a kit complete.
- **Cause:** `kit exports` listed the icons a kit covers by its `icons` entry, `part` gaps and helpers as open.
- **Rule:** the icons a kit covers, a part only its parent uses and a helper are not components still to learn.
- **Fix:** in `src/checks/domain/kit/exports.ts` and `src/checks/app/kit-exports.ts`.
- **Closed:** by `test/checks/kit-exports.test.ts`. Measured in the lab: IBM Carbon 261 of 261, MUI 125 of 125.

### KB-355 · A repo kit whose example needs a helper of another package did not draw (fixed 2026-12-21)

- **Seen:** a repo kit whose example needs a helper of another package (`toast` of sonner): the helper was taken as a path of the project, the page of examples did not build, and the trial went on with the page of the build before, so its answers were about old examples.
- **Rule:** a helper may come from a package the kit declares, and a page of examples that does not build is an error, never an old page.
- **Fix:** `helperKind` in `src/kit/domain/sources.ts`; the helper's package joins `runtime.packages` in `src/kit/app/compile-described.ts`; `KIT_INVALID` when the page does not build, in `src/checks/app/draw/draw-examples.ts`.
- **Closed:** by `test/kit/sources.test.ts` (`helperKind`) and `test/checks/draw/draw-examples.test.ts` (`KIT_INVALID`). Measured on shadcn-ui from the lab: 24 components that did not draw before, 5 after.

### KB-354 · Installing the plugin warned that eight packages of `package-lock.json` were not installed (fixed 2026-12-21)

- **Seen:** the owner, installing kitvas on another computer: Claude Code said it had left packages out, because the entry `node_modules/sass-embedded-linux-arm` has an unreadable libc list. kitvas still worked: its SessionStart hook installs its own packages with `npm ci`.
- **Cause:** the eight Linux packages of `sass-embedded` publish `"libc": "glibc"` (or `"musl"`) as one word. npm copies it into the lockfile as it is, and Claude Code reads only a list.
- **Rule:** every `os`, `cpu` and `libc` of `package-lock.json` is a list.
- **Fix:** the eight entries are lists. npm writes the word again when it next rewrites those entries, and the test then says which ones to change.
- **Closed:** by `test/guards/lockfile.test.ts`, red first with the eight entries; `npm ci --dry-run` takes the file. Not checked: an install of the plugin on a computer without it.

### KB-353 · `kit compile` of a large React kit took longer than five minutes (fixed 2026-12-20)

- **Seen:** plan 54, measure t16 in the lab: Chakra UI took 953 s. The owner's rule is at most 5 minutes a kit, with nothing drawn changed.
- **Cause:** measured on Chakra, the pages took most of the time.
  - A round opened up to 8 own variants of each failing component, and a page whose example did not show was closed, so each failing variant paid a new browser context and a cold load of a 4.6 MB bundle.
  - The provider ids were worked out again for every failed variant, and a declared prop's doc and tags were read again for each use.
  - Each page's files went through the browser's routing, which also turns off its HTTP cache.
- **Rule:** a compile may reuse what it already drew and read, as long as what it draws does not change.
- **Fix:**
  - the trial tries one own variant of a component a round, in a fixed order;
  - the provider ids are worked out once a round;
  - inspect keeps every page whose example answered, shown or failed, and reads a page in one evaluate;
  - the type reader caches a declared prop's doc, tags and holder by its declarations;
  - the page server (ADR 0158);
  - a warm page that keeps the package loaded and draws each example first, where only a `failed` answer is final, and one browser session for the whole trial (ADR 0160).
- **Closed:** by `test/compile/front/react/trial.test.ts` and `test/kit/compile/compile-trial.test.ts` (one own variant a round, the providers once a round), `test/checks/adapters/browser/inspect-keep.test.ts`, `test/kit/adapters/type-reader.test.ts` and `test/checks/adapters/browser/page-server.test.ts` (with a kept-page session test for the `/favicon.ico` answer).
- **Measured:** all 8 lab kits' kit.json are byte-identical to the pre-speed baseline. Compile seconds, before and after: MUI 234 and 46, Mantine 212 and 77, Chakra 953 and 221, Ant Design 65 and 51, Primer 115 and 74, Carbon 123 and 61, Fluent 83 and 57, shadcn/ui 349 and 127. With KB-352's fix, which judges the provider again each compile, Mantine takes 105 s and Chakra 271 s. `kit verify` takes 14 to 51 s a kit.
  - With the warm page and one session per trial (ADR 0160), kit.json byte-identical again, compile seconds: MUI 40, Mantine 62, Chakra 141, Ant Design 45, Primer 62, Carbon 56, Fluent 47, shadcn/ui 83. Before it (warm page off): 45, 108, 269, 50, 75, 60, 53, 125. With the warm page and a session per round: 57, 99, 174, 67, 97, 77, 72, 118.

### KB-352 · `kit compile` kept a provider the trial had once chosen and never judged it again (fixed 2026-12-20)

- **Seen:** plan 54, in the lab: after a noisy run MUI kept `CssVarsProvider` and Fluent kept `FluentProvider`, and later compiles gave a different kit.json from a clean one.
- **Cause:** `kit compile` kept `runtime.providers` from the last kit.json, so a provider the trial chose looked like the kit's own and the trial was skipped for good.
- **Rule:** a value the compiler chose is not the person's, so the next compile decides it again.
- **Fix:** in `src/kit/app/compile-described.ts`, a kit provider equal to one of the compiler's candidates, as the compiler offers it, is the trial's pick. The next compile drops it, so the root's providers come in, or the trial judges again. A provider a person changed (another prop, `themes`) stays.
- **Closed:** by `test/kit/compile/compile-described.test.ts`, red first. In the lab, MUI and Fluent from a stuck kit.json are back to the baseline, byte for byte.

### KB-351 · Single examples of eight React kits did not draw, cause not read (fixed in part 2026-12-20)

- **Seen:** plan 53, the lab's eight React kits after `kit compile`: 141 examples with issues at t14.
- **Cause:** several, read in plan 54: a part outside the holder whose context it reads, a part outside the tags its element needs (`<div>` in a table), a required prop with no value, a deprecation notice that failed the example, and a provider kept for the font.
- **Rule:** the causes are covered by the rules of KB-347 to KB-350.
- **Fix:** ADR 0159.
- **Closed:** by the tests named in KB-347 to KB-350. Measure t16, examples still open per kit: MUI 2 (Autocomplete: `renderInput` needs the props bag; StepContent: needs `orientation="vertical"` on an ancestor), Mantine 2 (ColorSchemeScript draws only a script; ToolbarToggleItem), Chakra 51, Ant Design 6 (among them QuarterPicker, which says "legacy usage", and TreeTreeNode, with two real warnings), Primer 1 (TableRowSelection), Carbon 1 (Tooltip), Fluent 1 (MessageBarGroup), shadcn/ui 0: 64 in all, where t14 had 141. Chakra's open ones include Toaster and the Toast parts (a toast appears only after a call) and the Combobox parts that need an `item`.

### KB-350 · The step that kept a provider for the page's font judged it on the first page only (fixed 2026-12-20)

- **Seen:** plan 53. MUI kept `CssVarsProvider` and GitHub Primer kept `ThemeProvider` for the font, and the system page sheet was written anyway.
- **Cause:** the step in `src/kit/app/compile-trial.ts` judged the font on the first page alone.
- **Rule:** a provider is kept by what it draws, not by a font the page sheet already gives.
- **Fix:** the step is deleted (ADR 0159).
- **Closed:** by `test/kit/compile/compile-trial.test.ts` ("no provider is kept for the font alone", the old test replaced). Fresh compiles in the lab: MUI and Primer keep no provider.

### KB-349 · A holder named for its items was not found by the name family (fixed 2026-12-20)

- **Seen:** plan 53. The family by prefix made shadcn/ui's `ResizablePanelGroup` a child of `ResizablePanel`, when it is the holder of `ResizablePanel` and `ResizableHandle`. MUI's Tabs hold Tab ("RovingTabIndexContext is missing").
- **Cause:** the name family reads a longer name with the same prefix as a child.
- **Rule:** a part that reads a context nobody above it provides needs to stand inside a component whose drawn tree provides that context, whatever the names.
- **Fix:** the catalog page numbers the contexts and notes the ones read with no provider and the ones each kit component provides (`client/frame/page/react/`), and the trial tries the part inside such a component (ADR 0159).
- **Closed:** by `test/compile/front/react/trial.test.ts`, `test/render/catalog-mount.test.ts` and `test/checks/adapters/browser/playwright-browser.test.ts`, with invented components of two shapes. Measured: MUI Accordion and Tab, and shadcn/ui, now draw.

### KB-348 · A component the package deprecates only at run time was not marked in the kit (fixed 2026-12-20)

- **Seen:** plan 53, Ant Design: BackTop, ButtonGroup, DatePickerQuarterPicker, DropdownButton, List, StatisticCountdown, Menu and its parts, TreeTreeNode. The package warns when they draw, and its types say nothing.
- **Cause:** the front end dropped a deprecated part from its parent's example only when the types say so, and a notice failed the example.
- **Rule:** a notice names what it deprecates, as a dotted name equal to the component's import path. The package's owner tag and the names a notice offers as replacements name nothing deprecated.
- **Fix:** a deprecation notice no longer fails an example, a component the notice names is marked `deprecated`, and a variant whose notices mark another component did not draw (ADR 0159). A draft's console finding stays.
- **Closed:** by `test/checks/page/page.test.ts`, `test/checks/draw/draw-examples.test.ts`, `test/checks/verify/page-steps.test.ts` and `test/kit/compile/compile-trial.test.ts`. Confirmed in the lab at t17: Tabs, Mentions, Breadcrumb and Timeline are not marked, and their replacements are not marked.

### KB-347 · A required prop whose value a function of the same package makes was left empty in the compiled example (fixed 2026-12-20)

- **Seen:** plan 53, Chakra: about 90 examples open, in the Combobox, Select, Listbox, Command and Tree families and six Toast parts. A `collection` is what `createListCollection({ items })` returns.
- **Cause:** the trial bound a required prop to a value the same module exports, for providers, but not to what a function of the package returns.
- **Rule:** a prop's value can be made by the function of its package that returns exactly its type.
- **Fix:** the type facts carry each function's return family and first parameter; an example writes `name={maker({ … })}`, with the maker's required params filled by the same rules, `{}` for an object that takes an empty one, and `[]` for an array a maker takes (`createFileTreeCollection([])`). Measured: `createListCollection`, `createSystem()` and `createFileTreeCollection([])` are written.
- **Closed:** by `test/kit/adapters/type-reader.test.ts`, `test/compile/front/react/example.test.ts`, `test/compile/front/react/describe.test.ts` and `test/kit/compile/compile-described.test.ts`. Chakra went from 99 open at t14 to 51 at t16.

### KB-345 · `ux/form-refused` filled a field with a day no calendar holds

- **Seen:** `travel-booking-carbon` in kitvas-lab (2026-12-17), a date field with the placeholder `d mmm yyyy` and a `pattern` for a day such as `12 Dec 2026`.
- **Cause:** `askForms` (`src/checks/adapters/facts/playwright-forms.ts`) put a digit in place of every letter of a placeholder, so it typed `1 111 1111`. Three letters of a month or a day stand for a name.
- **Fix:** a field whose placeholder holds `mmm` or `ddd` is left alone, like one that shows no format.
- **Closed:** by `test/checks/adapters/facts/playwright-forms.test.ts` ("a field whose pattern refuses the format its placeholder shows is refused; a matching one is not", red first with the field `Arrival`).
- To confirm in kitvas-lab: the field of `travel-booking-carbon` takes no typed day now, so the next draft with such a placeholder shows it.

### KB-344 · `a11y/state-contrast` read 1.0:1 for a text only a screen reader gets

- **Seen:** `revenue-overview-antd` in kitvas-lab (2026-12-17), four `fix` findings on its tabs.
- **Cause:** with keyboard focus Ant Design puts "Tab 1 of 4" into the tab, in a box of no size with `opacity: 0`. `readTexts` (`src/checks/adapters/facts/playwright-states.ts`) left out a hidden text by `visibility` and by its boxes, not by opacity, so the text's colour came out as its ground's.
- **Fix:** a text whose own or any ancestor's opacity is 0 is not read. One that fades to a low opacity still is.
- **Closed:** by `test/checks/adapters/facts/playwright-states.test.ts` ("a text drawn with no opacity is not read, and one that fades with focus is", red first).
- Confirmed in kitvas-lab (2026-12-17): the check of `revenue-overview-antd` went from four `fix` findings to none.

### KB-343 · `a11y/graphic-contrast` asked for a fix on an area chart with a pale ground under a clear line

- **Seen:** kitvas-lab (2026-12-17), in 6 of 9 dashboards of one brief (`revenue-overview-antd`, `-mantine`, `-chakra`, `-fluent`, `-primer`, `-carbon`): an SVG line at 3:1 or more with an opaque pale area under it is a `fix`.
- **Cause:** `graphicShare` (`src/checks/domain/page/graphics.ts`) weighs every opaque pixel the same. The area has many more pixels than the line, so most of the graphic counts as faint, though the line alone carries what the chart says. The same area drawn with a low `fill-opacity` is not opaque and is not counted, so the same picture passes or fails by how its colour is written.
- **Fix:** when the pixels that stand out span `reach` (0.75) of the graphic's width and height by themselves, they carry it and its faint part does not count. On the nine dashboards the line spans 98% or more of the width and 81% to 100% of the height.
- **Closed:** by `test/checks/page/graphics.test.ts` ("a clear line that runs over a whole chart carries the pale area under it", red first, and "a pale graphic with one dark spot still reads under the ratio").
- Confirmed in kitvas-lab (2026-12-17): the pass on the charts of `revenue-overview-primer`, `-mantine` and `-carbon`, with their area drawn opaque and pale again, gives no share to flag; without the rule it called 98% or more of their pixels faint.

### KB-342 · A draft in a kit with no page reset has the browser's 8 px white frame

- **Seen:** `product-page-fluent` in kitvas-lab (2026-12-17): the top bar and the grey band stop 8 px from the window's edges. `@fluentui/react-components` ships no style for `body`; a Fluent app sets it itself.
- **Cause:** `pageHtml` (`src/render/domain/page.ts`) wrote a page with no style of its own, so `body` kept the browser's margin wherever the kit's sheet does not reset it.
- **Fix:** the page carries `body { margin: 0; }` before the kit's sheet, so a kit that styles `body` still wins.
- **Closed:** by `test/render/mount.test.ts` ("the page has no browser margin, and the kit's own sheet comes after that and wins"), red first.
- Confirmed in kitvas-lab (2026-12-17): in `product-page-fluent` and `revenue-overview-fluent` the top bar reaches both edges.

### KB-324 · Overlay and Swipe left the one card off to the side of the canvas (fixed 2026-12-13)

- **Seen:** in Overlay and Swipe the canvas shows one card (the compared card lies over the current one), but it stayed where it stood beside the compared card, so half the canvas was empty. The owner's screenshot: width 1328, zoom 52%.
- **Seen:** 2026-12-13: still off-centre in the lab (v6 against v5, 390 px at 100% and 1280 px at 75%); the first fix only asked the canvas to scroll.
- **Cause:** the canvas can only scroll, and the sizer had no room right of the right-hand card, so the browser clamped the scroll and the card stayed off the pane's middle.
- **Fix:** while Overlay or Swipe is laid, the compare code scrolls the pane (horizontal only) to put the current card's centre in its middle and gives the sizer the room that needs; Side by side or Esc removes the room and gives the scroll back. "Compare with the element" keeps its view. Code: `centreCard` and `mountCompare` in `client/studio/canvas/overlay.ts`.
- **Closed:** "overlay and swipe put the current card's centre in the pane's middle" and "side by side and Esc give the scroll back and remove the room" (`test/client/studio/canvas/overlay.test.ts`), red on the old code and green on the new.
- **Confirmed:** 2026-12-13 in the lab's studio, kitvas-landing v6 against v5: the card's centre 0 px off the pane's middle in Swipe and Overlay at 390 px (100%), 1280 px (fit) and 1280 px (75%), and Esc gave the view back each time; the owner checked it too.

### KB-335 · A skill's search for stray files walked every file under node_modules (fixed 2026-12-11)

- **Seen:** 2026-12-11 in kitvas-lab, which has no git. After its makers ended, the compose skill ran its stray-file search, `find . -type f -newermt "<the time>" -not -path "./.kitvas/*" -not -path "./node_modules/*" -not -path "./.git/*"`. Two runs went on for about an hour, and they were stopped by hand.
- **Cause:** `-not -path` only filters what find prints. find still walks every file under `node_modules` and `.kitvas`. The same command sat in `skills/compose`, `craft`, `learn` and `rework` (`SKILL.md`).
- **Fix:** the four skills now run `find . \( -path ./.kitvas -o -path ./node_modules -o -path ./.git \) -prune -o -type f -newermt "<the time>" -print`. `-prune` never enters those folders. To stay within the rules budget, the next sentence lost one word ("Name each to the person in one line").
- **Closed:** "skills: a find for new files prunes .kitvas, node_modules and .git instead of filtering them" (`test/guards/skills.test.ts`). Every `find .` line with `-newermt` in a skill must prune the three folders and must not use `-not -path`. It failed first on all four skills and now passes.
- **Measured:** in kitvas-lab the new command takes 0.7 s.

### KB-318 · `ux/protected` reported a header link in a closed menu at 390 as missing (fixed 2026-12-09)

- **Seen:** the owner's lab rework of the kitvas home page (2026-12-09), all five directions and the joined draft `kitvas-home-directions`. At 390 the header's links "Features", "Runs locally" and "GitHub" sit in the kit's `Menu`, closed at rest, and each was a `fix` finding "The protected item … is missing"; at 1280 the same links passed. No patcher could fix it without dropping the menu.
- **Cause:** `haystack` in `src/checks/domain/rework/rework.ts` read only the nodes the page drew at rest, and a closed menu draws no items; the `press` pass, which opens menus, runs only at 1280.
- **Fix:** a new pass, `reveal` (`src/checks/adapters/facts/playwright-reveal.ts`), runs at 390 and 1280: it opens each opener (a button with `aria-haspopup` or `aria-expanded="false"`, a closed details' summary), keeps the text the page then shows (`PageFacts.revealed`) and closes it again. `ux/protected` counts that text as on the page.
- **Closed:** "an item the page shows once an opener is used, such as a link in a closed menu, is not missing" and its twin "an item neither on the page nor behind an opener is missing" (`test/checks/rework/rework.test.ts`), "the reveal pass reads what a menu, a disclosure and a details show, and closes them again" (`test/checks/adapters/facts/playwright-reveal.test.ts`).
- **Checked in the lab (2026-12-09):** `kitvas check kitvas-home-directions` gave no `ux/protected` finding; the three at 390 are gone, the other findings are the ones it had before.

### KB-308 · Picking a value from a list in the Properties pane closes the pane in a narrow window (fixed 2026-12-08)

- **Seen:** while checking KB-307 (2026-12-08), on the old code: in a window narrower than 1100 px the Properties pane opens over the canvas. Picking a value from any list in the pane (a prop's list, a style value's list) closed the pane, and the person had to open it again from its rail for the next change.
- **Cause:** `client/studio/shell/panels.ts` closed the overlay pane on a `pointerdown` outside it, except inside `[data-edit="menu"], dialog, [data-open-pane]`. The select's list box is appended to `document.body` (`client/studio/ui/select/select.ts:283`), outside the pane, so a press on an option counted as outside.
- **Fix:** a press in the list a select opened is no press outside the panel over the canvas, as the context menu, a dialog and what opens a pane already are not. The rule is one pure function, `belongsToPanel` in `client/studio/shell/layout.ts`, which `client/studio/shell/panels.ts` calls in its `pointerdown` handler in place of the inline selector.
- **Closed:** "a press in the list a select opened is not outside the panel over the canvas" (`test/client/studio/shell/layout.test.ts`): it failed on the old rule (the selector without the list) and passes on the new (24/24).
- **Checked live (2026-12-08):** on a copy of the lab's `email-client-fluent` at 768 px, Properties open over the canvas, an avatar in the inbox list: picking cranberry from its colour list kept the pane open (the row shows cranberry); a press on the empty canvas still closed it.
- **Confirm:** in the lab, in a window narrower than 1100 px, open Properties over the canvas and pick a value from a list there: the pane stays open.

## Known from before (in the memory file `kitvas-next-steps`)

- `nestInRoot` (review 2.7, second half).
- After the undo of a step that made the selected element, the props panel asks about the gone id: two 404 lines in the console.
- `playwright-press.test.ts` "the press pass tells what each kind of control did" went red 3 of 3 times beside a running carry sweep; green alone.
