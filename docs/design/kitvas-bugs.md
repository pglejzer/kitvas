# kitvas bugs found while using it

**Count (2026-12-06):** 53 open · 200 fixed · 3 known from before.

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading. An open one is `KB-NNN`, and it keeps that id when it is fixed. The eight fixed before ids existed are `KF-NN`. A new entry takes the next `KB` number (the highest in this file plus one); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

### KB-001 · Press pass: a button that leaves the page ends the pass silently

- Seen: `kitvas-showcase` v1, first check (2026-11-30). The top bar's Install was a `Button` whose click set `window.location.href`. The press pass pressed it first, the page navigated away, and the pass ended there (`pressPass`: "A page that navigated away has lost the list"). No control after it was used, and nothing in the findings said that the pass stopped early, so the first check looked clean while most controls were never pressed.
- Wanted: a finding (or a note in `checks.json`) that names the control that left the page and says how many controls were not used; or the pass goes back to the page and goes on.
- Code: `src/checks/adapters/facts/playwright-press.ts` (`pressPass`).
- Fixed in code by plan 36 (2026-12-01): a use that leaves the page ends the pass and says so, with the control and how many were not used (`ux/press-stopped`, a review) (`src/checks/adapters/facts/playwright-press.ts`, `src/checks/domain/rules/ux-uses.ts`); tests: "a use that leaves the page ends the pass and tells how many controls it left unused" (`test/checks/adapters/facts/playwright-press.test.ts`), "press-stopped: a use that left the page is a review naming the control and how many were not used", "press-stopped: a pass that ran to its end gives nothing" (`test/checks/rules/ux-uses.test.ts`); not closed: the lists of `.superpowers/sdd/plan-40/measure/summary.md` for `kitvas-showcase`, the draft of this entry, hold no `ux/press-stopped`, and no ledger line shows the Install button found.

### KB-004 · kitvas UI kit: Search has only a hidden label, and the checks flag it

- Seen: `kitvas-showcase` v1. The kit's `Search` hides its label on purpose, and kitvas's own `ux/visible-label` (R-COMPOSE-31) then reports every draft that uses it. A draft that adds a visible `<label for>` gets the name read twice ("Search prototypes Search prototypes").
- Wanted: decide one rule: `Search` gets a visible label option (`labelHidden={false}`), or the rule treats the kit's Search as a known kit-internal case.
- Code: `kits/kitvas-ui/tsx/input/Search.tsx`, `src/checks/domain/rules/` (visible label).
- Fixed in code by plan 36 (2026-12-01), with `KB-021` (one cause): `ux/visible-label` accepts a search field that has an accessible name and a placeholder (`src/checks/domain/rules/ux-forms.ts`); tests: "visible-label accepts a search field with a hidden label and a placeholder", "visible-label twin: a search field with no name is still reported" (`test/checks/rules/ux-forms.test.ts`); not closed: its own case, `kitvas-showcase` v1, has no `ux/visible-label` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`; the same cause on `kitvas-changelog` is gone (see `KB-021`, part a).

### KB-007 · Images in styles are always inlined, so a draft cannot lazy-load them

- Seen: `kitvas-showcase` v1. R-COMPOSE-26 says images are `url(../img/<file>)` in a section's styles, and the bundler inlines every such file as a data URL (`src/render/adapters/esbuild-bundler.ts`, `ASSETS`), so all images of a page load at once inside the CSS. A gallery had to use plain `<img src="../img/…" loading="lazy">` (served from `build/img/`) against the letter of R-COMPOSE-26.
- Wanted: R-COMPOSE-26 allows `<img>` with a `../img/` address for pictures that come from data, or images in styles stop being inlined above a size.
- Fixed in code by plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): rule text only. R-COMPOSE-26 of `reference/compose.md` allows `<img src="../img/<file>" loading="lazy">` for a picture that comes from data (a gallery, avatars), and a background or decoration stays in styles. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.

### KB-008 · `ui/line-length` on a kit component's paragraph gives the kit hint, which hides the count

- Seen: `kitvas-showcase` v1, `Intro.tsx` note (class `intro__note`), only at 768 px, after two rounds that set the max width.
- **Read on the saved build (2026-12-01): the rule is right.** The paragraph has `max-width: 640px` (the kit's `size.measure`) and 15 px text; its three lines hold 92, 87 and 35 characters, and `TextFacts.longest` says 93. The limit is 80. The rule reads the right box.
- What is wrong is beside the rule:
  - The kit's one measure token is too wide for the kit's own text: `KB-103`.
  - The paragraph is the root of the kit's `Text`, so the finding takes the kit hint ("This comes from inside the kit component Text. Do not restyle it"). The count is lost, and the width is the draft's own layout, which the draft can change.
- Wanted: `ui/line-length` keeps its own hint with the count on a kit component's text, as `ui/narrow-column` does (`kit: 'keep'`).
- Code: `src/checks/domain/rules/ui-type.ts` (`lineLength`).
- Plan 36, wave 2, agent N.
- Fixed in code by plan 36 (2026-12-01): `ui/line-length` keeps its own hint with the count on a kit component's paragraph (`kit: 'keep'`, `src/checks/domain/rules/ui-type.ts`); the kit's measure is `KB-103`, fixed in plan 40. Tests: "line-length: a too wide paragraph of a kit component keeps its own hint with the count", "line-length: a comfortable paragraph of a kit component gives nothing" (`test/checks/rules/ui-type.test.ts`); not closed: the lists of `.superpowers/sdd/plan-40/measure/summary.md` hold no change of `ui/line-length` on `kitvas-showcase`, the draft of this entry, so the new message was not seen on it.

### KB-014 · The start page says "5 to fix", the draft page opens with nothing to fix

- Seen by the owner (2026-11-30): the start page's cards of `kitvas-showcase-demo` ("5 to fix") and `kitvas-compare` ("3 to fix"); opening either shows an empty Checks list.
- Why: the card counts every finding of `checks.json`; the draft page opens in the default state at one width and lists only the findings of that state and width (`findingsFor`, `src/studio/views/status.ts:84`). These "to fix" findings were seen only in `error-network`, so the list is empty and the rest is one quiet line, "{count} more in other widths or states." (`studio.notes.elsewhere`, `src/studio/pages/draft/notes.ts:203`), which names neither the states nor that some of them are to fix, and offers no way to go there.
- Fix idea: the elsewhere line says how many are to fix and in which state and width, as links that switch the page to it (the state and width links exist already); or the page opens on the first state with a to-fix finding. (Here the 5 and 3 are also the false `ux/keeps-input` findings above.)
- Fixed in code by plan 36 (2026-12-01): the draft page's "more elsewhere" line names up to three places (state and width) with their to-fix counts as links that switch the page there (`findingsFor` in `src/studio/views/status.ts`, `src/studio/pages/draft/notes.ts`); tests: "five findings to fix seen only in another state are one place, with its state and width", "the places are listed with the most to fix first, a finding counted in each place it was seen", "nothing seen elsewhere is an empty list: a file finding holds everywhere" (`test/studio/views/status.test.ts`), "the line of other places links to each one, the most to fix first, and says what is there", "more than three places are three links and a count of the rest", "with nothing elsewhere the line is absent" (`test/studio/pages/draft/notes.test.ts`); not closed: the start page and the draft page of a lab draft were not opened at 390, 768 and 1280 px, and no link of the new line followed, in either ledger (`npm run sweep:layout`, 74 states, 0 with problems, checks layout and not this count).

### KB-015 · No check sees sections whose content starts at different left edges

- Seen by the owner on `kitvas-compare` v1 (2026-11-30, a wide window): the intro's heading, the compare workspace and the method section start at different x. Measured: at 1280 px intro 40 / compare 32; at 1440 px 120 / 32; at 1720 px 260 / 140. The check reported nothing about it.
- Why it passes: `ui/stray-edge` (`src/checks/domain/rules/ui-layout.ts:207`) compares only blocks of one parent and only offsets of 2 to 4 px (`UI_STRAY_EDGE.thresholds`), so two sections' columns are never held to each other and a 8 to 120 px offset is out of its range. The gap grows above 1280 px, where only `DEEP_WIDTH_RULE_IDS` run (`src/checks/domain/rules/index.ts:34`), and no edge rule is among them.
- Fix idea: a page rule that takes each section's content edge (the left of its first text or frame) and reports a section off the edge most sections share, at every measured width including the deep ones; with a test of two sections of different columns.
- Fixed in code by plan 36 (2026-12-01): the new rule `ui/section-edges` (a review) takes each section's content edge and reports a section off the edge most sections share, at every measured width, the deep ones too (`src/checks/domain/rules/ui-edges.ts`); tests: "section-edges: a section at 40 px among two at 32 px is reported with both edges", "section-edges: sections that all start at 32 px give nothing", "section-edges: a centred hero among sections at 32 px gives nothing", "section-edges: the offset is reported at a deep width as well" (`test/checks/rules/ui-edges.test.ts`); not closed: `kitvas-compare` has no `ui/section-edges` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`; the one that came on `kitvas-landing` is `KB-109`, a false one.

### KB-016 · No check sees a word broken inside itself, or a squeezed table column

- Seen by the owner on `kitvas-docs` v1 (2026-11-30): in the docs' tables words break in the middle (`/kitvas:compo|se`, `security/re|quest-checks.ts`, `v5.0.0-|3.5.1`), a one-letter column is as wide as a text column and the text columns are squeezed to a few words a line. The check reported nothing about it.
- Why it passes: `ui/narrow-column` (`src/checks/domain/rules/ui-narrow.ts:63`) needs a block of at least 3 lines whose longest line is under 25 characters (`UI_NARROW_COLUMN.thresholds`); a cell of two lines (`/kitvas:compo` + `se`) is below it, and no rule looks for a line that ends inside a word (no hyphen, the next line starting with letters of the same word).
- Fix idea: a rule that reports text whose line breaks fall inside a word (from the text's line boxes, or by comparing the rendered lines with the words), and a table rule that compares each column's width with its content (a column far wider than its longest cell next to one that wraps every few words); tests with a squeezed table and a code cell that breaks.
- Fixed in code by plan 36 (2026-12-01): a: the new rule `ui/broken-word` reports a text whose line break cuts a word, with the word (`src/checks/domain/rules/ui-tables.ts`, the fact `broken` from `src/checks/adapters/facts/playwright-facts-text.ts`). b: the new rule `ui/squeezed-column` reports a table column far wider than its text beside one that wraps every few words (`src/checks/domain/rules/ui-tables.ts`). Tests: "broken-word: a text whose line break cuts a word is reported with the word", "broken-word: lines that end at a hyphen or at a space give nothing", "squeezed-column: a wide column of short cells beside one that wraps every few words is reported once", "squeezed-column: an even table gives nothing", "squeezed-column: a wide column that holds its text, beside a wrapping one, gives nothing" (`test/checks/rules/ui-tables.test.ts`); "a word the line break cuts is named with a bar at the break", "a line that ends at a hyphen or at a space cuts no word" (`test/checks/adapters/facts/playwright-facts-text.test.ts`); not closed: `kitvas-docs`, the draft of this entry, shows neither rule in the lists of `.superpowers/sdd/plan-40/measure/summary.md`; `ui/squeezed-column` came on `employee-management-angular-material` (a Leave table), `ui/broken-word` on no draft.

### KB-017 · The check sees only the first view of each state; what a link inside the page opens is never checked

- Seen: `kitvas-docs` v1 (2026-11-30). The page switches between 16 articles in place (the sidebar's links, search results, previous and next). The check sees only Quick start (and the search view of `empty`), so 15 articles, among them the Security table the owner found squeezed, were never built into a view the rules read.
- Why: the press pass uses each button, toggle group, select and search field once (docs/checks.md, Controls), but not links, also links whose click the page handles itself; a state is one view.
- Fix idea: the press pass also follows a link whose click the page prevents (in-page navigation) and runs the visit rules on the view it opens, at least at the two base widths, with a cap on how many; or a draft can name extra views for the check in `states.json`.
- Fixed in code by plan 36 (2026-12-01): with `--deep`, a views pass clicks each link the page handles itself, at most 12, reads the facts again and runs the visit rules on them, with the message "After "{view}" is opened: …"; a link the page leaves to the browser is stopped, and a note says what the cap left out (`src/checks/adapters/facts/playwright-views.ts`, `src/checks/app/browser-checks.ts`). ADR 0109. Tests: "a link the page handles opens a view, with its name and the facts read after it", "a link the page leaves to the browser is stopped: no view, the page is never left, no tab opens", "the cap holds: of 200 links the page handles, twelve open views and the rest are counted" (`test/checks/adapters/facts/playwright-views.test.ts`), "the uses run once a state at 1280: press and forms always, views with --deep, none for an option value" (`test/checks/browser-checks.test.ts`), "the forms and views passes run only when the visit asks, and say what their caps left out" (`test/checks/adapters/browser/playwright-browser.test.ts`), "what the caps of the uses left out is a note each, for the forms and for the views" (`test/checks/check-rules.test.ts`); not closed: the views pass runs only with `--deep`, and `kitvas-docs` was measured without it (68.2 s) in `.superpowers/sdd/plan-40/measure/summary.md`, so none of its 15 articles was read.

### KB-020 · No check sees content showing through a gap under a sticky bar

- Seen by the owner: `kitvas-changelog` v1 (2026-11-30). The timeline's toolbar stuck at 76 px under a site bar 57 px tall, so text scrolled through a 19 px hole between them. The checks only look at the top of each state and never scroll, so a sticky part that does not meet the one above it (or the window's top) is never seen. A check could scroll once and compare each sticky element's top with the bottom of the sticky element above it.
- Fixed in code by plan 36 (2026-12-01): the new rule `ui/sticky-gap` reports a top bar whose `top` is under the bottom of the bar above it, with the gap, using the bar's top edge the facts now read (`src/checks/domain/rules/ui-edges.ts`, `src/checks/adapters/facts/playwright-facts-text.ts`); tests: "sticky-gap: a bar at 76 under one 57 tall is reported with the 19 px", "sticky-gap: bars that meet, and one at the window top, give nothing", "sticky-gap: a floating button far under the top bar is no bar with a gap", "sticky-gap: a sticky side column that starts lower than the top bar is no bar with a gap", "sticky-gap: a wide toolbar 19 px under the top bar is reported when it is read as it is on a page" (`test/checks/rules/ui-edges.test.ts`), "a sticky bar is read with its top edge in the viewport" (`test/checks/adapters/facts/playwright-facts-text.test.ts`); not closed: `kitvas-changelog`, the draft of this entry, has no `ui/sticky-gap` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`; the one that came on `kitvas-docs` is `KB-111`, a false one.

### KB-021 · The kit's own `Search` always gets `ux/visible-label`

- Seen in `kitvas-changelog` v1 (2026-11-30). kitvas UI's `Search` hides its label on purpose (`kit-visually-hidden`; "the placeholder is the visible hint", `kits/kitvas-ui/tsx/input/Search.tsx`), and the check's `ux/visible-label` reports every use of it as a review. A page cannot satisfy both: a second, visible `<label>` for the same input doubles its accessible name ("Search the changelog Search the changelog"). Either the kit's `Search` offers a visible label, or the rule accepts the kit's search pattern (icon and placeholder).
- The same with a learned system, in `healthcare-management-carbon` v1 (2026-11-30): Carbon's own `Search` (header) and `TableToolbarSearch` hide their `labelText` by design, and the `Pagination` page select has a visually hidden "Page of 5 pages" label. The last one comes as a `fix`, though the draft cannot change a label inside Carbon's component. Every Carbon draft with a table toolbar and pagination gets them. The rule could accept a system's own visually hidden label (`cds--visually-hidden`, `kit-visually-hidden`, MUI's `visuallyHidden`) on a component from the kit.
- Part a fixed by plan 36 (2026-12-01): with `KB-004` (one cause), `ux/visible-label` accepts a search field that has an accessible name and a placeholder (`src/checks/domain/rules/ux-forms.ts`). Tests: "visible-label accepts a search field with a hidden label and a placeholder", "visible-label twin: a search field with no name is still reported" (`test/checks/rules/ux-forms.test.ts`). Lab (2026-12-02): `kitvas-changelog` (`ux/visible-label` "Search the changelog", on `Timeline:…/Search`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.
- Part b stays open: fixed in code by plan 36 (a hidden label inside a kit component is one `review` naming the kit, never a `fix`; the same hidden label outside a kit component stays a `fix`), tests "visible-label reviews a hidden label inside a kit component and names the kit", "visible-label twin: the same hidden label outside a kit component is a fix", "visible-label twin: a field with no label at all inside a kit component stays a fix" (`test/checks/rules/ux-forms.test.ts`). Lab: Carbon's `Search` and `TableToolbarSearch` reviews on `healthcare-management-carbon` are in "Gone" of the same file, but the lists do not name the `Pagination` page select, the one `fix` of this part, so not closed.

### KB-023 · `a11y/contrast-unsure` names the wrong cause for symbols

- Seen in `kitvas-changelog` v1 (2026-11-30): two code chips holding "←" and "→" were reported as text that "sits on an image, a gradient or an overlay". axe's reason is `nonBmp` (a symbol it does not measure); the chips sit on a flat raised ground. The message should follow axe's reason.
- Fixed in code by plan 36 (2026-12-01): the axe read keeps axe's own reason, and the message of `a11y/contrast-unsure` names a symbol the check cannot measure when the reason says so, keeping today's message for the ground reasons (`src/checks/adapters/browser/playwright-browser.ts`, `src/checks/domain/rules/a11y.ts`); tests: "the unsure read keeps axe reason: a symbol on a flat ground, text over a gradient" (`test/checks/adapters/browser/playwright-browser.test.ts`), "contrast-unsure names a symbol the check cannot measure; the ground reasons keep their message" (`test/checks/rules/a11y.test.ts`); not closed: `kitvas-changelog` shows no `a11y/contrast-unsure` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`, so the two chips were not seen with the new message.

### KB-026 · A scroll container reads as clipped text

- Seen in `ai-chat-workspace-shadcn` v1 (2026-11-30), after the app became one window with the thread in the kit's `MessageScroller`: `ui/clipped-text` ("Text in this <div> is cut off by overflow") on `MessageScroller` at 390, 768 and 1280 px, and `a11y/focus-hidden` on its viewport. A region that scrolls (`overflow: auto`, with a scroll bar and keyboard scrolling) does not cut text off; the rule should leave out an element whose content can be scrolled to. Every chat, inbox or app shell with a scrolling pane gets this review.
- Part b fixed by plan 36 (2026-12-01): `a11y/focus-hidden` leaves out a stop that is itself the scrolling pane, and still reports a stop under a sticky bar, a link in a scrolling pane included (`src/checks/domain/rules/a11y.ts`). Tests: "focus-hidden: a stop that is the scrolling pane itself is not hidden", "twin: focus-hidden still reports a stop under a sticky bar, a link in a scrolling pane included" (`test/checks/rules/a11y.test.ts`). Lab (2026-12-02): `ai-chat-workspace-shadcn` (`a11y/focus-hidden` on `MessageScrollerViewport`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.
- Part a stays open: fixed in code by plan 36 (`ui/clipped-text` leaves out a box that scrolls on the axis the text overflows, `src/checks/domain/rules/ui-layout.ts`); tests "clipped-text leaves out a box that scrolls on the axis the text overflows", "clipped-text still reports overflow that hides text, also beside a scroll on the other axis" (`test/checks/rules/ui-layout.test.ts`); not closed: the lists hold no gone `ui/clipped-text` on `ai-chat-workspace-shadcn`; the one gone on `enterprise-crm-antd` (a `Table` div) is another draft.

### KB-028 · A fixed overlay example gets no preview (antd Modal, Tour)

- `kit previews` wrote no picture for antd `Modal` and `Tour`: both draw in `position: fixed` outside the example's box, so the Insert pane and the kit page's first picture have nothing for them. They render fine (shot from the catalog page by hand, 2026-11-30).
- Fixed in code by plan 36 (2026-12-01): an example whose own box is empty is shot by the union of what it drew (a part fixed to the window), cut to the viewport, and the previews format number went up so older previews are made again (`src/checks/adapters/images/playwright-shoot.ts`, `src/checks/domain/kit/previews.ts`); tests: "an example whose own box is empty is shot by what it drew: a part fixed to the window", "an example that draws nothing at all still fails, and says it rendered no element", "a part fixed to the window and larger than it is cut to the window" (`test/checks/adapters/images/playwright-images.test.ts`), "the shot of an example that draws a fixed part changed, so older previews are made again" (`test/checks/kit/previews.test.ts`); not closed: `kit previews` was not run again for antd `Modal` and `Tour`, and no picture of them is in either ledger.

### KB-032 · Compose: one maker per section, with no rule for a big section

- Seen 2026-11-30 (`project-management-mantine`): step 4 of `skills/compose/SKILL.md` says "one `kitvas:maker` agent per section" and nothing else, so a whole app drawn as one section (shared state, about 11 part files under `sections/<id>/`) went to one maker, 14 steps in a row. Earlier the main agent split such sections by hand (the kitvas.com compare, demo and docs pages: two or three makers on one section) while the CRM went to one maker: the choice depends on the run, not on a rule. The learn skill has the shape that works ("everything": groups, fragment paths, `kit merge`). Compose could say: when a section lists more than a few part files, the main agent decides how many makers; the first writes `data.ts` and the section file with each part's props (the contract), then two or three write the parts in parallel, each owning its files.

### KB-042 · The `ds` usage rules never see what only a control shows

- Seen in `project-management-mantine` v1 (2026-11-30): `ActionIcon size={32}`, `Stack gap={4}`, `SimpleGrid spacing={0}` in the list view, the calendar, the drawer and the notification panel were never `ds/bad-value`, while the same values in the board (shown by `filled`) were. `usageFindings` reads what the JSX runtime recorded in each state's visit; views a person opens with a control (a segmented view switch, a drawer, a popover) are drawn only by the press pass, if at all, and their usage is not held to the catalog. The same draft's notification bell was dead (a controlled `Popover` with no toggle): `ux/dead-control` caught it only in `empty` and `error-load`, as a review.
- Fixed in code by plan 36 (2026-12-01): the `ds` usage is read after the uses of the page, so what only a control shows is held to the catalog (`src/checks/adapters/browser/playwright-browser.ts`); tests: "the usage is read after the uses: a component only a control shows is in it", "a use that leaves the page keeps the usage read before it" (`test/checks/adapters/browser/playwright-browser.test.ts`); not closed: `project-management-mantine`, the draft of this entry, has no `ds/bad-value` in the lists of `.superpowers/sdd/plan-40/measure/summary.md` (its "Came" holds `KB-117` and text-spacing findings only), so the views of the list, drawer and bell were not seen held to the catalog.

### KB-044 · `ds/unknown-prop` holds back HTML attributes a system's components pass to their root

- Seen in `project-management-mantine` v1 (2026-11-30): `role`, `tabIndex`, `onClick`, `draggable`, `onDragStart`, `onDragOver`, `onDrop` on `Card`, `Paper` and `Text` were 12 `fix` findings. Mantine (like MUI and antd) passes every attribute of its root element through, but L11 has the learner skip props inherited from HTML, and `usageFindings` (`src/checks/domain/page/usage.ts`, `OPEN_PROP`) opens only `aria-*`, `data-*` and `id`. A draft must wrap each such component in a plain `<div>` for drag and drop, a live region or a click. A kit could say which element a component's rest props reach (for example `rest: "div"`), and the rule could then accept that element's attributes and events.

- Seen again in `travel-booking-chakra` v1 (2026-11-30), with the Chakra kit: 12 `ds/unknown-prop` in check 1, among them `role` on `Box`, `Text`, `Stack` and `Input` (a `role="status"` line, a composed combobox and its options), `value` and `onChange` on `Textarea`, and `onBlur` and `onKeyDown` the maker routed through plain `<div>` wrappers because the kit's `Input` lacked them. `role` is not in `OPEN_PROP` (`^(?:aria-|data-)|^id$`), though it is as open as `aria-*`. Lab workaround: the learner added the props to the components.

- The worst case so far, in `investment-platform-mui` v1, check 1 (2026-11-30): 33 `fix` findings, all `"onClick" is not a prop of Button` (or IconButton, MenuItem, ListItemButton, TableRow, Chip). The `mui` kit (learned before L11 said "keep the props a control needs") lists no `onClick` on Button, and 91 of its 138 components list no event prop at all. `kit verify` passed it every time: nothing holds an interactive component without its events. Every draft on an older kit pays for it in fixes, or in wrappers. Lab workaround: the learner added the events to the kit.

### KB-045 · To consider: R-SLOP-20 against a kit whose own component is uppercase

- Seen in `project-management-mantine` v1 (2026-11-30): the maker cited R-SLOP-20 ("never uppercase or letter-spaced labels") and turned off the `text-transform` of every Mantine `Badge` with `.mantine-Badge-root { text-transform: none }`, though uppercase badges are part of Mantine's look. The rule is meant for labels a maker writes; it could say that a kit component's own type style stays.

### KB-047 · The editor cannot edit anything inside a section's part files

- Seen by the owner in the studio on `enterprise-crm-antd` v1 (2026-11-30): the antd `Button` "New customer" (`sections/crm/CustomersView:…`) shows every style row locked ("Kit default", Direction, Align, Gap, Radius) and its props locked.
- Cause, read in the code: the editor knows only the files kitvas names itself. `sectionScss` (`src/edit/app/structure/section-files.ts:57`) matches `src/tsx/sections/<Component>.tsx` only (`SECTION_TSX`), so for an element in `src/tsx/sections/crm/CustomersView.tsx` it returns `null`, `readOnlyReason` (`src/edit/style/ops.ts:153`) gives `not-found` and every style row is locked ("The place to write this was not found"). `sourceFiles` (same file, line 70) lists no part file either, and it feeds the edit state's ETags (`edit-state.ts:143`), the structure (`structure.ts:368`), the Kit lens and the edit routes, so moves, inserts and text edits in a part file have no file to work on.
- The build, the ids, `map` and the checks all accept part files, and R-COMPOSE-4 allows importing "the draft's own files (`./` and `../`)", while R-COMPOSE-1 says "exactly three files per section … Nothing else". An app screen whose parts share one state (the CRM, the AI chat workspace) cannot be one 500-line file and cannot be split into sections without losing that state, so the makers write parts (both showcase drafts did, by my layout), and the editor then edits only each section's root file. Universal: any kit, any draft with part files.
- Not part of the bug: in the same panel `icon` and `onClick` are locked because they are code (by design), and `type="primary"` was locked because the panel's context was "1280 and up" (the frame was 1662 px wide): a prop is edited only at All widths, Default (plan 25, tooltip `context.propOnce`). To consider: a frame at a desktop width opens with every prop locked, and only a tooltip says why.
- Part a fixed in code by plan 36 (2026-12-01): `sourceFiles` also lists every part file the build's ids name under `src/tsx/sections/<id>/` and its sheet, and `sectionScss` answers a part's own sheet, else the sheet of its section (`src/edit/app/structure/section-files.ts`); R-COMPOSE-1 of `reference/compose.md` says a section may have parts. Tests: "a part file is a source file: each part the build names is listed, with its own sheet", "an element in a part file has a sheet to write its style in: the part's own, else its section's" (`test/edit/structure/section-files.test.ts`); "a part file is a source file: the state and the structure name it once, by one ETag", "a move and a text edit inside a part file are written to that file", "an element in a part file has a place to write a style: the part's own sheet, else its section's" (`test/studio/edit/edit-routes.test.ts`).
- Part b fixed in code by plan 36 (2026-12-01): a prop locked by the width or by an option says so in a visible line of the panel (`client/studio/edit/props/`). Tests: "a prop locked by the width says so in the panel: one line the eye reads, above the props", "a prop locked by an option says so with the option in the line", "at All widths, Default the props are edited and no line says they are locked" (`test/client/studio/edit/props/groups/rows.test.ts`).
- Not closed: the editor was not run by hand on a lab draft with part files at 768 and 1280 px (plan 36, Task 13 step 4), and neither ledger records it; the off-kit list reads no part sheet, left on purpose by plan 36.

### KB-048 · To consider: a kit's own hover and focus colours are `fix` findings of the draft

- Seen in `enterprise-crm-antd` v1 (2026-11-30): eleven `a11y/state-contrast` fixes on antd's own `Button` hover (primary hover `#4096ff` with white text, 3.0:1; link hover, 1.8:1) and on sortable table headers with focus (3.2:1). The draft sets none of these colours; fixing them means overriding the system's look, which the compose rules forbid. The finding is true, but it belongs to the kit (a kit report, or `review` with "the kit's own style") rather than to the draft's fix list.
- Fixed in code by plan 36 (2026-12-01): a finding of `a11y/state-contrast` on a control inside a kit component is a `review` with the kit hint, and the findings of one rule and one kit component in one visit collapse to the first (`src/checks/domain/rules/a11y-states.ts`); a control of the draft keeps its `fix`. Tests: "eleven failing hovers of one kit component are one review with the kit hint", "the collapse is one finding for each kit component, in the order they came", "twin: controls of the draft keep a fix each, and so do kit controls the draft styles", "the collapse is within one visit: the same component in two visits is one finding in each" (`test/checks/rules/a11y-states.test.ts`); not closed: `enterprise-crm-antd`, the draft of this entry, has no `a11y/state-contrast` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-053 · `ux/protected` misses text past the 80th character of an element (severity fix)

- Seen: `kitvas-landing` v1 (2026-11-30). The protected item "claude plugin install kitvas@kitvas" is on the page, as the second line of the terminal's `<pre>`, and the check reports it missing. The text facts keep only `collapsed.slice(0, 80)` of each element (`src/checks/adapters/facts/playwright-facts-text.ts:104`), and `matches` in `src/checks/domain/rework/rework.ts` looks for text and headings in those samples, so anything after the 80th character of one element is never found.
- Fixed in code by plan 36 (2026-12-01): the text facts keep `whole`, the whole text with its whitespace collapsed, and `matches` reads it (`src/checks/adapters/facts/playwright-facts-text.ts`, `src/checks/domain/rework/rework.ts`); tests: "an item past the 80th character of an element is found", "twin: an item that is not on the page is missing, however long the text" (`test/checks/rework/rework.test.ts`), "the whole text is kept: a terminal of 200 characters, past the 80 of its sample" (`test/checks/adapters/facts/playwright-facts.test.ts`); not closed: `kitvas-landing` has no `ux/protected` finding in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`, the ledger there names four protected links reported missing (`KB-107`, fixed in plan 40), and the draft was not measured again.

### KB-054 · `ux/protected` does not count a `<summary>` as an action (severity fix)

- Seen: `kitvas-landing` v1 (2026-11-30). The FAQ questions are `<details><summary>`, a native disclosure whose summary is a button to assistive technology. The facts take an action only from `button`, an input, `role="button"` or a link (`src/checks/adapters/facts/playwright-facts-controls.ts:259`), so the protected actions "Do I need a design system?", "What do the drafts use?" and "What leaves my machine?" are reported missing while they are on the page.
- Fixed in code by plan 36 (2026-12-01): a `summary` of a `details` is an action of kind `button`, named by its text, and the press pass uses it (`src/checks/adapters/facts/playwright-facts-controls.ts`, `src/checks/adapters/facts/playwright-press.ts`); the rules that read actions leave an open or closed disclosure out where it is no real button. Tests: "a summary is a button action named by its text, open or closed" (`test/checks/adapters/facts/playwright-facts.test.ts`), "a summary is used: opening its own details is own, a toggle that changes the page is page" (`test/checks/adapters/facts/playwright-press.test.ts`); not closed: `kitvas-landing` has no `ux/protected` finding in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md` (see `KB-053`), and the draft was not measured again after `KB-107`.

### KB-056 · `ux/protected` lets a one-word action name match any sentence with that word

- Seen: `kitvas-landing` v1 (2026-11-30). For an `action` item, `matches` accepts `wordsWithin(find, name)`: every word of some action's name, in order, inside the protected text. The logo link's name "kitvas" is within "Does kitvas cost anything?" and "Is kitvas open source?", so those two count as found although no action carries their names (the same bug as above hides them). A protected action can disappear from a page unseen whenever its text holds the name of any one-word link or button.
- Fixed in code by plan 36 (2026-12-01): a one-word action name satisfies a protected action only when the texts are equal (`src/checks/domain/rework/rework.ts`); a protected one-word action is still found in a longer action name. Tests: "a one-word action name does not satisfy a protected sentence that holds it", "twin: a button named with the one word satisfies the protected action" (`test/checks/rework/rework.test.ts`); not closed: `kitvas-landing` has no `ux/protected` finding in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md` (see `KB-053`), so the two sentences "Does kitvas cost anything?" and "Is kitvas open source?" were not seen found as missing.

### KB-057 · `ui/page-overflow` names only `<html>` when an absolute element escapes a scroll box

- Seen in `healthcare-management-carbon` v1, deep check 3 (2026-11-30). The patients view at 390 and 1280 px scrolled sideways, and the finding said only "<html> reaches past the right edge", with no file or line. The patcher had nothing to go on. A probe that hid one branch at a time found the cause: Carbon's visually hidden "Actions" label (`span.cds--visually-hidden`, `position: absolute`) in the last header cell of a table inside a scroll box. Its containing block was the `TableContainer` (`position: relative`) outside the scroll box, so it was not clipped and stretched the page. The fix in the draft was one line (`position: relative` on the scroll box).
- Wanted: when no element of the page is found past the edge, the rule looks for absolutely positioned elements whose containing block lies outside their nearest scroll box, and names that element (and its scroll box) with file and line.
- Code: the `ui/page-overflow` rule and its facts in `src/checks/`.
- Fixed in code by plan 36 (2026-12-01): the page probe lists the absolutely placed elements that escape a scroll box which does not hold their containing block (`escapes`), and `ui/page-overflow` names the first one and its scroll box when no node is past the edge (`src/checks/adapters/facts/playwright-facts-escapes.ts`, `src/checks/domain/rules/ui-layout.ts`); tests: "page-overflow names the absolute element that escapes its scroll box", "page-overflow names the page when nothing is past the edge and nothing escapes" (`test/checks/rules/ui-layout.test.ts`), "an absolute element that escapes its scroll box is named; one its box holds is not" (`test/checks/adapters/facts/playwright-facts.test.ts`); not closed: `healthcare-management-carbon`, the draft of this entry, has no `ui/page-overflow` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-058 · The vendor part keeps an old copy of a project file the kit's provider binds (a theme)

- Seen in `investment-platform-mui` v1 (2026-11-30). The `mui` kit's `ThemeProvider` takes `theme` from the project's `src/theme/finance-theme.ts` (`runtime.providers[].bindings`). That file was changed (a `MuiSkeleton` override for reduced motion), the draft was built again, and `build/js/index.js` was new, but `build/js/vendor.js`, which holds the theme, stayed from before, so the change never showed. A probe with reduced motion on found all 13 skeletons still moving, and the deep check reported `a11y/motion` five times as before. The key of the vendor part (`vendorKey` from `kitInputs` in `src/render/app/build-draft.ts`) hashes the kit folder, the additions, the env files and, for an `npm` kit, only the component package's `package.json` (`projectInputs` in `src/render/app/project-kit.ts`). The provider's binding files and the project's style files of `runtime.styles` are not in it.
- Wanted: every project file that kit.json names (provider bindings, providers that are project paths, style files) counts for the vendor key, with a test that changes a bound file and expects a new vendor part. Until then, a theme change needs both stamps removed by hand, `build/json/build.json` and `build/json/vendor.json`: with only the vendor stamp gone the build is still skipped, since the build's own key does not see the bound file either (tried: `vendor.js` stayed from 19:08; with both gone it was built again at 20:06, and the 13 skeletons stood still with reduced motion).
- Code: `projectInputs` in `src/render/app/project-kit.ts`, `vendorKey` in `src/render/app/build-draft.ts`.

### KB-059 · No rule notices sixty menu buttons all named "Options"

- Seen in `healthcare-management-carbon` v1 (2026-11-30). Each patient row and each booked slot has a Carbon `OverflowMenu` with `aria-label="Actions for <name>"`. Carbon puts `aria-label` on the menu, and names the button by `iconDescription` (default "Options"), so the 10 buttons in the table and the 50 in the schedule were all read as "Options". The deep check passed it: no rule compares the names of repeated controls. A walk script found it, because its locator for "Actions for …" matched nothing. The kit's context gave the makers `aria-label` with no note that it does not name the button.
- Wanted: a rule (`ux/same-name` or in `a11y/`) that reports many controls of one list or table that share one name and lead to different things; and the learner rules ask for a note on a component whose name prop is not the one its name suggests (Carbon's `OverflowMenu`: `iconDescription`). The same draft twice put a `Button` or a `Link` inside an `InlineNotification`, which the kit lists with `children`: Carbon throws "component should have no interactive child nodes" and the whole page goes blank (once in a state the check saw, once only after a form was sent). The note there should say: an action goes to `ActionableNotification`.
- Code: `src/checks/domain/rules/`, `reference/learn.md`.
- Part a fixed by plan 36 (2026-12-01): the new rule `ux/same-name` reports, as one finding with the name and the count, at least the book entry's count of buttons in one table or list that share one name, each in its own row or item (`src/checks/domain/rules/ux-actions.ts`). Tests: "same-name: sixty buttons named Options in a list are one finding with the name and the count", "same-name: the buttons of a table, one in each row, are one finding too", "same-name: buttons named by their row give nothing", "same-name: two buttons with one name are not a list of sixty", "same-name: buttons with one name that are not in a list or a table give nothing" (`test/checks/rules/ux-same-name.test.ts`). Lab (2026-12-02): `healthcare-management-carbon`, the draft of this entry, gets `ux/same-name` ("14 buttons in one list or table are all named "Pre-op assessment"", on `Appointments`) in "Came" of `.superpowers/sdd/plan-40/measure/summary.md`, and the rule found the same kind of group on `kitvas-changelog`, `enterprise-crm-antd`, `employee-management-angular-material` and `repository-management-primer`.
- Parts b and c stay open: they are notes a learner should write (rule L20a of `reference/learn.md`, written in plan 36). Rule text, and no test in the gate covers it; not closed: needs an eval case, which the owner runs.

### KB-060 · A kit cannot hold compound parts that exist only as members (`ActionList.Item`)

- Seen while learning `github-primer` (`@primer/react` 38.47.0, 2026-11-30). Primer's parts exist only as properties of their parent: `ActionList.Item`, `ActionList.LeadingVisual`, `PageLayout.Pane`, `Dialog.Header`, `NavList.Item`, `UnderlineNav.Item`, `Timeline.Item`, `TreeView.Item` and about 100 more (the package's own `generated/components.json` lists them as `subcomponents`). Nothing exports them flat. kit.json names (`component.name`, `parts`, `example.imports`) must match `^[A-Z][A-Za-z0-9]*$` and be exports, so a part cannot be a component of the kit. The JSX runtime knows kit components by the export values on `__KITVAS_KIT__`, so a draft's `<ActionList.Item>` renders, but it is never recorded. The `ds` rules then never hold its props to anything, and the editor has no props panel and no Insert entry for it. Radix Themes (`Dialog.Root`) and Ark-style namespaces have the same shape; Chakra 3 escapes only because it also exports flat names.
- Wanted: a component entry for a member, such as `{ "name": "ActionListItem", "import": { "from": "@primer/react", "name": "ActionList", "member": "Item" } }`, written into the generated entry as `export const ActionListItem = ActionList.Item`, so that drafts write `<ActionList.Item>` or the flat name and both are recorded; the schema's `parts` and `imports` then name it.
- Code: `src/kit/domain/contract.ts` (`import`), the generated entry (`syncGeneratedEntry`), `client/jsx/jsx-dev-runtime.ts` (`kitName`), `reference/kit.schema.json`, `reference/learn.md` (L13).

### KB-061 · A form that the browser refuses to send passes every check

- Seen in `healthcare-management-carbon` v1 (2026-11-30). The registration form uses Carbon's `DatePicker` with `dateFormat="Y-m-d"`, but `DatePickerInput` keeps its default `pattern` `\d{1,2}\/\d{1,2}\/\d{4}` (mm/dd/yyyy). A date typed as the field asks, `1984-03-12`, fails the browser's own validation, so Register does nothing but show the browser's bubble ("Match the requested format"). The draft's own validation never ran, and the deep check (press pass included) did not see it, because no pass fills a form with valid answers and sends it. A walk script found it. The kit's context lists `pattern` with no note on its default.
- Wanted: a pass that fills each form with answers that fit its fields (type, `pattern`, `min`, `max`, `required`) and sends it, and reports a form the browser blocks with the field and its constraint; and the learner rules ask for a note on a default that clashes with a sibling prop (`pattern` against `dateFormat`).
- Code: `src/checks/adapters/facts/playwright-press.ts` or a new pass, `reference/learn.md`.
- Part a fixed in code by plan 36 (2026-12-01): a forms pass fills each form with answers that fit its fields (at most 5 forms and 30 fields, nothing sent, password and file fields left alone) and asks the browser; a field it refuses is `ux/form-refused` (a `fix`) with its constraint (`src/checks/adapters/facts/playwright-forms.ts`, `src/checks/domain/rules/ux-uses.ts`). Tests: "a field whose pattern refuses the format its placeholder shows is refused; a matching one is not", "nothing is sent, no key is pressed, no field hears a thing, and every field keeps its value", "password, file and search fields are left alone, though the browser would refuse each", "the cap holds: of six forms five are filled, and the one left out is counted" (`test/checks/adapters/facts/playwright-forms.test.ts`), "form-refused: a field the browser refuses is a fix with its constraint, in a kit component too", "form-refused: a form the browser takes gives nothing" (`test/checks/rules/ux-uses.test.ts`). Not closed: `healthcare-management-carbon` has no `ux/form-refused` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`, and no ledger line shows the registration form found.
- Part b stays open: a learner's note (rule L20a of `reference/learn.md`); rule text, and no test in the gate covers it; not closed: needs an eval case, which the owner runs.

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

### KB-069 · A `code` kit's original cannot hold a state that only a DOM property sets

- **Seen:** while learning Angular Material 22.3.0, group 3 (2026-12-01).
- **What happens:** an indeterminate checkbox (`mat-checkbox` with `indeterminate`) is drawn by the property `input.indeterminate = true`, which `:indeterminate` and Material's styles read. No HTML attribute sets it.
  - An original is a static fragment with no script (W53), so it cannot show the state.
  - The tailor wrote the example without an original, so the step `original` never compares it.
  - The same holds for any state the DOM keeps only as a property: a `video`'s paused state, a `details` opened from script, a `dialog` opened with `showModal()`, the scroll position of a list.
- **Wanted:** an original can name properties for kitvas to set once the page has loaded, for example `data-kv-prop-indeterminate="true"`, read by the original page's own loader and never by the person's code. Otherwise the report names each example left without an original and why.
- **Code:** `src/checks/domain/kit/original-page.ts` and W51 to W53 in `reference/write-kit-code.md`.
- **Seen again, and wider: the states a framework sets at run time** (`kit verify angular-material`, fix round 3, 2026-12-01).
  - The step `original` holds the copy to the static original in `hover`, `active` and `focus`. Angular's own code adds classes on focus or press that the CSS reads:
    - `mat-focused` on a form field: the primary label, the 2px outline, the floated label;
    - `cdk-keyboard-focused` and `cdk-focused` on buttons, toggles, chips, step headers and sort headers;
    - `mdc-slider__thumb--with-indicator` on a slider thumb.
  - Two other differences come from the original's own behaviour: an open datepicker closes on an outside click, and a chip listbox moves focus to a chip.
  - So a faithful copy differs from its original in exactly those states. Both tailors left these differences as they are, about a third of the step's findings. "Fixing" them would remove real behaviour from the copy.
  - **Wanted:** for a non-React original, the step compares only `rest`, unless the original says which classes a state adds (for example `data-kv-focus-class="mat-focused"` on the host, set by the original page's loader on focus). The report names the states not compared.
- **Part fixed 2026-12-01 (uncommitted), `KB-069b`:** a state only the copy's script sets is no longer held against a static original (see `KB-093`), and rule W53 of `reference/write-kit-code.md` says the original holds what a browser shows once the app has started. The rest stays open.
- Part a fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): an original names a state that only a DOM property sets with `data-kv-prop-<name>="<JSON primitive>"` on an element; the original page's loader sets `element[<name>] = value` once the page has loaded and removes the attribute, before any state is measured, and a value that is no JSON string, number or boolean is skipped (`src/checks/domain/kit/original-page.ts`); W53 says so. Tests: "a named DOM property is set before the page is measured, and its attribute is gone", "a value that is no JSON primitive is skipped" (`test/checks/original/page.test.ts`).
- Lab (2026-12-02): `kit verify --only Checkbox` on the lab copy's `angular-material`, with `originals/Checkbox.4.html` (indeterminate, `data-kv-prop-indeterminate="true"`, `aria-checked="mixed"`): Checkbox.4 is compared with its original (94.2), and its only differences are the label text widths that all four examples share, a matter of the copy's kit; no difference in the box or the mixed mark (`.superpowers/sdd/plan-40/progress.md`, "KB-069a live").
- Part b stays open: the states a framework sets at run time. Plan 35 fixed only what the line above names, a state only the copy's script sets (`KB-093`); plan 40 built part a alone, so the wanted way for an original to name the classes a state adds (`data-kv-focus-class`) is not in this fix.

### KB-070 · `a11y/label-content-name-mismatch` counts a tree item's open subtree as its visible text

- **Seen:** `repository-management-primer` v1, deep checks 1 and 2 (2026-12-01).
  - The finding is a `fix` on `Code.tsx:142`, the folder `TreeView.Item` of the file tree, in the `code` state at 1280 px.
- **The cause:** a browser read of the page shows that every tree item's name equals its visible label. "src" is labelled by the id of its own text, "src".
  - An open folder's `li role="treeitem"` also holds its child items: "runtime", "scheduler.ts" and the rest.
  - axe takes all of that text as the folder's visible content. Its experimental rule then finds text that is not part of the name.
  - This is the ARIA tree pattern as Primer and the APG write it. The draft cannot change it without breaking the tree.
- **Wanted:**
  - The rule leaves out the text of nested `group` and `treeitem` elements before it compares the name with the content.
  - Or a finding on a kit component's own root is `review` with the kit-internal hint, never `fix`.
- **Code:** the axe facts and how its results become findings, in `src/checks/domain/page/page.ts`.
- Fixed in code by plan 36 (2026-12-01): the cause was found while investigating (plan 36 ledger): a part of a kit component (`TreeView.Item`) had no usage record, because `kitName` knew only top-level exports, so every rule blamed the draft. `kitName` now names a dotted part (`client/jsx/jsx-dev-runtime.ts`), and a part's record gives no usage finding (`src/checks/domain/page/usage.ts`), so a violation on a kit component's own element is a `review` with the kit hint (`src/checks/domain/page/page.ts`). Tests: "a tree item inside a kit component is a review; the same violation on the draft is a fix" (`test/checks/page/page.test.ts`), "a record of a part gives no usage finding; an unknown top-level component is still not in the catalog" (`test/checks/page/usage.test.ts`); not closed: `repository-management-primer`, the draft of this entry, has no `a11y/label-content-name-mismatch` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-073 · `ds/unknown-prop` flags the props a kit component hands to its own render prop

- Seen in `repository-management-primer` v1, check 1 (2026-11-30). Primer's documented anchor pattern, `renderAnchor={(anchorProps) => <Button {...anchorProps}>…</Button>}` on `SelectPanel`, gives "`tabIndex` is not a prop of Button" and "`onKeyDown` is not a prop of Button" (3 places, severity fix).
- Those props come from Primer itself through the spread. The kit's catalog leaves out plain HTML attributes (rule L11), so the spread's type names props the catalog does not list.
- Wanted: props that arrive through a spread of a kit component's own callback argument are not the maker's. Either skip them, or check them against the real type, which `types` already does.
- Code: `ds/unknown-prop` in `src/checks/domain/code/`.
- Fixed in code by plan 36 (2026-12-01): on an element whose opening tag spreads, only the props written by name are held to the catalog (`src/checks/domain/page/usage.ts`, with the draft's sources passed in `src/checks/app/browser-checks.ts` and `src/checks/app/run-checks.ts`). Tests: "props a render prop hands over and the draft spreads are not the maker’s", "twin: an unknown prop written by name beside a spread is still reported, the spread’s are not", "twin: with no spread on the tag every unknown prop is the maker’s" (`test/checks/page/usage.test.ts`); not closed: `repository-management-primer`, the draft of this entry, has no `ds/unknown-prop` in the lists of `.superpowers/sdd/plan-40/measure/summary.md`.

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
- **The same cap is in:**
  - `skills/compose/SKILL.md` step 8 ("At most two rounds");
  - `skills/rework/SKILL.md` step 6.5 ("At most two rounds");
  - `skills/craft/SKILL.md` ("at most two rounds");
  - `skills/learn/SKILL.md`: the merge rounds of steps 7b and 8, and the verify rounds of step 10 ("At most two rounds (three for a `code` kit)").

  Step 11 of the learn skill already "offer[s] to try again" when `schema`, `imports` or `types` failed. Wanted: the same offer after every capped loop.
- **Code:** the skill files above (and `evals/` cases that read the round count, if any).

### KB-083 · To consider: `ds/unknown-token` reads an SCSS-interpolated name as a token

- **Seen:** `employee-management-angular-material` v1, check 1 (2026-12-01). It had 12 `ds/unknown-token` fixes: `"--kit-font-size-" is not a token of the kit`, and the same for line height, weight and letter spacing.
- **Cause:** three partials have a mixin `@mixin ty($role) { font-size: var(--kit-font-size-#{$role}); … }`. The rule reads the SCSS source and cuts the name at `#{`.
- **Wanted:** the rule reads the compiled CSS, where every name is whole, or skips a name that has an interpolation.
- **Code:** `ds/unknown-token` in `src/checks/domain/code/`.
- **Seen again, in `kit verify`:** learning Vuetify 4.3.5 (2026-12-01), step `tokens`, 34 issues in 20 components such as "components/VBtn.tsx uses --kit-color-, which no token of the kit gives". The tailors map the `color` prop with `` `var(--kit-color-${color})` ``. The step cuts the name at `${`, as `ds/unknown-token` cuts at `#{`. The code is correct for the theme colours; what is unchecked is a colour name that is not a token. The tailors now write a lookup of full names. A rule in `reference/write-kit.md` would say so before a group writes it.
- **Part fixed 2026-12-01 (uncommitted), `KB-083b`:** `unknownTokenVars` skips a `--kit-` name that ends where a `${` starts. Test "a token name that ends at an interpolation is skipped" (`test/kit/tokens/css-vars.test.ts`). The rest stays open.
- Fixed in code by plan 36 (2026-12-01), part a: `ds/unknown-token` skips a name that ends where `#{` starts (`src/checks/domain/code/styles.ts`). Tests: "a token name that an SCSS interpolation completes is no unknown token", "twin: a whole unknown token name is reported, in a sheet that also interpolates" (`test/checks/code/styles.test.ts`). With part b above both parts are fixed in code; not closed: no lab case is in the lists of `.superpowers/sdd/plan-40/measure/summary.md` (no `ds/unknown-token` on `employee-management-angular-material`), and `kit verify` of the Vuetify case was not run again in plan 40's ledger.

### KB-085 · A written component's prop mode with no example is never drawn, so its look goes unchecked

- **Seen:** `employee-management-angular-material` v1, the shots of check 1 (2026-12-01). The side navigation is drawn with `ListItem button`, and every row has the browser's grey button border and a shadow.
- **Cause:**
  - The kit's `ListItem.tsx:61` picks its tag: `href ? 'a' : button ? 'button' : 'mat-list-item'`.
  - `ListItem.module.css` resets `a.root` (colour, underline) but has no rule for `button.root`. Without one, the browser's border, font and centred text stay.
  - No example uses `button`, so `render`, `look` and `original` never drew that mode. `kit verify` passed it.
- **Wanted:**
  - `kit verify` draws each tag a component can render (or each prop that changes the tag), not only the examples. A plain `button` left with the browser's border is a finding.
  - Or `reference/write-kit.md` asks the tailor for one example per tag a component chooses between.
- **Lab workaround:** the patcher changed the nav items to `href="#view"` with `preventDefault`.
- **Code:** `src/checks/app/verify-kit.ts`, `src/checks/app/verify/`, `reference/write-kit.md`.
- **Part fixed by plan 38 (2026-12-02, committed 1bde9a6), `KB-085a`:** a compiled kit draws each host tag after the first, each value a template compares a prop with and each boolean it reads as an example of its own, up to three; the rest are named in the compile's `leftOut` (`src/compile/domain/back/examples.ts`). Tests: "each host tag gets an example", "a prop the template compares gets one example per value", "a boolean the template reads gets an example with it on", "the cap is 3 and the rest are named in leftOut" (`test/compile/back/examples.test.ts`); in kitvas-lab `angular-material-c2`'s `MatButton` has "At rest", "tag: a" and "disabled". Not closed: a tailor's kit still draws only its examples, and the `ListItem button` case is in the agents' kit, not checked again.

### KB-086 · A written kit's popup panel can paint under the fields after it, and neither `kit verify` nor `check` sees it

- **Seen:** `employee-management-angular-material` v1 (2026-12-01), in my own walk of the UI after the final check. In "Add employee", the open `Select` (Department) draws its options under the next field ("Manager"), and the two texts overlap. On Leave, the `Autocomplete` (Employee) draws its options under "Type".
- **Cause:**
  - The kit's 11 components with a panel (`Select`, `Autocomplete`, `Datepicker`, `DateRangePicker`, `Timepicker`, `Menu`, `Tooltip`, `Paginator`, `Dialog`, `BottomSheet`, `SnackBar`) draw their `cdk-overlay-pane` inside the component, not in a container on `body` as Angular's CDK overlay does.
  - `FormField.module.css` gives `.mat-mdc-text-field-wrapper` `z-index: 0` on a positioned box. That makes a stacking context, so the pane's `z-index: 1000` counts only inside its own field, and every later field paints over it.
- **What nothing reports:**
  - `kit verify` draws each example alone on a page, with nothing after it.
  - The check's press pass opens controls but does not look at what covers the panel.
  - The shots show every state at rest.
- **Wanted:**
  - The press pass, after it opens a control with a popup (`aria-expanded="true"`, a `listbox`, `menu` or `dialog`), asks `elementFromPoint` at a few points of the popup and reports when another element is on top.
  - `reference/write-kit.md` says a copy draws a panel the source puts in an overlay through a portal on `body` (themes sit on `<html>`, so the tokens still reach it).
- **The rules forbid that fix:** W11 says "A component imports only `react` and its own CSS Module", and `createPortal` comes from `react-dom`. The angular-material kit's fix (`OverlayPortal.tsx`) and the Vuetify kit's group 3 (`VSelect`, `VAutocomplete`, `VCombobox`, 2026-12-01) both import `react-dom` against W11. Group 3's tailor named it as a concern. Whether `kit verify` flags the import is not known yet: no verify has run on either since.
  - Wanted too: W11 allows `react-dom` for `createPortal`.
- **Code:** `src/checks/adapters/facts/playwright-press.ts`, a rule in `src/checks/domain/rules/`, `reference/write-kit.md`.
- Part a fixed in code by plan 36 (2026-12-01): after a use opens a layer, the press pass reads what is painted on top at the layer's middle (`covered`), and the new rule `ui/covered-popup` reports a layer the page paints over: a `fix` at its control, a `review` the kit owns for a kit component's layer (`src/checks/adapters/facts/playwright-press.ts`, `src/checks/domain/rules/ux-uses.ts`). Tests: "a panel a use opened is covered when the next field paints over its middle" (`test/checks/adapters/facts/playwright-press.test.ts`), "covered-popup: a layer a use opened that the page paints over is a fix at its control", "covered-popup: a layer painted on top, or no layer, gives nothing", "covered-popup: a layer of a kit component is a review the kit owns" (`test/checks/rules/ux-uses.test.ts`). Not closed: `ui/covered-popup` came on `employee-management-angular-material` in `.superpowers/sdd/plan-40/measure/summary.md`, but the ledger records its cases on the lab drafts as `KB-112`, not reproduced, so the true case (the open `Select` under the next field) is not confirmed.
- Part b stays open: W11 forbids `react-dom`, which the portal needs; the compiler's rules for written kits replace W11 (see "Reassess after the compiler" in `kitvas-bugs-backlog.md`).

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

### KB-090 · W9a's page sheet is outside every CSS layer, so a Tailwind kit's reset kills every padding and margin utility

- **Seen:** the Flowbite Svelte kit's first `kit verify` (2026-12-01). The `original` step had 3649 findings. Most are padding 0 against the original's, and the sizes and places that follow: `Button.1` 20 px high against 40 px, `Badge.1` padding 0 against `2px 10px`, `Alert.1` padding 0 against 16 px.
- **Cause:** W9a asks for "the source's own reset of every element (`*`)" in `styles/page.css`. The base tailor wrote `* { box-sizing: border-box; margin: 0; padding: 0 }` as plain CSS. Tailwind 4 puts its utilities in `@layer utilities`, and a rule outside any layer beats every layered rule whatever its specificity. So `px-5 py-2.5` never reaches the button. The catalog's CSS (`catalogCss` in `src/render/app/build-catalog.ts`) puts the page sheet after the utilities, unlayered. A draft on the kit gets the same.
- **Effect:** every Tailwind kit with a page sheet loses all its spacing utilities in the catalog, in `original` and in every draft. Nothing tells the tailor: `tokens` passes, and the findings look like the copy's fault.
- **Wanted:** W9a says that for a Tailwind source the reset is Tailwind's preflight, and the page sheet holds only the `html` and `body` rules inside `@layer base`. Or kitvas puts the page sheet in `@layer base` itself when the kit has `runtime.styles.tailwind`.
- **Code:** `reference/write-kit.md` (W9a), `src/render/app/build-catalog.ts` (`catalogCss`), the draft's style build in `src/render/`.
- Fixed in code by plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): rule text only. W9a of `reference/write-kit-base.md` says that for a source built on a utility framework that brings its own reset, the page sheet holds only the `html` and `body` rules, inside the framework's base layer, with no reset of every element. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.

### KB-092 · A fragment cannot take a gap away, so `kit merge` keeps gaps the component has since filled

- **Seen:** the Vuetify kit's first fix round (2026-12-01). Group 3 built the picker menus of `VColorInput` and `VDateInput`, once groups 13 and 14 had written the pickers, and wrote both entries whole into its fragment. Its first fragment's gaps "VColorInput picker menu" and "VDateInput picker menu, multiple and range values, and the input mask" stay in `kit.json`.
- **Cause:** `mergeFragments` (`src/kit/domain/fragments.ts`) adds or replaces a gap by its `path` and drops one only when its path is a component's name. A fragment that replaces a component in place cannot say "these gaps are gone". So the tailor asked the main session to edit `kit.json` by hand, which the learn skill forbids it.
- **Effect:** `gaps` and the report list what the kit now does. With fragments as the way to fix in parallel, every fix round leaves its filled gaps behind.
- **Wanted:** a component entry in a fragment replaces that component's gaps too: the fragment's gaps whose path starts with `<Name>.`, and nothing else of that name. Or a fragment may list the paths it removes.
- **Code:** `src/kit/domain/fragments.ts` (`mergeFragments`), `reference/kit.schema.json` (the fragment), `skills/learn/SKILL.md` step 7b.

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

### KB-098 · To consider: nothing keeps a tailor (or any write-only agent) inside its folder

- **Seen:** learning Vuetify 4.3.5 (2026-12-01). Group 6's tailor wrote `scratchpad-placeholder.txt` (one character) at the root of the person's project, outside the kit folder. It then said it could not delete it. W1 says to write only inside the kit folder; the agent's `Write` tool reaches the whole disk, and nothing checks it.
- **Seen again:** the same day, group 9 wrote its progress file `progress-vt-g9.json` at the project's root. My brief gave that name bare in one line and in full in another, and the agent took the bare one as relative to the project. The agent said so itself; nothing else would have shown it.
- **Effect:** a stray file in the person's repository, found only because the agent said so. A tailor reading project files that tell it to write elsewhere (W36) has nothing that stops it either.
- **Wanted:** after each agent, the skill lists the files changed outside the folder the agent was given (`git status` in the project, or a time-stamp scan) and names them. Or kitvas offers a command that does it.
- **Code:** `skills/learn/SKILL.md`, `skills/compose/SKILL.md` (after each agent), `agents/*.md`.

### KB-099 · To consider: a `code` kit's base cannot be checked before the groups build on it

- **Seen:** learning Vuetify 4.3.5 (2026-12-01). Step 7b.2 starts one tailor for `json/tokens.json`, `source.styles` and `source.shell`, then the groups. After the base, `kit show vuetify` fails with `components: Too small: expected array to have >=1 items`, because the base has no component yet. So `kit check` and `kit show` cannot read the tokens or the theme files the twelve groups will lean on. A wrong token name in the base reaches every group before `kit merge` and `kit verify` can see it.
- **Wanted:** `kit show` (or `kit check`) reads a kit with no components, and says only that it has none. Or the skill runs a token check on the base before it starts the groups.
- **Code:** the kit schema's `components` minimum (`src/kit/domain/contract.ts`, `reference/kit.schema.json`), `skills/learn/SKILL.md` step 7b.

### KB-101 · `ux/error-recovery` misses every action inside a form or a named section in `main`

- **Seen:** `employee-management-angular-material` v1, checks 1 and 2 (2026-12-01), state `error-validation`, at 390 and 1280. The fix "The error state offers no way to go on." stayed after the patcher put a "Go to the first error" button in the error summary. Save and Cancel are on the page too.
- **Cause:**
  - `landmarkOf` (`src/checks/adapters/facts/playwright-facts-walk.ts:314`) gives each node its nearest landmark.
  - A node inside `<form>` (or a `section` with a name, or a `role="search"`) inside `<main>` gets `form`, `region` or `search`, not `main`.
  - `mainNodes` (`src/checks/domain/rules/ux-flow.ts:28`) keeps only nodes whose landmark is `main`, so every control of the form is out of sight. The rule fires on any error state whose controls sit in a form, which is the common case. `ux/empty-next-step` uses the same `mainNodes` and misses the same way.
- **Wanted:** `mainNodes` keeps the nodes whose landmark chain has `main` anywhere (a fact `inMain`, or walking `parent` up to a node in main), not only the nearest landmark.
- **Lab workaround:** the error summary moves above the `<form>` element.
- **Code:** `src/checks/domain/rules/ux-flow.ts`, `src/checks/adapters/facts/playwright-facts-walk.ts`, a test with the facts builders.
- Fixed in code by plan 36 (2026-12-01): `mainNodes` keeps a node that has `main` anywhere up its landmarks, so `ux/error-recovery` and `ux/empty-next-step` see an action inside a form in `main` (`src/checks/domain/rules/ux-flow.ts`). Tests: "error-recovery: an action inside a form in main is an action of main", "error-recovery: an action only in the header is not an action of main", "empty-next-step: a sentence and an action inside a form in main count", "empty-next-step: an action only in the header still leaves main without a next step" (`test/checks/rules/ux-flow.test.ts`); not closed: the draft carries the workaround (the error summary above the form) and the lists of `.superpowers/sdd/plan-40/measure/summary.md` hold no `ux/error-recovery` for `employee-management-angular-material`.

### KB-112 · `ui/covered-popup` on menus that are on top in a fresh page

- Seen 2026-12-02, plan 40's measure: `enterprise-crm-antd` (the account Dropdown at 1280, filled; Export, loading) and `email-client-fluent` (SearchBox, notifications).
- A probe on a fresh page (`.superpowers/sdd/plan-40/probe-popup.mjs`) finds the dropdown menu's middle on its own item two frames after the press and 600 ms later. The press pass reads it after the visit's other presses, so the cause is likely in that order (a layer left open, a scroll, the sider's always-shown inline `role="menu"`). Open: reproduce it in the pass's own order before any fix.
- Code: `src/checks/adapters/facts/playwright-press.ts` (`openLayers`).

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

### KB-129 · Tailors write each behaviour file whole and their progress file once, against the brief

- **Seen:** Task E step 5, all eleven tailors (Sonnet 5.5). The brief says "Each exists: Read it and Edit it, never Write over it" and "After each member, Write `progress-<n>.json`". Every tailor wrote its behaviour files whole with Write. Most wrote the progress file once, at the end, so the agent list showed no progress. The files came out right: `types` passed for all 57 components.
- **Cause:** not known. Perhaps a skeleton that is replaced whole reads as a file to write, and the progress line reads as optional.
- **Wanted:** the brief asks for what the work needs: either Write is allowed for a skeleton, or the reason for Edit is given; and the progress line is followed.
- **Code:** `src/kit/app/brief-kit.ts` (the brief text).
- **State after plan 43 (committed f8b4e41):** the brief's rules are rewritten and tested ("a brief lets an agent Write a skeleton whole and asks it to Read and Edit a file with earlier work", "the progress line is the first of the rules", `test/kit/compile/brief-text.test.ts`). In the lab every tailor Read and Edited a file with earlier work and wrote over none: the first half holds. Nearly all wrote the progress file once, at the end (five of the first six, and each of the next three): the second half does not hold, so the finding stays open for it.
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

### KB-156 · The stage-one end-to-end test runs out of time inside the whole gate (open)

- **Seen:** 2026-12-03, plan 45, two runs of `npm run check`. The first ended on the file's 240 s timeout. The second ended on "version 1: layout, build and check are clean" with "kitvas build shop --json: stopped after 90104 ms". The file passes alone (9/9, 89 s). In the second run a 22 s `kit verify --only` of the lab ran beside it, and the gate's own browser tests ran 100 to 230 s each.
- **Cause:** not found. The gate runs its heavy browser tests side by side, and this test's build has a 90 s cap of its own. Nobody has measured whether plan 45 made the gate heavier (its live reference tests) or the build slower.
- **Wanted:** first measure the build's time in the gate, alone, and in the gate of the last commit. Then fix the cause (how many heavy tests run at once, or a step that got slower), never only a longer cap.
- **Seen again (2026-12-03, rounds G and H):** the gate (1072 s, nothing else running) ended the file on its 240 s timeout at "kit build"; its two checked versions took 104 and 106 s there. Alone the file passed 9/9 in 94 s, the same two versions 34 and 35 s. Every other test of the gate passed (7226), coverage 94.12 %.

### KB-162 · A container's compiled example holds no children, so it passes as an empty container (open)

- **Seen:** 2026-12-03, plan 45, round F: the lab's tab group example is `<MatTabGroup>Mat tab group</MatTabGroup>`, and the grid list's is `<MatGridList>Mat grid list</MatGridList>`. Both pass at the level `package`, with no tab and no tile drawn on either side.
- **Cause:** the compiler writes each component's example with text content. A parent that draws its children from a query of a type then has nothing to draw.
- **Wanted:** a parent whose code queries children of a type gets an example that holds a few of them, so that both the package's run and the copy draw it the way it is used. Together with KB-153.
- **Round G (2026-12-03, ADR 0122):** a parent whose code fills a member it draws from a content query of a package component gets three of them in its example, each with text for the inputs its drawing reads; the copy reads the member from its own children of that type, the part's content where the parent draws it and each part's place. A template the parent draws through an outlet with a context is drawn in place. Tests: `test/compile/front/angular/stand-queried.test.ts`, `context-outlet.test.ts`, `queried-items.test.ts` and `test/compile/back/examples-drawn-by-parent.test.ts`. Lab: the tab group and the stepper are compared with their parts and fail honestly (KB-165, KB-166); the stepper's look went from 20 to 99.7. Still open for the grid list, whose example holds only text.

### KB-166 · The tab group's bodies draw nothing in the copy (open)

- **Seen:** 2026-12-03, plan 45, round G: the lab's tab group, all three examples, 22 differences each (20 of them one shift: the copy's body wrapper is 0 px high, so the layer walk skips its root and pairs every element one off), look far.
- **Cause:** the package's code gives each body its content, its active class and its position through a chain of different code shapes: a getter over a portal built in init, a part's directive that attaches it only while centred, a local made by a chained assignment, and a setter that computes a state through a method. Also, the label wrapper's code inserts the active tab's indicator elements, which no template draws, so the order pairing of the measures fails and the group takes no measured facts.
- **Wanted:** no universal rule for the chain is known; the indicator elements may fall under the pairing on what an element is (KB-152, KB-164). Not decided.
- **Still (2026-12-03, bare compile l13):** with the class code carried (ADR 0124), the tab group differs in 69 places, look far.

### KB-169 · A part the package draws only inside its parent is compared alone in the catalog (open)

- **Seen:** 2026-12-03, plan 45, the bare compile (l13): the lab's tab link, 5 differences. The package's run stands it in a nav bar given its panel; the copy's example stands alone, so its class finds no parent and draws no active state or ink bar.
- **Tried (round P, turned down in ADR 0125):** the copy's example standing in its parent's code. 82 of 103 passed against 92, with ten components lost and none won: the judge compares the copy's outermost element with the original's root, which is the component alone.
- **Wanted:** the copy's example standing in its parent, with the judge comparing the component's own element, found by a mark as the original page finds its root. Not decided.

## Fixed

### KF-01 · Press pass: a modal dialog a control opened stays open (fixed 2026-11-30)

- Seen: `kitvas-showcase` v1, second check: "Typing in Search prototypes changes nothing" (`ux/dead-control`), while the search works (a probe in Edge: "zz" gives "0 of 6 prototypes"). A "Quick preview" button pressed earlier opened the kit's `Dialog` (`showModal`), the pass never closed it, and the page behind a modal is inert, so every use after it reads as dead.
- Fix: after a use that opened a modal, the pass presses Escape, as a person closes it, before the next control.
- Code: `src/checks/adapters/facts/playwright-press.ts` (`openModals`, the Escape in `pressOne`); test "a modal dialog a control opened is closed before the next control is used" in `test/checks/adapters/facts/playwright-press.test.ts` with the fixture `test/fixtures/checks/press-modal.html` (red before: the search read `none`; green after). Gate: 6350 tests, 6346 pass, 0 fail, 4 skipped, lines 93.88 %, 0 vulnerabilities. The showcase check after it: the false `ux/dead-control` is gone (6 reviews left, 0 fix). CHANGELOG: one line under [Unreleased] / Fixed.

### KF-02 · Tailwind 4 classes with `(`, `)` or `=` never reach Tailwind (a third of shadcn/ui) — FIXED 2026-11-30

- Fixed (uncommitted): `classCandidates` also adds each class the word split cuts, read whole (brackets and `(` after a dash keep it together); tests in `test/render/candidates.test.ts` and `tailwind-compile.test.ts`. `kit verify shadcn-ui` then passed every step; Card, Switch and Select match ui.shadcn.com in the browser. `OUTPUT_FORMAT` 8, `CATALOG_FORMAT` 7. Left: `tailwind.json` `unknown` still holds the word split's pieces (`**:data-[slot`, `--card-spacing`), 1148 for shadcn; no check reads them as classes, but the list is noise for the makers' context.

- Seen while learning `shadcn-ui` in `projekty/kitvas-shadcn` (2026-11-30); the worst finding of that run. `src/render/domain/candidates.ts:8` splits source text on `/[\s"'`{}()<>=;,]+/`, so every class with a parenthesis or an equals sign is cut in pieces before Tailwind sees it: `gap-(--card-spacing)` → `gap-` + `--card-spacing`, `data-[size=default]:h-[18.4px]` → `data-[size` + `default]:h-[18.4px]`, `[--card-spacing:--spacing(4)]`, `h-(--radix-accordion-content-height)`, `has-data-[slot=…]:…`, `**:data-[slot=…]:…`, `[&_p:not(:last-child)]:mb-4`. They produce no CSS; the pieces land in `tailwind.json`'s `unknown`.
- Measured on the CLI 4 `radix-nova` source: 582 of 1806 class-like tokens (32 %) in 48 of 63 files (sidebar 60, calendar 41, code-block 37, navigation-menu 35…). Seen in the browser: `Card` has no padding and no gap (`py-(--card-spacing)`, `gap-(--card-spacing)`), `Switch` is 2 px tall (`data-[size=default]:h-[18.4px]`), every `data-[size=…]` and `has-data-[slot=…]` variant is gone. `kit verify` passes `types` and does not notice: `render` only reports errors, not missing styles.
- These are Tailwind 4's own syntaxes (the `(--var)` shorthand, arbitrary data and attribute variants, `--spacing()`), so any v4 kit written in today's style draws wrong. The fix belongs in the extractor (Tailwind's own scanner, `@tailwindcss/oxide`, reads them right); the tests should hold these shapes.

### KF-03 · A Tailwind entry's `@fontsource` fonts break every render of the kit — FIXED 2026-11-30

- Fixed (uncommitted): the Tailwind 4 compile runs with `shouldRewriteUrls`, and `inlineUrls` (`src/render/domain/style-blocks.ts`) inlines each relative font or image as a data URL, as the bundler does for module CSS. `kit verify` `render` passed with no issue.

- Seen while learning `shadcn-ui` in `projekty/kitvas-shadcn` (2026-11-30). The shadcn CLI 4 writes `@import "@fontsource-variable/geist";` into the Tailwind entry `src/index.css`. kitvas compiles the entry into `.kitvas/cache/catalog/shadcn-ui/build/css/index.css` and keeps its five `@font-face` rules with `url(./files/geist-…-wght-normal.woff2)`, but no `files/` folder is next to it: the URLs are neither copied nor pointed back at `node_modules/@fontsource-variable/geist/files/`. Every example then logs `net::ERR_FILE_NOT_FOUND`, and `kit verify` failed `render` with 654 of its 657 issues being this one file (297 components). The page draws, in the fallback font.
- Any Tailwind kit whose entry imports a font package (the shadcn default) hits it, and drafts in such a kit will log the same errors. L31h's "kitvas copies no fonts" is about the kit's own files; here the font is the project's installed package, which the real app (Vite) serves. The compile could rewrite such `url()`s to the package's files, or kitvas could drop `@font-face` rules whose files it does not serve and say so once, not per example.

### KF-04 · A kit whose icons come from a package has no icons in drafts — FIXED 2026-11-30

- Seen when composing `ai-chat-workspace-shadcn` in kitvas-lab (2026-11-30): the learned `shadcn-ui` kit had no `icons`, although the learn request named icons. learn.md had no rule for icons at all, and the contract's `icons: { source: "package" }` (there since 0.1.0) was read only by craft: the section context gave makers `icons: []`, and `import { SearchIcon } from "lucide-react"` in a draft was `ds/foreign-import`. A shadcn draft could use only the icons inside the kit's components (sidebar trigger, copy, select chevron, dialog close).
- Fixed (uncommitted): `iconPackageOf` (`src/kit/domain/contract.ts`); the context gives `kit.iconPackage`; the full and the live import check allow that module; R-COMPOSE-4 and R-COMPOSE-8 name it; new learner rule L17a. Left: the editor's Insert palette and `kit show` still count only an icon component's names.

### KF-05 · Every --kit-* token of an Ant Design kit is empty in drafts — FIXED 2026-11-30

- The token sheet wrote a mapped token as `--kit-x: var(--ant-x)` on `:root, body`. antd 6 declares `--ant-*` only on its components (`.css-var-root`), so the `var()` had nothing at the body and every `--kit-*` was invalid: measured on the catalog page, `--kit-color-primary` empty on the body and inside a Button whose `--ant-color-primary` is `#1677ff`. `kit verify` passed, because it reads the native variables, not the kit's.
- Fixed (uncommitted): `tokenSheet` writes `var(--ant-x, <the token's own value>)` (`src/kit/domain/css-vars.ts`); `OUTPUT_FORMAT` 9, `CATALOG_FORMAT` 8.

### KF-06 · kit verify fails a font stack on its quotes — FIXED 2026-11-30

- Seen learning Ant Design (antd 6.7.2): `font.family` and `font.code` failed the tokens step, kit `"Segoe UI"` against the browser's `'Segoe UI'` (antd's seed writes single quotes). Same stack, same meaning in CSS.
- Fixed (uncommitted): `compareToken` compares a `fontFamily` token by its names in order with the quotes taken off (`src/checks/domain/kit/token-compare.ts`); test in `test/checks/verify/token-compare.test.ts`.

### KF-07 · The press pass calls every Radix menu, select and popover trigger dead — FIXED 2026-11-30

- Fixed (uncommitted): `clickControl` dispatches pointerdown, mousedown, focus, pointerup, mouseup, then the click, at the control's middle (no real mouse: no hover side effects, no wait on covered controls); `openLayers` counts modal dialogs, shown menus and listboxes, and a use that opened one is followed by Escape; `scrollRest` waits for the page to stop scrolling before each watch. That last one also fixed a flaky gate test that existed at HEAD (`the press pass tells what each kind of control did` failed about 2 runs in 5: "Own B" after "Jumps down" saw the smooth scroll). New fixture `press-pointer.html`.

- Seen in `ai-chat-workspace-shadcn` v1 (2026-11-30): `ux/dead-control` on every "More actions" `SidebarMenuAction` (a `DropdownMenuTrigger`), capped at 5 findings, in both check rounds. In a real browser (Playwright, a real click) the menu opens: `role=menu` appears and the trigger gets `aria-expanded=true`.
- Cause: `playwright-press.ts` uses a control through `clickControl`, which calls `HTMLElement.click()` in the page: a click event with no `pointerdown`. Radix triggers (`DropdownMenu`, `Select`, `Popover`, `Menubar`) open on `pointerdown` (or a key), so the synthetic click does nothing. ADR 0085 says controls are used "under a real pointer". Every shadcn/Radix draft gets false dead-control reviews, and a real dead menu trigger is indistinguishable from these.
- Fix idea: click through Playwright (`element.click()` of the handle, the real pointer sequence) for buttons, keeping the synthetic click only where the real one cannot reach the element; a test with a trigger that opens on `pointerdown`.

### KF-08 · A theme switched by a provider prop cannot be a kit theme (Ant Design dark) — FIXED 2026-11-30

- Fixed (uncommitted, ADR 0106): a provider in kit.json may carry `themes` (props and bindings per theme); the entry hands the provider the shown theme's values by the choice (`choice["theme"] === "dark" ? … : …`, `providerSource`); `kitIssue.providerTheme` for an id that is not one of the kit's other themes; theme bindings are checked like the provider's own (`providerSets` in `sources.ts`); learner rule L31i.

- Seen learning Ant Design 6.7.2 (2026-11-30). antd switches light and dark only by `ConfigProvider theme={{ algorithm: theme.darkAlgorithm }}`; there is no class or `data-` switch (the learner read `es/config-provider`, `es/theme` and the docs; only a blog post plans one). kitvas themes switch by `attributes` on `<body>` (L31d to L31f), so the kit has the light theme only.
- The learner wrote down the dark values (bgLayout `#000000`, bgContainer `#141414`, bgElevated `#1f1f1f`, border `#424242`, primary `#1668dc`, text rgba(255,255,255,0.85) …) in its report; the code is `es/theme/themes/dark/`.
- Fix idea: a theme entry that names provider props per theme (a binding such as `theme` from a small module with the algorithm), and the frame mounts the provider with the shown theme's props. Same gap for any CSS-in-JS system whose scheme is a prop (MUI without CSS variables, Chakra v2).

### KB-104 · Press pass: a control used after one that starts a long smooth scroll is read as `page` (fixed 2026-12-01)

- Seen 2026-12-01 on the fixture `press.html`, once plan 36 (task 10) put a control into view at once: "Own B", used after "Jumps down", read `page` in place of `own`, in every run. Before that change the same test went red only under load (the flaky press test of the memory file).
- Cause: `scrollRest` (`src/checks/adapters/facts/playwright-press.ts`) waited at most 60 frames for the page to stop. The smooth scroll of that jump (about 2 900 px) lasts more than 70 frames in the check's browser, so the wait gave up while the page still moved; the next watch started on a moving page and took the rest of the scroll for that control's doing.
- In a draft: a control used after one that scrolls far and smoothly reads `page`, so a dead control there is never reported.
- Fixed (uncommitted): a page at rest still costs three frames; a page seen moving is followed to its end (still for 8 frames, at most 240 frames).
- Test: "the press pass tells what each kind of control did" (`test/checks/adapters/facts/playwright-press.test.ts`): red before the change, green three times alone and in the run of task 10's eight test files (56 of 56).

### KB-105 · `kit verify` can only run the whole kit (fixed 2026-12-01)

- Seen 2026-12-01, the owner asked why a run cannot be split by what does not work: a fix that touched four components of the Vuetify kit could be measured only by a whole run of 40 minutes, and every fix round of a learn pays the same.
- Cause: `verifyKit` had no way to name components. Its browser steps walk every example of the kit.
- Fixed (uncommitted): `kitvas kit verify <id> --only <Name>[,<Name>…]`. `schema`, `imports`, `types` and `tokens` run as before (no example is opened for them). `render`, `look` and `original` open the named components' examples alone. The answer carries `only` and is not written to `verify.json`, so the kit's record stays its last whole run. A name the kit lacks is `KIT_COMPONENT_NOT_FOUND`. The learn skill verifies a fix round this way and the whole kit once at the end.
- Tests: "with `only`, the browser opens the named components alone and nothing is saved", its twin and "`only` with a name the kit lacks throws and opens no browser" (`test/checks/verify/verify-kit.test.ts`). "verify --only hands the names on and says the run was for a part of the kit" (`test/cli/kit/kit.test.ts`).
- Related: `KB-097` (the whole run's time and its missing progress line) stays open for the speed project.

### KB-076 · Element ids vanish from a whole file or catalog when a JSX element sits on line 1000, 2000, 3000 and so on (fixed 2026-12-01)

- **Seen:** `kit verify angular-material`, step `render` (2026-12-01). All 103 components got `kitIssue.restNotForwarded` ("does not put the props it does not name on its root element"), though they do spread `...rest` on their root (`Divider.tsx`, for one).
  - The catalog page has no `data-ks` at all, and `build/js/index.js` starts with `globalThis.__KITVAS_IDS__ = {};`.
- **Why:**
  - esbuild prints a source object's line 1000 as `lineNumber: 1e3`. `SOURCE` in `src/render/domain/sites.ts:25` reads only `(\d+)`, so it finds 819 source objects for 820 calls.
  - `readSites` then returns `undefined` for the whole text, and `catalogMarks` returns `{}`.
  - Probe `scratchpad/ng-entry2.mjs` shows the unread object: `fileName: "kitvas-catalog.tsx", lineNumber: 1e3, columnNumber: 3`.
- **Reach:**
  - every catalog whose entry passes 1000 lines with a JSX element on a round line, so every large written kit fails `render` on every component;
  - a draft file that long has no element ids at all (the build only warns).
  - The same can happen for `columnNumber`.
- **Wanted:** read the number as esbuild prints it, with an exponent (`1e3`, `2e3`, `1e4`), and a test with an element on line 1000.
- Fixed (uncommitted): with `KB-087`, one cause. `SOURCE` in `src/render/domain/sites.ts` reads a line and a column as esbuild prints them, with an exponent.
- Test: "reads a line esbuild prints as 1e3" (`test/render/sites.test.ts`).
- Lab case: see `KB-087`.

### KB-087 · A JSX element on line 1000 of a file takes every element id of that file away (esbuild prints `1e3`) (fixed 2026-12-01)

- **Seen:** `kit verify vuetify` (2026-12-01, two runs). Step `render` failed 70 of the 72 components of the first wave with "does not put the props it does not name on its root element". Five tailors checked their components and every one spreads `...rest` on its root. The built catalog (`.kitvas/cache/catalog/vuetify/build/js/index.js`) holds no element mark at all. The two that did not fail had no example that rendered.
- **Cause:**
  - With `minifySyntax` off, esbuild still prints a number in its shortest form. A dev-JSX source object on line 1000 reads `lineNumber: 1e3` (2000 is `2e3`, 11000 is `11e3`).
  - `SOURCE` in `src/render/domain/sites.ts` reads `lineNumber:\s*(\d+)`, so that object is not counted. Openings and source objects no longer pair (928 against 926 in the vuetify catalog), and `readSites` returns `undefined` for the whole file.
  - Proven with a probe (esbuild 0.28.2): a file with `<div />` on line 1000 gives `lineNumber: 1e3`. The vuetify catalog pairs while its examples stop before line 1000, and breaks from the first example whose element starts on it. Taking one example off the front shifts the lines and makes it pair again.
- **Seen also:** the angular-material kit. Its last `kit verify` (2026-12-01) has 103 `render` issues, every one `restNotForwarded`. The same probe on its catalog gives 820 openings against 819 sources and no mark, so all 103 are this bug, not the kit.
- **Seen also:** the flowbite-svelte kit's first `kit verify` (2026-12-01): 163 of its 200 `render` issues are `restNotForwarded`, for 163 of 181 components. The probe gives 2526 openings against 2525 sources and no mark.
- **Effect:**
  - **Catalog:** `catalogMarks` gets no sites and returns `{}` silently (`build-catalog.ts:204`). In every kit whose catalog entry passes 1000 lines with an element on a thousand line, `kit verify` fails W10 for every component, whatever the components do. Tailors get told to fix code that is right.
  - **Draft:** a section `.tsx` with an element on line 1000, 2000, … loses every element id of that file. The editor cannot pick its elements and checks cannot name them. The build warns, but the warning does not say why.
  - The same holds for a column of 1000.
- **Wanted:** `SOURCE` (and the pairing) reads a number the way JavaScript does (`\d+(?:e\d+)?`, then `Number(…)`), with a test that has an element on line 1000. The catalog build warns, as a draft's does, when the sites cannot be read.
- **Code:** `src/render/domain/sites.ts` (`SOURCE`), `src/render/domain/catalog-mount.ts` (`catalogMarks`), `src/render/app/build-catalog.ts:204`, `src/checks/app/verify/render.ts:80`.
- Fixed (uncommitted): `SOURCE` in `src/render/domain/sites.ts` reads a line and a column as esbuild prints them, with an exponent.
- Test: "reads a line esbuild prints as 1e3" (`test/render/sites.test.ts`).
- Lab case, `restNotForwarded` of `kit verify`: Angular Material 103 to 1 (`Step`, a real one), Vuetify 159 to 1 (`VSparklineTooltip`, a real one), Flowbite Svelte by `kit verify flowbite-svelte --only` with 16 of the 163 components the baseline named (140 s): 16 to 0, `render` passed. The other 147 were not run again.

### KB-078 · A `key` after a spread breaks the build: `Could not resolve "kitvas-jsx"` (fixed 2026-12-01)

- **Seen:** `kit verify angular-material`, step `imports` (2026-12-01): `Could not resolve "kitvas-jsx" (…/components/ListItem.tsx:137)`, and the same in `ListOption.tsx:179`. Both lines are `<span {...{ matlistitemline: '' }} key={index} …>`, which is valid TSX.
- **Why:** when `key` comes after a spread, esbuild's automatic runtime falls back to `createElement`, imported from the bare import source. The build sets `jsxImportSource: 'kitvas-jsx'` but aliases only `kitvas-jsx/jsx-dev-runtime` (`src/render/adapters/esbuild-bundler.ts:37`, `:186`, `:273`). The bare name resolves to nothing.
- **Reach:** every kit component and every draft section written this way fails to build. The message names a module the author never wrote.
- **Wanted:** alias the bare `kitvas-jsx` too, to a module that exports React's `createElement`.
- **Workaround in the lab:** the tailor puts `key` before the spread.
- Fixed (uncommitted): the bare `kitvas-jsx` resolves to a module that exports React's `createElement` (`src/render/adapters/esbuild-bundler.ts`). Known limit: an element written this way gets no element id.
- Test: "builds a key written after a spread" (`test/render/esbuild-bundler.test.ts`).
- Lab case: not run again. The lab kit carries the workaround (`key` before the spread) and its files are the agents'. The test builds the exact line that failed.

### KB-094 · A dimension token of 0 is written as a bare `0`, and a `calc()` that uses it is dropped (fixed 2026-12-01)

- **Seen:** the Vuetify kit's second fix round (2026-12-01). `VSelect.2`, `VAutocomplete.2`, `VCombobox.2`, `VFileInput.2` and `.3`, `VColorInput.2` and `VDateInput.2` come out 24 px or 4 px shorter than their originals in the comfortable and compact densities (`VFileInput.2`: 24 px against 48 px). Group 3's tailor found the cause.
- **Cause:** `tokens.json` has `space.0` as `{ "value": 0, "unit": "px" }`. `src/kit/domain/css-vars.ts:68` writes it as `--kit-space-0: 0`, without the unit. `VField.module.css` feeds it into `min-height: calc(1.5rem + var(--vf-field-padding-top) + …)`. In `calc()` a unitless 0 added to a length is invalid, so the browser drops the whole `min-height`, and the field collapses.
- **Effect:** any kit whose components put a zero dimension token in `calc()`, `max()`, `min()` or `clamp()` loses that declaration, silently. Nothing in `tokens` or `types` sees it. The tailor worked around it by setting `--kit-space-0: 0px` on six roots of its own.
- **Wanted:** a dimension token keeps its unit, 0 too (`0px`, `0rem`). A bare `0` is right only where the value stands alone.
- **Code:** `src/kit/domain/css-vars.ts` (line 68).
- Fixed (uncommitted): a dimension or a duration of 0 keeps its unit (`src/kit/domain/css-vars.ts`). `CATALOG_FORMAT` went to 9 at the owner's word, so every catalog is built again.
- Tests: "a zero dimension keeps its unit", "a zero duration keeps its unit" (`test/kit/tokens/css-vars.test.ts`).
- Lab case: the Vuetify catalog now has `--kit-space-0: 0px`.

### KB-095 · `original`'s picture line is 100, so picture noise with no measured difference fails a component (fixed 2026-12-01)

- **Seen:** the Vuetify kit's fourth `kit verify` (2026-12-01). 300 of its `original` findings are picture scores. 175 of them are 99.5 or more, and 134 of those are the only finding of their example: no size, colour or place differs in the numbers. For example "VAvatar.2 at 1280 px looks 99.8/100 like its original (size 100, colour 99.8, structure 100)".
- **Cause:** `ORIGINAL_LINE` is 100 (`src/checks/domain/kit/look-score.ts`), and the step says "the picture must match exactly". Text smoothing, a spinner's frame or an anti-aliased curve moves the score by a tenth.
- **Effect:** five tailors in a row (groups 1, 5, 6, 7 and 8) spent a fix round reading such lines and changed nothing. The kit never passes `original`, so `valid` stays false. The real lines are hidden among them.
- **Wanted:** a picture score that is the only finding of its example and differs by less than what a person sees (or what the same page gives against itself in two shots) is not a finding. Or the line sits below 100 by that measured noise.
- **Code:** `src/checks/domain/kit/look-score.ts` (`ORIGINAL_LINE`), `src/checks/app/verify/original.ts`.
- **Cause found (2026-12-01, `docs/design/baseline-2026-12-01/lcd-probe.mjs`):** the copy's page and the original's page get different sub-pixel (LCD) text smoothing. Four noise pairs differ in 102 to 462 pixels by up to 141 of 255. With the browser started with `--disable-lcd-text` the same pairs differ by at most 2 of 255, and the one real difference of the set (the halo round `VRangeSlider.4`'s thumbs, 9 of 255) is unchanged. A lower line cannot do this: at 99.2 one example is noise and another is real. The fix is plan 35, Task 2: the flag at both launch sites and a noise of 2 levels; the line stays 100.
- Fixed (uncommitted): every browser of the checks starts with no sub-pixel text (`BROWSER_ARGS`, `src/checks/adapters/browser/launch-args.ts`), and the picture is scored after differences of at most `ORIGINAL_NOISE` (2 levels a channel) are taken out. The line stays 100. ADR 0108.
- Test: "noise of two levels is no picture finding" (`test/checks/verify/original.test.ts`).
- Lab case: Vuetify, components failed by a picture alone 137 to 1.

### KB-093 · To consider: `original` compares states that the source sets by script with a static original that never gets them (fixed 2026-12-01)

- **Seen:** the Vuetify kit's first fix round (2026-12-01).
  - Group 4: `VSlider` and `VRangeSlider` have "focus" and "pressed" lines on the thumb's size, place and opacity (0.24 against 1).
  - Group 10: `VStepper` and `VStepperVertical` have "hover 2 / active 2 / focus 2" lines.
- **Cause:** Vuetify sets these states with classes its script adds: `v-slider-thumb--focused` and `--pressed` on focus and press, and the group item's selection. The original is the server's markup with no script, so hovering, pressing or focusing it changes only what CSS pseudo-classes reach. The copy does what Vuetify does in a browser, adds the class, and gets a finding for it.
- **Seen again, at rest (Flowbite Svelte, 2026-12-01):** `Progressbar` and `Progressradial` start a `Tween` at 0 and set it to `progress` in an `$effect`, which runs only after mount. The server's markup, which is all a static original can be, shows `width: 0%` and the label "0.0%". A browser shows 45% at once (the tween's duration is 0 without `animate`). The copy does what the browser does and differs from its original in the fill and the label. The tailor can only drop the original (compared as `read`) or copy a look no browser shows.
- **Seen again, and it pushes the copy wrong (Vuetify, round 2):** the server original of `VStepperVertical` colours every step's avatar, because the group is not set when it renders. Vuetify greys the unselected ones after mount. Group 10's tailor changed the copy to colour them all, to clear the finding. The copy now shows a look no browser shows.
- **Effect:** every copy that gets an interactive state right has differences no fix can clear. They hide the state lines that are real.
- **Wanted:** the step reads a state only through what the original can show without script. Or it names a state that only the copy changes as advice, "the original has no script for this state", not as a difference.
- **Code:** `src/checks/app/verify/original.ts`, `src/checks/domain/kit/original-compare.ts`.
- Fixed (uncommitted): a frame whose markup under `#root` differs from the page at rest is `scripted`. A state only the copy's script sets is not compared and the example gets one advice, `originalScripted`. The shot is taken before the rest read, because the shot leaves an empty `style` attribute on every field. ADR 0108.
- Tests: "a class added on focus marks the state as set by script", "a field on the page marks no state as set by script" (`test/checks/original/live.test.ts`). "a state only the copy's script sets is advice", "a state scripted on both pages is compared" (`test/checks/verify/original.test.ts`).
- Lab case: Vuetify by `kit verify vuetify --only VSlider,VRangeSlider,VStepper,VStepperVertical` (122 s): lines in a state 86 to 4, 9 examples with 26 states as advice. The 4 left are real (a stepper button's state layer is twice the original's). Angular Material whole (422 s): 74 examples with 185 states as advice, `originalDiffers` 1130 at the baseline to 990.

### KB-096 · To consider: `original` holds a bar fixed to the window against a copy that stands in the page (fixed 2026-12-01)

- **Seen:** the Vuetify kit's second fix round (2026-12-01). Group 7's `VAppBar` (5 examples), `VBottomNavigation` (3), `VSystemBar` (2), `VNavigationDrawer` (3) and `VLayout` keep their findings round after round: 1248 px wide against 1280, 358 against 390, a drawer 24 px high against the window's 900, `VLayoutItem.1` "cannot be shot" (fixed and moved off screen).
- **Cause:** Vuetify's app bars and drawers are `position: fixed` to the window. The original page draws them so. The copy stands in the page, in the preview's 16 px padding, because a draft places it in a layout and a fixed bar would cover the draft. Both are right for their place, and no fix makes them meet.
- **Effect:** every app-shell part of a `code` kit keeps a page of findings that the tailor cannot clear. They hide a real difference in the same component.
- **Wanted:** the rules say how a copy of a part fixed to the window stands (in the page, as a draft needs it), and `original` compares such a root inside its own box: the size and place the window gives it are not a difference.
- **Code:** `reference/write-kit-code.md` (W37), `src/checks/domain/kit/original-compare.ts`, `src/checks/domain/kit/original-page.ts`.
- Fixed (uncommitted): a root with `position: fixed` stands in the page on both pages before anything is read (`standRoots`, `src/checks/adapters/layers/playwright-measure.ts`). ADR 0108.
- Test: "a fixed root stands in the page" (`test/checks/original/live.test.ts`).
- Lab case: Vuetify, the app shell's lines went to 0.

### KB-077 · A `code` kit's originals cannot load a package's style file, so the copy and the original load different fonts (fixed 2026-12-01)

- **Seen:** `angular-material` (2026-12-01). The person installed `material-icons@1.13.14` so that `Icon`'s ligatures draw.
  - The tailor could add `node_modules/material-icons/iconfont/filled.css` to `runtime.styles.files`, which the copies load.
  - It could not add the same file to `source.styles`: the schema's pattern for a `code` source refuses any path with `node_modules` (`reference/kit.schema.json`).
- **What happens:** the copies draw real icons and the originals draw the words ("home"). So the step `original` reports a difference that only the check's own setup makes, in every component with an icon.
- **Wanted:** `source.styles` may name an installed package's style file, read in place. The schema and `reference/write-kit-code.md` say so.
- **Code:** `reference/kit.schema.json` (`source.styles` of a `code` source), `src/checks/app/verify/original.ts`.
- Fixed (uncommitted): `source.styles` of a `code` source takes the paths `runtime.styles.files` takes, so it may name `node_modules/<package>/<file>.css`. The original's page loads it, and a sheet that is missing is named.
- Tests: "a code source's styles may name a package's file" (`test/kit/contract.test.ts`). "the page loads the shell's sheet and a package's sheet", "a package sheet that is missing is named" (`test/checks/verify/original-sheets.test.ts`).
- Lab case: the compiled Angular kit of the compiler spike names the four package sheets its copies load (the icon font and three weights of the text font). Its own examples then lost every `width` and `left` line (36 to 0), and a button group went from 123.14 px against 112.78 px to no difference.

### KB-102 · A kit's style path cannot name a scoped package's file (fixed 2026-12-01)

- **Seen:** reading `src/kit/domain/contract.ts` for `KB-077` (2026-12-01, plan 35, agent C). No lab kit has hit it yet; Vuetify's icon font (`@mdi/font`) would.
- **Cause:** `relPath` is `^(?!\/)(?!.*\.\.)[A-Za-z0-9_./-]+$`. It has no `@`, so `node_modules/@some-scope/icons/font.css` is refused in `runtime.styles.files`, and in a `code` source's `styles` once `KB-077` lets that field take `relPath`.
- **Wanted:** a style path may name a scoped package's file. `relPath` takes `@` and nothing else new: still relative, no `..`, no leading slash, no drive letter.
- **Code:** `src/kit/domain/contract.ts`, `reference/kit.schema.json` (generated), tests in `test/kit/contract.test.ts`. Rides with `KB-077` in plan 35, Task 3.
- Fixed (uncommitted): a style path may name a scoped package's file (`@scope/package/file.css`).
- Test: "a style path may name a scoped package's file" (`test/kit/contract.test.ts`).
- Lab case: the same run as `KB-077`. `node_modules/@fontsource/roboto/300.css` is in `source.styles`, the kit passes `schema` and the originals draw in that font.

### KB-084 · W47 and W49 leave the shell's own style sheet out, so every original of a `code` kit loses the app's text colour (fixed 2026-12-01)

- **Seen:** `kit verify vuetify` after its first five groups (2026-12-01). Step `original` gave 172 differences of one kind: "label has color #000000de; its original has #000000ff".
- **Cause:**
  - Vuetify's app colour is a rule of the shell: `.v-application { color: color-mix(… on-background … high-emphasis …) }`.
  - That rule lives in `VApp.css`, the style sheet of the component that draws the shell.
  - The base tailor wrote the shell's wrappers (`div.v-application …`) into `source.shell`, as W47 says, and the shared files into `source.styles`, as W49 says. `VApp.css` is neither a shared file nor marked by a `data-kv-scope` in any original, so the original pages draw the wrappers with no rule.
  - Their text falls back to the browser's opaque black, while the copies correctly carry the 87 % the app has (W41).
- **Wanted:** W47 or W49 says that the style files holding the rules of the shell's own elements go into `source.styles`, even when they belong to a component. Or kitvas loads the styles of the component whose classes the shell wrappers carry.
- **Code:** `reference/write-kit-code.md` (W47, W49), `src/checks/domain/kit/original-page.ts`.
- Fixed (uncommitted): rule text. W47 and W49 of `reference/write-kit-code.md` name the shell's own style sheet as a part of `source.styles`.
- Test: none, it is a rule for the agent.
- Lab case: Vuetify, the lines "color #000000de against #000000ff" went from 47 to 0. The kit's own fix round 2 ran between the two runs, so the number holds the rule and that round together.

### KB-027 · Kits cannot hold functions or hooks (antd notification, message, Modal.useModal, Form.useForm) (fixed 2026-12-01)

- Seen learning Ant Design: `notification`, `message`, `Modal.confirm`, `Modal.useModal`, `Form.useForm`, `Grid.useBreakpoint`, `App.useApp` went to `gaps` as `unsupported`. A draft imports only kit components from `@kit`, so it can never show an antd notification, and `kit exports` keeps `Grid` open (its default export is only `{ useBreakpoint }`). Same family as the shadcn `useSidebar` entry below.
- A draft cannot import `dayjs` either, so DatePicker, TimePicker and Calendar can show no set date (gaps `DatePicker.value`, `TimePicker.value`, `Calendar.value`).
- Fixed (uncommitted, plan 39): `helpers` in kit.json (ADR 0111): a function, a hook, an imperative API or a date library, with its import, kind and description. The generated entry re-exports each under its name, so a draft or an example imports it from `@kit`; the checks take it as a kit name; the section context lists the helpers once. Learner rule L13a.
- Tests: "a helper is re-exported by the generated entry under its name" and "a default import becomes `default as`" (`test/kit/contract/helpers.test.ts`); "a helper the kit lists is no unknown import from @kit; any other name still is" (`test/checks/code/code.test.ts`); "an example that names a helper gets it from the kit" (`test/render/build-catalog.test.ts`); "the context lists helpers and style props once, never per component" (`test/drafts/app/context.test.ts`).

### KB-029 · Text outside a CSS-in-JS kit's components is the browser's serif (antd) (fixed 2026-12-01)

- antd styles only its own components; plain text (a Dropdown trigger `<a>`, a page paragraph) shows in Times New Roman on the kit page and in drafts that set no font. antd's own answer is the `App` component (its wrapper sets the font, colour and line height from the tokens) or `antd/dist/reset.css`. The base learner chose no provider (the docs do not call `App` required).
- Fixed in the lab's kit (2026-11-30): the dark-theme learner added `App` to `runtime.providers`. Still seen in `enterprise-crm-antd` v1: the browser's 8 px body margin around the whole page, because the kit loads no `antd/dist/reset.css`; a learner adds it. The learner rules name neither (see the next entry).
- Fixed (uncommitted, plan 39): the symptom of `KB-030`: `kit verify` names a kit whose page keeps the browser's font or margin (`kitIssue.pageBase`, step `render`), and L31 asks for the base or reset sheet and the app wrapper or baseline.
- Tests: "a kit whose page keeps the browser margin or font is named once, with what is missing" and "a kit whose base sheet sets the margin and the font has no pageBase issue" (`test/checks/verify/verify-kit.test.ts`); "the catalog's own body rule is not the kit's margin; a page sheet that sets it is" and "text with the font a blank iframe's body has is no base; a sheet that sets a font is" (`test/checks/adapters/browser/playwright-browser.test.ts`).

### KB-030 · Learner rules: nothing asks for the system's own base stylesheet or app wrapper (fixed 2026-12-01)

- Seen learning Ant Design (2026-11-30): the kit came out with no `App` provider and no `antd/dist/reset.css`, though antd's getting-started pages import the reset and its docs offer `App` for global styles. Drafts then had serif plain text and the browser's body margin. L31 covers "style files the system needs globally" but a learner reads it as the component styles; a line that asks for the base or reset stylesheet and the app-level wrapper a system's docs set up would settle it.
- Seen again with the `mui` kit in `investment-platform-mui` v1 (2026-11-30): there is no `CssBaseline` among the providers, so the page keeps the browser's 8 px body margin (a white strip beside the drawer and above the app bar, also in the dark scheme), the body stays the browser's default font, and the SVG text of MUI X `Gauge` ("92%") draws in a serif. `kit verify` cannot see it: it reads tokens and render errors, not the page's base styles. Lab workaround: the learner adds `CssBaseline` to the kit's providers.
- Fixed (uncommitted, plan 39): L31 asks for the base or reset sheet the system's getting-started imports, and for the app wrapper or baseline in `runtime.providers`; `kit verify` names a kit whose page keeps the browser's body margin or font (`kitIssue.pageBase`). The catalog's own body rule never counts as the kit's margin, and text inside a form control is not read as the page's font.
- Tests: "a kit whose page keeps the browser margin or font is named once, with what is missing" and "a kit whose base sheet sets the margin and the font has no pageBase issue" (`test/checks/verify/verify-kit.test.ts`); "the catalog's own body rule is not the kit's margin; a page sheet that sets it is" and "text with the font a blank iframe's body has is no base; a sheet that sets a font is" (`test/checks/adapters/browser/playwright-browser.test.ts`).

### KB-031 · A draft cannot use a helper library the kit does not hold (drag and drop) (fixed 2026-12-01)

- Asked for in `project-management-mantine` (2026-11-30): "Use compatible dependencies for capabilities not provided by Mantine itself, such as drag and drop." A draft may import only `@kit`, React, the kit's icon package and its own files (R-COMPOSE-4), so `@dnd-kit/core` or `@hello-pangea/dnd` would be `ds/foreign-import`; and putting such a library in the kit fails on its render-prop API (`<Droppable>{(provided) => …}</Droppable>`, the same probe bug as Mantine's `Transition`). The board used native HTML5 drag and drop plus a "Move to…" menu. A kit (or the project's decisions) could name allowed helper packages for drafts, checked like the icon package.
- Fixed (uncommitted, plan 39): a library a draft needs goes into the kit as a helper and comes through `@kit` (ADR 0111). R-COMPOSE-4 names `kit.helpers`; `ds/foreign-import` stays for any other package.
- Tests: "a helper is re-exported by the generated entry under its name" and "a default import becomes `default as`" (`test/kit/contract/helpers.test.ts`); "a helper the kit lists is no unknown import from @kit; any other name still is" (`test/checks/code/code.test.ts`); "the context lists helpers and style props once, never per component" (`test/drafts/app/context.test.ts`).

### KB-035 · A kit's examples cannot use the kit's own icon package (fixed 2026-12-01)

- Seen learning Mantine (2026-11-30): 46 examples named Tabler icons (`IconCheck`, `IconSearch` …), as Mantine's docs do, and every one failed `types` ("Cannot find name") and `render` ("IconCheck is not defined"). Drafts may import from `kit.icons.package` since the package-icons fix (`importFindings`, `iconPackageOf`), but an example's `imports` names only kit components and the catalog imports nothing else, so a kit whose icons come from a package (Mantine, shadcn/ui, antd) cannot show an `ActionIcon`, an icon button or an icon in a menu in its own catalog and previews. The learners dropped the icons instead.
- Again with Primer 38 (2026-11-30): 20 examples named Octicons (`GearIcon`, `SearchIcon` …), the way Primer's own docs do, and failed `types` and `render`. In Primer the icon is the point of `IconButton`, so it cannot have a working example without one.
- Fixed (uncommitted, plan 39): an example may name icons of the kit's icon package: the catalog imports them by name from `icons.importPath`, `kit verify` types them, and the Insert pane adds their import when it puts such an example in a draft.
- Tests: "an example that names an icon of the kit's package imports it from the package" and "a kit with no icon package keeps unknownImport" (`test/render/build-catalog.test.ts`), "an example that names a helper and an icon of the package is typed with their imports" (`test/checks/verify/verify-kit.test.ts`); "the kit's names hold its helpers, and its icons are those its examples take from its package" (`test/edit/app/edit-state.test.ts`).

### KB-036 · The editor hides a `union` prop, and shows a written one as static, even when the kit lists its values (fixed 2026-12-01)

- Seen learning Mantine (2026-11-30): 176 props are `type: "union"` with `values` (Button `size`, `color`, `radius`; Stack and Group `gap`; Badge `size`), because their TypeScript type is a theme key or any CSS value (`MantineSize | (string & {})`). In Properties, `rows.ts:259` skips a prop the tag does not write unless its kind is in `EDITABLE`, and `controlOf` (`client/studio/edit/props/controls/prop-control.ts`) gives `union` the `static` control. So the props a person changes most on Mantine are neither discoverable nor editable, though the kit holds their choices. A `union` with `values` could get the chips (or the list) plus a free field, like an enum that also takes a typed value.
- Fixed (uncommitted, plan 39): a `union` that lists values shows them with a free field, and an open enum shows its values with Custom…. An `array` prop shows its written value as code, read only.
- Tests: "a union with values is shown, not hidden" (`test/client/studio/edit/props/controls/prop-control.test.ts`) and the row tests of `test/client/studio/edit/props/groups/rows.test.ts`; "an array prop shows its written value as code and no Custom…" (`test/client/studio/edit/props/controls/prop-control.test.ts`).

### KB-037 · Learner rules: gaps the Mantine learners named (fixed 2026-12-01)

- Seen learning Mantine 9.8.1 in kitvas-lab (2026-11-30, Sonnet learners):
  - No rule for a string union that also takes any string (`size: MantineSize | (string & {})`): written as `enum` xs to xl so the editor offers choices, which hides custom values.
  - No rule for theme-key unions (`color`, `radius`: a theme key or any CSS value): written as `union`, so the editor offers no choices for the props a person changes most.
  - No rule for style props (`m`, `p`, `c`, `bg`, `w`, `h`, `fz`, `fw`) and responsive object values (`cols={{ base: 1, sm: 2 }}`): written as `union` with `responsive: true` on some components and left out on others.
  - L31i speaks only of a theme module bound through `bindings`; a theme that is plain string props of the provider (`forceColorScheme: "dark"`) works under the schema but is not described.
  - `breakpoints` allows 4 values; Mantine has 5 (xs to xl), so `xl` (88em) was left out.
  - What it costs a draft (`project-management-mantine` v1, 2026-11-30): 15 `ds/bad-value` (`ActionIcon size={36}`, `Group gap={4}`, `Drawer size="100%"`, all valid Mantine) because the props became theme-key enums, and 10 `ds/unknown-prop` for Mantine style props (`mt`, `mb`, `px`) the kit does not list. The maker was right by Mantine and wrong by the kit; the patcher had to trade each for a theme key, a class or a `classNames` hook.
- Fixed (uncommitted, plan 39): a: an open enum (`open: true`). b: a theme key or any value of its kind is an open enum too. c: `styleProps` once for the kit and `responsive: true`. d: L31i names a scheme that is a plain provider prop (`themes` with `props`). e: up to six breakpoints.
- Tests: "open on an enum is valid and on a string is an issue", "an array prop is valid" and "six breakpoints are valid and seven are not" (`test/kit/contract/props.test.ts`); "an open enum takes a value that is no listed value; a closed one does not", "a kit style prop is known on a component that takes style props only" and "a responsive prop's { base: 1, sm: 2 } and an array literal are no bad value" (`test/checks/page/usage.test.ts`); "an open enum’s control offers its values and Custom…" (`test/client/studio/edit/props/controls/prop-control.test.ts`), "an open enum keeps a value it does not list, a string or a number" (`test/edit/structure/replace-tag.test.ts`).

### KB-038 · A system whose every component takes all style props cannot say so in the kit (fixed 2026-12-01)

- Seen in the `chakra-ui` kit and `travel-booking-chakra` v1 (2026-11-30). Chakra (like Mantine's `m`/`p`/`c`, MUI's `sx` and Box system props) lets every component take about 700 style props and state props (`position`, `zIndex`, `overflow`, `_hover`, `_dark`). `styling` is a list per component, so the learner wrote the same 45 names on 524 components, and a draft's ordinary `position`, `zIndex`, `objectFit` or `colorPalette` became `ds/unknown-prop`. The full list on every component is no way out either: `KITVAS context` copies each used component's `styling` into the section context, which was already 458 KB for one section of 168 components.
- Lab workaround: a curated set of about 115 names, checked against the installed `system.gen.d.ts`.
- Wanted: a kit-level style-prop set (one list, or "the system's style props" with the package's own source of names) that `usage.ts` reads and a context names once.
- Code: `reference/kit.schema.json` (`styling`), `src/checks/domain/page/usage.ts`, `src/drafts/app/context.ts`.
- Fixed (uncommitted, plan 39): `styleProps` in kit.json lists the style props once; a component that takes them lists `styleProps` in `styling`. `ds/unknown-prop` takes them as known on such a component, and the section context lists them once.
- Tests: "style props are one list of the kit, of at most 1000 names" (`test/kit/contract/props.test.ts`); "an open enum takes a value that is no listed value; a closed one does not", "a kit style prop is known on a component that takes style props only" and "a responsive prop's { base: 1, sm: 2 } and an array literal are no bad value" (`test/checks/page/usage.test.ts`); "the context lists helpers and style props once, never per component" (`test/drafts/app/context.test.ts`).

### KB-040 · `kit verify` tokens: a colour with a low alpha is read back rounded (fixed 2026-12-01)

- Seen verifying the `mui` kit (2026-11-30): the theme's divider `rgba(22, 33, 30, 0.12)` (token `#16211e1f`, exactly what MUI writes into `--mui-palette-divider`) was reported as `#1921211f` in the browser. The learner's reading: the colour goes through 8-bit premultiplied storage at alpha 31/255, which rounds 22 to 25 and 30 to 33. Lab workaround: the token now holds the rounded `#192121`, so the kit states a value the theme never set.
- Wanted: compare a translucent colour on its declared channels (the custom property's own text), or allow the rounding error that its alpha implies.
- Code: `src/checks/domain/kit/token-compare.ts`, `src/checks/app/verify/tokens.ts`.
- Fixed (uncommitted, plan 39): the colour is read through the probe's computed `color` when the browser writes `rgb()` or `rgba()`, and through the canvas only for other spaces, so the alpha is no longer premultiplied and rounded.
- Tests: "a translucent colour is read back exactly, in hex and in rgb(); oklch still reads" (`test/checks/adapters/browser/playwright-browser.test.ts`).

### KB-041 · `kit verify` render: a React warning is reported with its `%s` left in (fixed 2026-12-01)

- Seen verifying the `mui` kit (2026-11-30), on the kit page's "Verification problems": "React does not recognize the `%s` prop on a DOM element. If you intentionally want it to appear in the DOM as a custom attribute, spell it as lowercase `%s` instead. … inputProps inputprops". The console message's format string is shown as is, with its arguments glued on at the end, instead of being filled in ("React does not recognize the `inputProps` prop …").
- Code: the render step's console reading (`src/checks/app/verify/render.ts` and the browser session's console capture).
- Fixed (uncommitted, plan 39): the console text is filled from the message's arguments (`formatConsole`: `%s`, `%d`, `%i`, `%f`, `%o`, `%O`; `%c` and its style dropped), in `visit` and in `inspect`.
- Tests: the four `formatConsole` tests of `test/checks/page/page.test.ts` ("a warning's %s are filled in order…" and its three twins) and "a console error written as a format string is reported with its arguments filled in" (`test/checks/adapters/browser/playwright-browser.test.ts`).

### KB-043 · Learner rules: gaps the Chakra UI learners named (fixed 2026-12-01)

- Seen learning Chakra UI 3.38.0 in kitvas-lab (2026-11-30, 7 Sonnet learners, 616 components):
  - A component that takes both `as` and `asChild` (every Chakra 3 part): `polymorphic` holds one prop, so the learners chose differently (`as` on some, `asChild` on others, `asChild` also as a boolean prop on a few).
  - A component that renders no element (`DialogRoot`, `MenuRoot`, `TooltipRoot`, `For`, `ClientOnly`) or a hidden input cannot take style props; rule 4 of the brief gave every component the same `styling` list and the learners cut it by hand.
  - A component whose value is built by a helper, not a kit component (`createListCollection` for `SelectRoot`, `ComboboxRoot`, `ListboxRoot`; `createTreeCollection` for `TreeViewRoot`; `parseColor`, `parseDate`; `createToaster` for `Toaster`): its examples cannot hold the call, so Select, TreeView and the toasts have no examples or became gaps. A kit could name such helpers as allowed imports beside the components.
  - Shadows have no token type; `breakpoints` allows 4 values and Chakra has 5 (`2xl` dropped); spacing steps with a dot (`0.5`, Chakra's `--chakra-spacing-0\.5`) were left out of the CSS variable map.
- Seen again extending the `mui` kit (2026-11-30): a gap's `reason` is `missing`, `unsupported` or `unverified`, with no word for plumbing (contexts, providers, styled roots, a parent's slot components such as `SliderThumb`), so 23 such exports went in as `unsupported` with the real reason only in the learner's report. Wanted: a `plumbing` (or `part`) reason, or a rule that such exports are left out and `kit exports` stops counting them as `open`.
- Fixed (uncommitted, plan 39): a: `polymorphic` takes `prop` and `child`. b: a component that renders no element leaves `styleProps` out of `styling` (L11). c: helpers (ADR 0111). d: `shadow` tokens, six breakpoints, and a map value with an escaped character (`--chakra-spacing-0\.5`), read by the browser without the backslash. e: the gap reason `part`.
- Tests: "a polymorphic child alone is valid and an empty polymorphic is an issue" and "a gap with reason part is valid" (`test/kit/contract/props.test.ts`), "asChild on a component whose polymorphic child is asChild is not unknown" (`test/checks/page/usage.test.ts`); "a map value with an escaped dot is a variable name" and "the browser reads an escaped name by its property, without the backslash" (`test/kit/contract/css-var-names.test.ts`); the four tests of `test/kit/contract/tokens-types.test.ts`, "a shadow and an easing curve are read as the browser normalises them" (`test/checks/adapters/browser/playwright-browser.test.ts`), "a shadow variable that matches its token gives no tokens issue; one that differs does" (`test/checks/verify/verify-kit.test.ts`) and the four tests of `test/checks/verify/motion-compare.test.ts`; "a helper is re-exported by the generated entry under its name" and "a default import becomes `default as`" (`test/kit/contract/helpers.test.ts`).

### KB-049 · Learner rules: gaps the shadcn/ui learners named (fixed 2026-12-01)

- Seen while learning `shadcn-ui` in `projekty/kitvas-shadcn` (2026-11-30, seven Sonnet learners). Each was a judgement call the rules in `reference/learn.md` leave open:
  - L9 gives no type for an array prop (`Slider.value`, `ToggleGroup.value`, `Combobox` values); the learners wrote `union`.
  - An example can import only kit components, so a part that shows another library's output cannot show it for real: `ChartContainer` and its tooltip and legend need Recharts' `BarChart`, `Bar`, `XAxis`; `Toaster` needs `toast()` from `sonner`. The chart example drew a plain `<svg>`, the toaster example only the empty container, and four chart parts have no example. A kit needs a way to name such helpers (or the package's own exports) for its examples.
  - Nothing says what to do with what a component file exports besides components: hooks (`useSidebar`, `useComboboxAnchor`) and variant functions (`tabsListVariants`). They were skipped, and a draft cannot use them.
  - L13: whether Radix's boolean `asChild` counts as `polymorphic` is unclear; two learners chose differently in spirit (`Marker`, `Item`, `NavigationMenuLink` set it, `Button` does not).
  - A bare package imported by every file (`import { cn } from "cn"`) made four learners unsure whether it needs `resolve`; a line saying that packages resolve from `node_modules` without any entry would settle it.
  - L31 ("style files the system needs globally go to `runtime.styles.imports`") and L32 (the Tailwind entry goes to `runtime.styles.tailwind.entry`) do not say they exclude each other. The base learner put `src/index.css` in both, and `kit verify` failed `imports` with `Could not resolve "tailwindcss"`: the bundler read the entry's `@import "tailwindcss"` itself. L31 could say "except the Tailwind entry", or `kit check`/`verify` could name the double listing instead of the unresolved import.
- Fixed (uncommitted, plan 39): a: the prop type `array`. b and c: helpers (ADR 0111). d: `polymorphic.child` for a boolean prop that hands drawing to the child. e: L35d says an installed package resolves with no `resolve` entry. f: L32 says the Tailwind entry goes only to `runtime.styles.tailwind.entry`.
- Tests: "open on an enum is valid and on a string is an issue", "an array prop is valid" and "six breakpoints are valid and seven are not" (`test/kit/contract/props.test.ts`); "a polymorphic child alone is valid and an empty polymorphic is an issue" and "a gap with reason part is valid" (`test/kit/contract/props.test.ts`), "asChild on a component whose polymorphic child is asChild is not unknown" (`test/checks/page/usage.test.ts`); "a helper is re-exported by the generated entry under its name" and "a default import becomes `default as`" (`test/kit/contract/helpers.test.ts`).

### KB-065 · `kit verify` `tokens` misreads a translucent colour and makes the learner write a wrong value (fixed 2026-12-01)

- Seen learning Primer (2026-11-30). Three of Primer's light colours have a low alpha: `--bgColor-neutral-muted` `#818b981f`, `--borderColor-translucent` `#1f232826` and `--borderColor-disabled` `#818b981a`. `tokens` reported each as different ("#818b981f in the kit but #848c941f in the browser").
- No stylesheet holds `#848c94`. The read goes through a canvas, which stores premultiplied channels, so at alpha 31 of 255 a channel comes back up to about 8 units off.
- The kit's learner was told to copy "the browser's value" (rule L23) and did, so the kit now holds a value Primer never sets. `getComputedStyle` gives `#818b981f` exactly.
- Wanted: read colour variables by their computed value, not through a canvas, at least when the alpha is below 1. Or widen the tolerance by `255 / alpha`.
- Code: the variable probe the step `tokens` reads (`report.colors`), and the canvas paint in the checks adapters.
- Fixed (uncommitted, plan 39): as `KB-040`: the probe's computed `color` gives the exact channels and alpha of a translucent colour, in hex and in `rgb()`, so `tokens` no longer reports a right value and the learner no longer writes a wrong one.
- Tests: "a translucent colour is read back exactly, in hex and in rgb(); oklch still reads" (`test/checks/adapters/browser/playwright-browser.test.ts`).

### KB-074 · A kit's tokens have no type for shadows or easing curves, so no kit holds a system's elevation or motion (fixed 2026-12-01)

- **Seen** learning `microsoft-fluent` in kitvas-lab (2026-11-30, Fluent UI React 9.75.3). Fluent's theme objects hold 459 tokens; the base learner left out:
  - `shadow2` to `shadow64`;
  - the `*Brand` shadows;
  - `colorNeutralShadow*`;
  - the ten `curve*` easings.

  It did so because L21 lists only `color`, `dimension`, `duration`, `fontFamily`, `fontWeight` and `number`, and says "there is no shadow type yet, so leave shadows out". L21's group names have no `strokeWidth` either, so the learner made that group on its own.
- **Seen before:** the same gap learning Chakra UI (one line under "Learner rules: gaps the Chakra UI learners named").
- **Seen again:** learning Angular Material 22.3.0 (2026-12-01). Its Material 3 theme has these that the kit cannot hold as tokens:
  - the elevation shadows `--mat-sys-level0` to `level5`, which the tailors write as the source does, with `color-mix` of `--kit-color-shadow`;
  - the tracking (`--mat-sys-*-tracking`) and the state-layer opacities (`--mat-sys-hover-state-layer-opacity` and its siblings).

  The base tailor put the tracking and the opacities in groups of its own, `letterSpacing` and `opacity`, because L21 names neither. `tokens.ts` accepts them, since it checks only types. Whether the editor's token pickers offer a letter-spacing or opacity group is not checked.
- **Seen again:** learning Vuetify 4.3.5 (2026-12-01). The base tailor:
  - made an `opacity` group for `--v-hover-opacity` and its siblings, because L21 names none;
  - left the `.elevation-*` shadows out, because L21 has no shadow type;
  - left the letter spacing out, because the source writes it in `em` and a `dimension` token holds `px`;
  - left the overlay multipliers out (`--v-theme-*-overlay-multiplier`), because no group fits them.

  Every group tailor then writes shadows and letter spacing as raw values.
- **Not only Fluent:** no kit in the lab (Primer, Carbon, Chakra, MUI, Mantine, shadcn/ui, Ant Design, Fluent) holds a single shadow token, and no draft's SCSS in the lab writes a `box-shadow`.
- **Effect:**
  - The kit's own components still draw their shadows, because the system writes them itself.
  - A draft's own surface cannot be raised with the system's elevation. A card, a floating panel or a sticky bar of its own cannot use the system's shadow.
  - A raw shadow is refused: its colour is `ds/raw-color` (`COLOR_FUNCTION` in `src/checks/domain/code/styles.ts`).
  - So drafts go flat where the system would lift them, and nothing says why.
- **Wanted:**
  - the DTCG `shadow` and `cubicBezier` types (and `strokeWidth` among L21's group names), read by `src/kit/domain/tokens.ts`;
  - the CSS variable map for them;
  - `kit verify` `tokens` comparing them;
  - L21 saying how to write them.
- **Code:** `src/kit/domain/tokens.ts`, `reference/kit.schema.json`, rule L21 in `reference/learn.md`.
- Fixed (uncommitted, plan 39): the DTCG types `shadow` (one layer or a list) and `cubicBezier`, written as `box-shadow` and `cubic-bezier()` text; `tokens` compares them with what the browser writes. The editor offers neither, and Figma gets neither as a variable.
- Tests: the four tests of `test/kit/contract/tokens-types.test.ts`, "a shadow and an easing curve are read as the browser normalises them" (`test/checks/adapters/browser/playwright-browser.test.ts`), "a shadow variable that matches its token gives no tokens issue; one that differs does" (`test/checks/verify/verify-kit.test.ts`) and the four tests of `test/checks/verify/motion-compare.test.ts`.

### KB-002 · kitvas UI kit: no link that looks like a button (fixed 2026-12-01, closed 2026-12-02)

- Seen: `kitvas-showcase` v1. A site's "Install" leads to another page, so it must be a link (R-CONTROL-13), but the kit's `Link` is underlined text and its `Button` takes no `href`. The draft ended up with a plain `<a>` carrying the kit's own classes `kit-button kit-button--solid kit-button--accent`, which depends on the kit's class names.
- Wanted: `Button` with `href` (renders an `<a>`), or a `ButtonLink`, listed in `kit.json`.
- Code: `kits/kitvas-ui/tsx/action/Button.tsx`, `kits/kitvas-ui/kit.json`.
- Fixed by plan 36 (2026-12-01): `Button` takes `href` and then renders an anchor with the same look (`kits/kitvas-ui/tsx/action/Button.tsx`, `kits/kitvas-ui/kit.json`), with an example.
- Tests: "Button takes href and the catalog shows it in an example" (`test/kit/kitvas-ui-kit.test.ts`).
- Lab (2026-12-02): `kit verify kitvas-ui` valid, 0 issues after wave 1 (plan 36 ledger, `.superpowers/sdd/plan-36/progress.md`, "Wave 1 closed", run 2026-12-01). The by-hand look of the new parts at 390, 768 and 1280 px is in neither ledger.

### KB-003 · kitvas UI kit: Menu items cannot be links (fixed 2026-12-01, closed 2026-12-02)

- Seen: `kitvas-showcase` v1. The site menu under 768 px lists pages, but `MenuItem` has no `href`, so the draft navigates with `window.location.href` in `onSelect`: no real links, no "open in a new tab", nothing a crawler or a screen reader sees as a link.
- Wanted: a `MenuItem` with `href` that renders an `<a role="menuitem">`.
- Code: `kits/kitvas-ui/tsx/navigation/Menu.tsx`, `kit.json`.
- Fixed by plan 36 (2026-12-01): `MenuItem` takes `href` and renders an anchor with the same look (`kits/kitvas-ui/tsx/navigation/Menu.tsx`, `kits/kitvas-ui/kit.json`), with an example.
- Tests: "a Menu item takes href and the catalog says so, with an example" (`test/kit/kitvas-ui-kit.test.ts`).
- Lab (2026-12-02): `kit verify kitvas-ui` valid, 0 issues after wave 1 (plan 36 ledger, run 2026-12-01). The by-hand look at 390, 768 and 1280 px is in neither ledger.

### KB-005 · kitvas UI kit: Grid collapses at 960 and 640 px, not at 768 and 1024 (fixed 2026-12-01, closed 2026-12-02)

- Seen: the gallery maker of `kitvas-showcase` v1 wrote its own CSS grid because the kit's `Grid` collapses at 960 px and 640 px (`kits/kitvas-ui/scss/layout/_layout.scss:60` and `:66`), while the rules and the studio work at 390, 768 and 1280 px.
- Wanted: the kit's layout breakpoints match the widths kitvas checks, or `Grid` takes columns per width.
- Fixed by plan 36 (2026-12-01): the grid's sheet collapses at 768 and 1024 px (`kits/kitvas-ui/scss/layout/_layout.scss`).
- Tests: "the grid collapses at the widths kitvas checks, 768 and 1024 px" (`test/kit/kitvas-ui-kit.test.ts`).
- Lab (2026-12-02): `kit verify kitvas-ui` valid, 0 issues after wave 1 (plan 36 ledger, run 2026-12-01); `npm run sweep:layout`: 74 states, 0 with problems (plan 36 ledger, late night of 2026-12-01). The by-hand look at 390, 768 and 1280 px is in neither ledger.

### KB-006 · kitvas UI kit: Dialog has no size for wide content (fixed 2026-12-01, closed 2026-12-02)

- Seen: `kitvas-showcase` v1. `Dialog` is `min(var(--kit-size-measure), …)` wide with no size prop, so a preview dialog needs a class of the draft with its own width (and first came out edge to edge at 1280).
- Wanted: `size="lg"` (for example up to `--kit-size-page` with the page's side space).
- Code: `kits/kitvas-ui/scss/overlay/_dialog.scss`, `tsx/overlay/Dialog.tsx`.
- Fixed by plan 36 (2026-12-01): `Dialog`'s size takes the value `wide` (`kits/kitvas-ui/tsx/overlay/Dialog.tsx`, `kits/kitvas-ui/scss/overlay/_dialog.scss`). Plan 40 then gave the dialog its own width token with `KB-103`.
- Tests: "Dialog's size has the value wide" (`test/kit/kitvas-ui-kit.test.ts`).
- Lab (2026-12-02): `kit verify kitvas-ui` valid after wave 1 (plan 36 ledger, run 2026-12-01), and `kit verify kitvas-ui --only Dialog` valid, 0 issues after the width change (plan 40 ledger, `.superpowers/sdd/plan-40/progress.md`, "KB-103 live").

### KB-009 · `ux/keeps-input` reports every unchecked option of a radio group in an error state (severity fix) (fixed 2026-12-01, closed 2026-12-02)

- Seen: `kitvas-showcase-demo` v1, check 1 (2026-11-30): 5 fix findings on the kit `SegmentedControl`s "View" and "Viewport" in `error-network` ("Dark loses its value in the error state", "Tablet …"), though nothing was typed or lost.
- Cause (read in the code): `keepsInput` (`src/checks/domain/rules/ux-forms.ts:406`) keys a field by `ks` + `name`. Every radio of one group has the same `ks` and `name`, and a radio's value is its `value` only when checked, else `''` (`src/checks/adapters/facts/playwright-facts-controls.ts:121-125`). The baseline keeps the value of the group's first radio only: when the first one is checked, every unchecked radio in the error state reads `''`, which differs, so each is reported; when the first one is unchecked the baseline is `''` and the group is never checked at all. Proven in check 2: once the Viewport control started on its third option at 390 px, its findings at 390 went away and stayed at 1280.
- Fix idea: compare a radio group by its checked value (or skip unchecked radios), with a test of a group in an error state.
- Seen again: `kitvas-design-systems` v1 (2026-11-30), 3 fix findings on the Status `SegmentedControl` in `error-network` ("Verified loses its value…"), also after its fieldset was disabled in that state. Same cause: the first option, "All", is the checked one.
- Fixed by plan 36 (2026-12-01): `ux/keeps-input` compares a radio group by its checked value, and a group that lost its choice is one finding (`src/checks/domain/rules/ux-forms.ts`).
- Tests: "keeps-input is silent for a radio group whose checked value is kept", "keeps-input reports a radio group that lost its choice once, not once per radio" (`test/checks/rules/ux-forms.test.ts`).
- Lab (2026-12-02): `kitvas-showcase-demo` (the `ux/keeps-input` fixes on the Workspace `SegmentedControl`s, "Loading" ×4 and "Tablet" ×1) and `kitvas-design-systems` (the Status control, "Not yet tested" ×3) are in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`; `kitvas-compare` shows the same two gone.

### KB-010 · To consider: `ui/nested-frame` counts a 40 px monogram tile inside a card as a frame (fixed 2026-12-01, closed 2026-12-02)

- Seen: `kitvas-design-systems` v1, `Directory.tsx:159`: the system's monogram (a 40 × 40 square on `--kit-color-raised`, two letters, like an avatar) inside each directory card is reported as a framed box inside a framed box at 390 and 1280.
- Why: `frameMinWidth` is 40 and `frameMinHeight` 24 (`UI_NESTED_FRAME`, `src/checks/domain/guidelines/ui-layout.ts:115`), so a tile of `--kit-size-control-lg` is just big enough to count. A mark that holds only an icon or a few letters groups nothing, which is what the rule is about.
- Fix idea: skip a box whose content is one short text or one icon (a mark, an avatar), with a test of a card with an avatar tile.
- Seen again in `investment-platform-mui` v1 (2026-11-30): 9 reviews on the theme's own `Chip variant="status"` (a 1 px tinted border, "+1.25 %", "Completed") inside cards and grid cells. The patcher "fixed" them with `sx={{ border: 0 }}`, which overrides a variant the person asked to keep exactly; I reverted it. A badge or chip with one short label groups nothing, the same case as the monogram.
- Fixed by plan 36 (2026-12-01): `ui/nested-frame` takes a box of at most 64 px tall with one short text on one line, or one picture, as a mark and not a frame; the thresholds are in `UI_NESTED_FRAME` (`src/checks/domain/rules/ui-layout.ts`, `src/checks/domain/guidelines/ui-layout.ts`).
- Tests: "nested-frame gives a monogram tile and a one-label chip in a card no frame", "nested-frame still reports a card of a title and a paragraph inside a card" (`test/checks/rules/ui-layout.test.ts`).
- Lab (2026-12-02): `kitvas-design-systems` (`Directory:article/div/span`) and `investment-platform-mui` (five `Chip` findings in Overview, AssetDetails and Transactions) are in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-011 · `a11y/autocomplete` asks for autocomplete on a radio option labelled "Phone" (fixed 2026-12-01, closed 2026-12-02)

- Seen: the same check: the Viewport control's option "Phone" (a radio) gets "This field asks for something about the person but has no autocomplete value" in every state.
- Cause: `autocomplete` (`src/checks/domain/rules/a11y.ts:319`) skips only search fields; the word list matches "phone" in the radio's label. HTML's `autocomplete` does not apply to checkbox, radio, file, range or color inputs, so the rule should skip them (`NON_TEXT_TYPES` already lists them).
- **Seen again** in `email-client-fluent` v1, checks 2 and deep 1 (2026-12-01). The `DataGrid` header row's select-all radio is labelled by its column header, "Name and email", and the word "email" fires the rule on a radio at `Contacts.tsx:145`.
  - Round 2's patcher guessed the finding meant the "Search contacts" box. It gave that box `autoComplete="off"`, which changed nothing.
  - The finding names the row, not the radio, so nothing points at the real field.
- Fixed by plan 36 (2026-12-01): `a11y/autocomplete` leaves out the input types that take no text (`src/checks/domain/rules/a11y.ts`).
- Tests: "autocomplete skips the types that take no text: a radio or a checkbox labelled "Phone"", "twin: autocomplete still reports a text field labelled "Phone" with no autocomplete" (`test/checks/rules/a11y.test.ts`).
- Lab (2026-12-02): `email-client-fluent` (`a11y/autocomplete` on `Contacts:…/DataGrid/DataGridHeader/DataGridRow`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`; `employee-management-angular-material` shows the same rule gone on an Approvals checkbox.

### KB-012 · `ui/edge-gap` measures the text element's padding box, not where its text starts (fixed 2026-12-01, closed 2026-12-02)

- **Seen:** `email-client-fluent` v1, checks 2 and deep 1 (2026-12-01). A list group heading ("Today") gets "Text sits too close to the edge of the screen" at 390 px in every state.
- **What a browser read shows:** the heading's box runs from 8 to 382 px, but it has 16 px of side padding. Its text starts at 24 px from the screen edge, above the rule's 16 px.
- **Cause:** the rule (`src/checks/domain/rules/ui-layout.ts:187`) takes `box[0]` of the text node's element, its border box, and never subtracts the padding.
  - Any padded label, heading or chip near the edge is reported this way, whatever its padding.
  - Round 2's patcher was sent after it and could only guess: it raised the selector's specificity.
- **Wanted:** measure the text's own range (a `Range` over its text, or the content box) against the screen edge.
- **Code:** `edgeGap` in `src/checks/domain/rules/ui-layout.ts`, and the node box facts the page probe writes.
- Fixed by plan 36 (2026-12-01): `ui/edge-gap` measures `text.range`, the box of the text itself, which the page probe now writes (`src/checks/domain/rules/ui-layout.ts`, `src/checks/adapters/facts/playwright-facts-text.ts`).
- Tests: "edge-gap measures where the text starts, not the padded box of its element", "edge-gap still reports text that starts at 8 px, whatever its element is" (`test/checks/rules/ui-layout.test.ts`); "the text's range leaves the padding out: the heading's text starts 16 px inside its box" (`test/checks/adapters/facts/playwright-facts.test.ts`).
- Lab (2026-12-02): `email-client-fluent` (`ui/edge-gap` on `MessageList:div.3/div`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`. The `ui/edge-gap` findings that came on other drafts were read in plan 40 and are `KB-108`.

### KB-013 · To consider: `ux/loading-says-empty` reads an option's label as a message (fixed 2026-12-01, closed 2026-12-02)

- Seen: the same check: in `loading`, the disabled View control's option "Empty" (the name of the prototype's empty state) is reported as the loading state saying "Empty". The rule (`src/checks/domain/rules/ux-flow.ts:65`) reads every node's text; a control's label or option is not a message about the result. Possible fix: skip text inside form controls and their labels.
- Fixed by plan 36 (2026-12-01): `ux/loading-says-empty` leaves out text inside a form control or a label (`src/checks/domain/rules/ux-flow.ts`).
- Tests: "loading-says-empty: text inside a form control or a label is no message about the result", "loading-says-empty: a paragraph that says no results in a loading state is still a fix" (`test/checks/rules/ux-flow.test.ts`).
- Lab (2026-12-02): `kitvas-showcase-demo` (`ux/loading-says-empty` on the Workspace `SegmentedControl`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-019 · To consider: `ux/state-shift` and `ux/current-page` on a footer (fixed 2026-12-01, closed 2026-12-02)

- Seen: `kitvas-showcase` v1. `ux/state-shift` flags the footer of a list page because the list above it is shorter in another state, which every list page does. `ux/current-page` flags a footer `nav` whose links all lead out of the site, where no link can be the current page.
- Fixed by plan 36 (2026-12-01): both rules leave out what stands in `contentinfo` (`src/checks/domain/rules/ux-flow.ts`).
- Tests: "current-page: a navigation inside the footer has no current page to mark", "current-page: the main navigation in the header without a current item is still reported", "state-shift: what stands in the footer moves with the content above it, only the header is held" (`test/checks/rules/ux-flow.test.ts`).
- Lab (2026-12-02): `kitvas-showcase` (the footer's `ux/state-shift` ×2 and `ux/current-page`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`, as on `kitvas-showcase-demo`, `kitvas-design-systems`, `kitvas-changelog`, `kitvas-compare` and `kitvas-docs`.

### KB-022 · `ux/broken-anchor` cannot see a target the page's own script shows (fixed 2026-12-01, closed 2026-12-02)

- Seen in `kitvas-changelog` v1 (2026-11-30), state `empty` (a search for "kubernetes" hides every release). The Latest block's link `#v1.2.0` was reported as a fix. In a browser the link works: the timeline listens to `hashchange`, clears the search and scrolls to 1.2.0, 16 px under the sticky bars. The rule looks for the id in the state as rendered and never follows the link. It could click the link and look again.
- Fixed by plan 36 (2026-12-01): `ux/broken-anchor` is a state rule: it looks for the target in every state's visit at that width, so a target another state draws is no break (`src/checks/domain/rules/ux-forms.ts`).
- Tests: "broken-anchor leaves out a target that only another state draws", "broken-anchor twin: a target that no state draws is reported once" (`test/checks/rules/ux-forms.test.ts`).
- Lab (2026-12-02): `kitvas-changelog` (`ux/broken-anchor` on the link "#v1.2.0", a `fix`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-024 · A text's lines leave out the inline chips on them, so `ui/narrow-column` sees a narrow column (fixed 2026-12-01, closed 2026-12-02)

- Seen in `kitvas-changelog` v1 (2026-11-30) at 390 px: the entry "`kitvas status` and `kitvas init`, each with `--json`." runs two lines across the full 334 px body, yet was reported as "3 lines, longest about 21 characters".
- **Read on the saved build (2026-12-01): the facts are wrong, the rule follows them.** The words of a code chip are `inline-block` pieces. `inlineTexts` of `playwright-facts-text.ts` leaves an atomic inline child out ("a text block of its own"), so a line's characters and width are only those of the paragraph's own text nodes. Two entries of the build are still reported: "Skill evals for … in …, for the …, …, …, …, …, and … skills." reads as 50 characters on 3 lines with a longest line of 21, on lines that are full; a line that holds only chips is not counted at all.
- Wanted: `TextFacts.lines` and `longest` are those of the lines a person reads: an atomic inline child that sits on the text's lines gives its characters and its box to its line. `chars` and `whole` stay the text's own.
- Code: `src/checks/adapters/facts/playwright-facts-text.ts` (`inlineTexts`, `measure`).
- Plan 36, wave 2, agent N.
- Fixed by plan 36 (2026-12-01): an atomic inline child on a text's lines gives its characters and its box to its line (`src/checks/adapters/facts/playwright-facts-text.ts`).
- Tests: "a paragraph whose words are mostly chips and fills two lines reads as two lines of a real length", "a paragraph with chips squeezed into a narrow column still reads as a narrow column" (`test/checks/adapters/facts/playwright-facts-text.test.ts`).
- Lab (2026-12-02): `kitvas-changelog` (`ui/narrow-column` on `Entry:li/Text`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-025 · `ui/type-weights` says "only one weight" on a text-heavy page (fixed 2026-12-01, closed 2026-12-02)

- Seen in `kitvas-changelog` v1 (2026-11-30): "The page uses 1: 400", while every release version, category heading and "New in" is bold. 116 long entries outweigh the headings, so the 2 % share drops the bold weight and the page reads as one weight. A long editorial page with bold headings is the two-weight page the rule asks for.
- Fixed by plan 36 (2026-12-01): `ui/type-weights` counts a weight that a heading uses, whatever its share of the page's text (`src/checks/domain/rules/ui-type.ts`).
- Tests: "type-weights: bold headings over long regular entries are two weights, whatever their share", "type-weights: long entries under headings that are also regular are one weight" (`test/checks/rules/ui-type.test.ts`).
- Lab (2026-12-02): `kitvas-changelog` and `kitvas-compare` (`ui/type-weights`, "The page uses too many font weights, or only one") are in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-046 · `ux/visible-label` asks a label of a table's row checkboxes and of a date range's second input (severity fix) (fixed 2026-12-01, closed 2026-12-02)

- Seen in `enterprise-crm-antd` v1 (2026-11-30): "Select row", "Select current page" (antd `Table` `rowSelection`) and "End date" (the second input of `DatePicker.RangePicker`, under the visible label "Last activity") were three `fix` findings. A row's checkbox is named by its row in every data table, and a range picker's two inputs share one label; neither can carry a label of its own without breaking the system's pattern.
- Seen again in `employee-management-angular-material` v1 (2026-12-01, Angular Material kit): 17 `fix` findings in every check, all of this kind. They are People's row checkboxes and "Select all on this page", the Approvals cards' checkboxes, the `DateRangeInput`'s "Start date" and "End date", and the `ChipInput`'s "Add a skill". After three fix rounds they were the only `fix` findings left.
- Fixed by plan 36 (2026-12-01): `ux/visible-label` leaves out a named checkbox or radio in a table row and a named input whose group has a visible label; the facts `inRow` and `groupLabelBox` come from `src/checks/adapters/facts/playwright-facts-controls.ts` (`src/checks/domain/rules/ux-forms.ts`).
- Tests: "visible-label leaves out a named checkbox in a table row", "visible-label twin: an unnamed checkbox in a row is still a fix", "visible-label leaves out a named input whose group has a visible label", "visible-label twin: a named input whose group has no visible label is reported" (`test/checks/rules/ux-forms.test.ts`); "a checkbox knows it sits in a table row or a role="row"; one outside a row does not", "a group's visible label has a box; a visually hidden legend and no group give none" (`test/checks/adapters/facts/playwright-facts.test.ts`).
- Lab (2026-12-02): `enterprise-crm-antd` (`ux/visible-label` "Select row" ×2, a `fix`) and `employee-management-angular-material` ("Select all on this page" and "Select Anders Holm" ×3, `fix`) are in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`. The lists do not name "Select current page" or "End date" separately.

### KB-050 · kitvas UI kit: in the light theme `line` disappears on `canvas` (fixed 2026-12-01, closed 2026-12-02)

- Seen in `kitvas-changelog` v1 (2026-11-30): the timeline's rail, the rules between releases and the sticky toolbar's edge vanished in the light theme. `line` is 225,228,232 and `canvas` 228,230,234 (about 1.03 to 1); on `panel` (white) the same line reads. In the dark theme `line` (44,47,54) reads on `canvas` (15,16,19). The draft uses `line-strong` instead. The kit could offer a divider that reads on every ground, as its fields' `boundary` does; the other kitvas.com pages with rules on `canvas` (docs) may have the same gap in light.
- No check reports it: a 1 px divider is decoration to the contrast rules.
- Fixed by plan 36 (2026-12-01): a: the light theme's `line` is `#ced0d4`, 1.236 to 1 on `canvas` and 1.544 on `panel` (`src/studio/theme/tokens.ts`, then `npm run kit-ui-tokens`); the owner kept it on 2026-12-02. b: the new rule `ui/faint-divider` reports a 1 px line that hardly shows on its ground (`src/checks/domain/rules/ui-edges.ts`).
- Tests: "the light line reads on canvas and on panel at least as well as the dark line reads on its weaker ground" (`test/kit/kitvas-ui-kit.test.ts`); "faint-divider: a 1 px border that is nearly the colour of its ground is reported", "faint-divider: a rule 1 px high painted in the faint colour is reported", "faint-divider: a line that reads on its ground gives nothing" (`test/checks/rules/ui-edges.test.ts`).
- Lab (2026-12-02): `kit verify kitvas-ui` valid after wave 1 (plan 36 ledger, run 2026-12-01); the owner decided the light `line` stays `#ced0d4` (plan 40 ledger, "Owner on the looks"). `ui/faint-divider` came on `kitvas-landing`, `kitvas-compare`, `kitvas-showcase-demo`, `healthcare-management-carbon` and others in `.superpowers/sdd/plan-40/measure/summary.md`; the ledger reads the 1.06 ones on the dark theme as true.

### KB-051 · kitvas UI kit: an external `Link`'s icon wraps alone (fixed 2026-12-01, closed 2026-12-02)

- Seen in `kitvas-changelog` v1 (2026-11-30), intro at 1280 px: "Keep a Changelog" stayed at the end of one line and its "opens in a new tab" icon started the next. `kits/kitvas-ui/tsx/action/Link.tsx` puts the icon after the text with nothing holding the two together, so the line may break between them. The draft works around it with `white-space: nowrap` on its short links; the kit could keep the last word and the icon together.
- Fixed by plan 36 (2026-12-01): an external `Link` puts a word joiner before its icon, so the icon stays on the last word's line (`kits/kitvas-ui/tsx/action/Link.tsx`).
- Tests: "an external Link keeps its icon with the last word: a word joiner comes before the icon" (`test/kit/kitvas-ui-kit.test.ts`).
- Lab (2026-12-02): `kit verify kitvas-ui` valid after wave 1 (plan 36 ledger, run 2026-12-01). The joiner stays in the link's accessible name; `KB-107` was found from that on `kitvas-landing` and fixed in plan 40. The by-hand look at 1280 px is in neither ledger.

### KB-052 · kitvas UI kit: no static callout; `Alert` is a live region (fixed 2026-12-01, closed 2026-12-02)

- Seen: `kitvas-docs` v1 (notes and warnings) and `kitvas-changelog` v1 (upgrade steps, breaking changes), 2026-11-30. Both pages need a block that sits in the text with a tone, an icon and a title, read once like any text. The kit's `Alert` (`kits/kitvas-ui/tsx/feedback/Alert.tsx`) always renders `role="status"` or `role="alert"`, so a screen reader announces a page's old warning or a past release's breaking change as news on every load; each page drew its own block instead. A candidate for the kit (owner 2026-11-30: useful parts go into kitvas-ui): a `Callout` with the same tones and no live role, or an `Alert` prop that drops the role.
- Fixed by plan 36 (2026-12-01): `Alert` takes `live` (true by default), and `live={false}` is the static callout (`kits/kitvas-ui/tsx/feedback/Alert.tsx`).
- Tests: "Alert takes live, true by default, and live={false} is the static callout" (`test/kit/kitvas-ui-kit.test.ts`).
- Lab (2026-12-02): `kit verify kitvas-ui` valid after wave 1 (plan 36 ledger, run 2026-12-01). The by-hand look is in neither ledger.

### KB-055 · `ux/visible-label` asks a label of MUI Select's hidden native input (severity fix) (fixed 2026-12-01, closed 2026-12-02)

- Seen in `investment-platform-mui` v1, checks 1 to 3 (2026-11-30): `"currency" has no label that stays on screen` on the app bar's currency `Select`, and `"text" has …` on the DataGrid's "Rows per page" select. Both are MUI's `<input class="MuiSelect-nativeInput" aria-hidden="true" tabindex="-1">`, a hidden form value behind the real combobox, which has its visible `InputLabel`. A probe listed the page's inputs: every flagged one is that element. The patcher, told to fix the finding, swapped a correct `FormControl`/`InputLabel`/`Select` for a `TextField select` the kit does not allow (`children`), so the false finding cost a new real one.
- Wanted: the rule leaves out an input that is `aria-hidden="true"` and out of the tab order (also MUI X pickers' hidden inputs), with a test of MUI's Select markup.
- Code: the `ux/visible-label` rule in `src/checks/domain/rules/`.
- Fixed by plan 36 (2026-12-01): `ux/visible-label` leaves out an `unreachable` input (`aria-hidden="true"` and out of the tab order); the fact comes from `src/checks/adapters/facts/playwright-facts-controls.ts` (`src/checks/domain/rules/ux-forms.ts`).
- Tests: "visible-label leaves out an unreachable input behind a visible control", "visible-label twin: a reachable input with no label is still a fix" (`test/checks/rules/ux-forms.test.ts`); "a hidden native input behind a combobox is unreachable; a plain or focusable one is not" (`test/checks/adapters/facts/playwright-facts.test.ts`).
- Lab (2026-12-02): `investment-platform-mui` (`ux/visible-label` "text" ×2 on the app bar Select and the DataGrid, both `fix`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-062 · `a11y/contrast-on-image` on a badge with its own opaque background (severity fix) (fixed 2026-12-01, closed 2026-12-02)

- Seen in `healthcare-management-carbon` v1, deep check 3 (2026-11-30): the unread count on the header's bell (white "4" on Carbon's `support-error` red, a 16 by 16 box with its own background, 5:1) is reported as "hard to read over the image or gradient behind it", because the bell's SVG icon lies partly under the badge's box. The text never meets the icon: its own background covers it. A count badge over an icon is the usual pattern of every header.
- Wanted: the rule takes the nearest opaque background between the text and the image first, and reports only when the text really sits on the image.
- Code: the `a11y/contrast-on-image` rule in `src/checks/domain/rules/`.
- Fixed by plan 36 (2026-12-01): `a11y/contrast-on-image` takes the nearest opaque background between the text and the image as the ground (`src/checks/domain/rules/deep.ts`).
- Tests: "a11y/contrast-on-image: a badge with its own opaque ground is not on the image", "twin: a11y/contrast-on-image still reports text straight on the image, or on a see-through ground" (`test/checks/rules/deep.test.ts`).
- Lab (2026-12-02): `healthcare-management-carbon` (`a11y/contrast-on-image`, a `fix`, on `Shell:Theme/Header/HeaderGlobalBar/div.2/span`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-066 · `ds/foreign-import` reads `import` lines inside a string (fixed 2026-12-01, closed 2026-12-02)

- Seen in `repository-management-primer` v1, check 1 (2026-11-30). Four fix findings ("`node:timers/promises` is not the kit", "`vitest` is not the kit") point at `code-data.ts`. That file holds sample source files as template strings, and their lines happen to start with `import … from '…'`.
- The draft itself imports nothing foreign. A code viewer, a docs page or a tutorial draft cannot show real code without this finding.
- Wanted: the rule reads the import declarations of the file's syntax tree, not lines of text.
- Code: the `ds/foreign-import` rule in `src/checks/domain/code/`.
- Fixed by plan 36 (2026-12-01): `ds/foreign-import` reads imports with strings, template literals and comments blanked (`src/checks/domain/code/code.ts`).
- Tests: "an import line inside a template string or a block comment is no import of the draft", "twin: a real foreign import beside a code sample string is still reported, where it is" (`test/checks/code/code.test.ts`).
- Lab (2026-12-02): `repository-management-primer` (`ds/foreign-import` ×4 on `code-data.ts`, lines 192, 371, 409 and 427, all `fix`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-067 · `a11y/aria-hidden-focus` gives the person a fix for the focus guards a kit's runtime inserts (fixed 2026-12-01, closed 2026-12-02)

- **Seen:** in `email-client-fluent` v1, check 2 (2026-12-01), on the kit `microsoft-fluent`. Two `fix` findings came up in every state at both widths:
  - one with no file and no element;
  - one on `MessageList.tsx:237`, the plain `div` around a `List`.
  
  Eight more were `review`, each marked "comes from inside the kit component".
- **The cause:** a browser read of the built page found 54 aria-hidden elements that can be focused. All 54 are Fluent's focus guards, `<i tabindex="0" role="none" aria-hidden="true" data-tabster-dummy>`.
  - Fluent's focus manager (tabster) puts them around `Toolbar`, `TabList`, `List` and the provider by design.
  - The ones with `isOutside=true` sit outside the component's root, so the check cannot tie them to a kit component and blames the draft's wrapper or nothing at all.
  - The draft has no aria-hidden element of its own that holds focus.
- **Why it matters:** the patcher spent its effort on these and could not fix them. Round 1 swapped a `Card` for a `Button` row and a `TagGroup` for a plain list, partly to quiet them.
- **Wanted:**
  - An element the kit's runtime inserted, and not the draft's source, is the kit's. Known focus guards (`data-tabster-dummy`, and the focus-trap sentinels of other systems, `data-focus-guard`) are never a `fix`.
  - At most there is one `review` note naming the kit, not one per state.
- **Code:** the axe facts in `src/checks/adapters/facts/`, and how a finding finds its element and owner in `src/checks/domain/`.
- Fixed by plan 36 (2026-12-01): an axe node that is a focus guard by structure (no content, `aria-hidden="true"`, a `tabindex`, no box) is marked `guard` by the axe read and gives no finding (`src/checks/adapters/browser/playwright-browser.ts`, `src/checks/domain/page/page.ts`).
- Tests: "a focus guard gives no finding; a focusable button inside an aria-hidden region is a fix" (`test/checks/page/page.test.ts`); "a focus guard among axe nodes is marked; a real control in a hidden region is not" (`test/checks/adapters/browser/playwright-browser.test.ts`).
- Lab (2026-12-02): `email-client-fluent` (`a11y/aria-hidden-focus`: two `fix`, one with no element and one on `MessageList:div.3`, and the eight reviews) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.

### KB-071 · `a11y/text-spacing` names the page's root and nothing a person can find (fixed 2026-12-01, closed 2026-12-02)

- **Seen:** `repository-management-primer` v1, deep checks 1 to 3 (2026-12-01). A `fix` on `App.tsx:177`, the root `div.app`, in the `org` state at 390 px.
- **What happened next:**
  - **First read:** under the WCAG 1.4.12 spacing, the header's last two items reached 2 and 52 px past the screen edge.
  - **Round 4:** the header now wraps.
  - **Second read:** under the same spacing, the root is `overflow: visible`, its scroll size equals its box, nothing reaches past it, and nothing is cut except visually hidden text.
  - **Deep check 3:** still raised the same finding on the root.
- **Why it matters:** two patcher rounds went into a finding with no element to fix. The rule (`src/checks/domain/rules/a11y.ts:100`) reports the first node of an overlapping pair, or a node clipped or spilling. When that node is the root, the patcher learns nothing.
- **Wanted:**
  - The finding names both elements of an overlapping pair, or the text that is cut, with their boxes.
  - A pair whose first node is the page's root is reported on the other node.
- **Code:** `readSpacing` and the pairs in `src/checks/adapters/facts/playwright-passes.ts`, and the rule in `src/checks/domain/rules/a11y.ts`.
- Fixed by plan 36 (2026-12-01): the spacing pass lists the text blocks that are cut and the overlapping pairs (`src/checks/adapters/facts/playwright-passes.ts`), and `a11y/text-spacing` reports each cut block, and each pair once on its second node naming both, never the root (`src/checks/domain/rules/a11y.ts`).
- Tests: "text-spacing reports a pair of overlapping texts once, on its second node, naming both", "text-spacing never reports the page root: a pair that starts at the root lands on the other node", "twin: text-spacing still reports a clipped paragraph, not its root" (`test/checks/rules/a11y.test.ts`); "spacing names the text that is cut, not its box or hidden text; overlaps are pairs" (`test/checks/adapters/facts/playwright-facts-passes.test.ts`).
- Lab (2026-12-02): `repository-management-primer` (`a11y/text-spacing`, a `fix`, on `App:div.2`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`. The `a11y/text-spacing` findings that came on other drafts were read in plan 40 and are `KB-110`.

### KB-072 · `a11y/focus-contrast` flags a ring that a browser read finds clear (fixed 2026-12-01, closed 2026-12-02)

- **Seen:** `repository-management-primer` v1, deep checks 1 and 2 (2026-12-01).
  - The finding is a `fix` on `IssueDetails.tsx:290`, the menu button joined to "Close issue" in a `ButtonGroup`, in the `issue` state at 1280 px.
  - Round 3 made its ring inset. The finding stayed.
- **What the page shows:** a keyboard probe (Shift+Tab, then Tab) reads the ring as `:focus-visible` with `outline: 2px solid rgb(31, 35, 40)` and offset `-2px`.
  - The button's ground is `rgb(246, 248, 250)` and its neighbour's is the same. That is about 15:1.
  - So the check reads a different ring or a different ground. The finding does not say which colours it compared, so the patcher has nothing to work from.
  - **Round 4:** the two controls were split into a plain `Button` and a separate `IconButton` with Primer's own ring, `2px solid rgb(9, 105, 218)` on `rgb(246, 248, 250)`, about 4.9:1. Deep check 3 still raised the same finding.
- **Wanted:**
  - The finding names both colours it compared, the ring's and the ground's, and where the ground was read.
  - The ring is read as it shows under `:focus-visible` after a keyboard move, inset rings included.
- **Read on the saved build (2026-12-01): the ring is read right, the ground is not.** `FocusStop.ring` is `#0969da`; `ringGround` is `#25292e`, 2.82:1. That dark ground is the button's own tooltip (`role="tooltip"`), which the focus opens above the button: the first spot the ground is read at is just above the box, and the tooltip is the topmost element there. Beside and below the button the page is white, and the button's own ground is `#f6f8fa`: 4.88:1 either way.
  - A second miss in the same read: a ring drawn inside the box (`outline-offset` of minus its width or less) meets the control's own ground, yet it is compared with what is outside.
- **Wanted, as a fix:**
  - The ground beside a ring is never a layer the focus itself opened (a tooltip, a popover).
  - A ring inside the box is read against the control's own ground.
  - The finding's hint names both colours and the ratio.
- **Code:** `src/checks/adapters/facts/playwright-facts-focus.ts` (`readStop`: `spots`, `ringGround`, `reach`), and the rule `focusContrast` in `src/checks/domain/rules/a11y.ts`.
- Plan 36, wave 2, agent X.
- Fixed by plan 36 (2026-12-01): `readStop` never takes a layer the focus opened (a tooltip) as the ground, and reads a ring inside the box against the control's own ground (`src/checks/adapters/facts/playwright-facts-focus.ts`); the hint names both colours and the ratio (`src/checks/domain/rules/a11y.ts`).
- Tests: "the ground beside a ring is never a tooltip the focus opened", "a button in a dark bar has the bar as the ground of its ring", "a ring drawn inside the box is read against the control, one outside against the panel" (`test/checks/adapters/facts/playwright-facts-focus.test.ts`); "focus-contrast names the ring, the ground and their ratio in its hint" (`test/checks/rules/a11y.test.ts`).
- Lab (2026-12-02): `repository-management-primer` (`a11y/focus-contrast`, a `fix`, on `IssueDetails:…/ActionMenu/ActionMenu.Anchor`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`. The `a11y/focus-contrast` findings that came on Primer buttons were read in plan 40 and are `KB-115`.

### KB-100 · To consider: `ux/dead-control` on the navigation item of the page you are on (fixed 2026-12-01, closed 2026-12-02)

- **Seen:** `employee-management-angular-material` v1, deep checks 3 and 4 (2026-12-01): "Pressing "People" changes nothing on the page." "People" is the current view, with `aria-current="page"` and the kit's activated look, so pressing it changes nothing by design. The other five items change the view.
- **Wanted:** the press pass skips a control with `aria-current` (`page`, `step`, `true`) or `aria-selected="true"` in a tab list, or the rule leaves such a control out.
- **Code:** `src/checks/adapters/facts/playwright-press.ts`, the `ux/dead-control` rule.
- Fixed by plan 36 (2026-12-01): the press pass does not use a control with `aria-current` other than `false` (`src/checks/adapters/facts/playwright-press.ts`).
- Tests: "a control of the current page is not used; its neighbours are" (`test/checks/adapters/facts/playwright-press.test.ts`).
- Lab (2026-12-02): `employee-management-angular-material` (`ux/dead-control` "Pressing "People" changes nothing", on `Shell:…/NavList/Tooltip/ListItem`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`; so are the two on `travel-booking-chakra`. A toggle button that is already chosen ("table_rowsTable") came as a `ux/dead-control` and the ledger puts it in the same family.

### KB-018 · To consider: a draft cannot frame anything, not even its own files (fixed 2026-12-02)

- Seen: the `/showcase/:slug` draft (2026-11-30) needs a live preview of another prototype. The prototype origin's CSP is `default-src 'none'` with no `frame-src` (`src/studio/security/response-headers.ts`, `frameHeaders`), so any `<iframe>` in a draft is blocked in the studio (it works in the check, which opens the build from disk). A draft cannot show a live demo, an embedded video or a map.
- This is a security choice, not a slip: allowing `frame-src` for the prototype origin's own files would need its own ADR (the sandbox, the frame key). Recorded so the owner can decide.
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): the owner decided that a draft may frame files of its own prototype origin only, and that the per-run key in every address alone guards who frames (no `frame-ancestors`). `frameHeaders` adds `frame-src` for the prototype origin, and a framed navigation is let through whatever its fetch site (`src/studio/security/response-headers.ts`, `src/studio/security/request-checks.ts`). Another site stays blocked by `frame-src`. ADR 0113, and ADR 0022 is changed in part.
- Tests: "the prototype's policy frames its own origin and no other" (`test/studio/security/response-headers.test.ts`); "a framed navigation with any fetch site is let through", "a top-level navigation from another site is still refused" (`test/studio/security/request-checks.test.ts`); "a draft page's frame of its own build file loads and runs", "a frame of another origin stays blank", "a page of another origin gets nothing from a prototype address without the key" (`test/studio/server/nested-frames.test.ts`).
- Lab (2026-12-02): a scratch draft `frame-probe` on the lab copy frames its own `index.html?inner=1` in the studio through Playwright: the inner frame is found, its text "Inner page runs", no refusal in the console, the frame key redacted in the log (`.superpowers/sdd/plan-40/progress.md`, "KB-018 live").

### KB-033 · The kit catalog never draws a kit's other themes (fixed 2026-12-02)

- Seen learning Mantine (2026-11-30): `?example=Button.1&opt-theme=dark` on the catalog page still shows `data-mantine-color-scheme="light"`; the catalog's example page reads no option, and the provider's per-theme props are passed only when a draft version has the option `theme` (`mount.ts`). So `kit verify` (render, tokens), the kit page and the previews show the default theme only, and a provider-switched dark theme (Mantine `forceColorScheme`, antd `darkAlgorithm`) is first drawn in a draft. The antd dark theme was checked that way, in `enterprise-crm-antd`.
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): the catalog page reads `opt-theme=<id>` from its address and shows the example in that theme, its attributes through the frame's theme switch and its providers' props per theme; an id the kit lacks shows the default theme (`src/render/domain/catalog-mount.ts`, `src/render/app/build-catalog.ts`, `client/frame/page/theme-attributes.ts`).
- Tests: "the catalog page shows the example in the theme its address names", "an id the kit lacks shows the default theme", "a theme's provider props reach the example" (`test/render/build-catalog.test.ts`); "a theme's attributes are on both targets, and another theme's are taken off both" (`test/client/frame/page/theme-attributes.test.ts`).
- Lab (2026-12-02): primer `kit verify --only Button` and `--only IconButton` on the lab copy: `tokens` compares each theme file and names `tokenMismatchTheme` for the themes with a wrong value (`.superpowers/sdd/plan-40/progress.md`, "Part B live results").

### KB-034 · `kit verify` `types` fails a render-prop on its own probe value (fixed 2026-12-02)

- Seen learning Mantine (2026-11-30): `Transition does not accept children=() => {}: Type '() => void' is not assignable to type '(styles: CSSProperties) => Element'`. The prop is rightly `callback`; the types step probes every callback with `() => {}`, which no render-prop (a function that must return an element) accepts. Leaving `children` out does not help: the probe of the other props then fails with "Property 'children' is missing … but required in type 'TransitionProps'". So no kit can hold a component whose required prop is a render-prop; in the lab Mantine's `Transition` became a gap. The probe could be `() => null as never`, or callbacks could be left out of the value probe while required ones get a typed stand-in.
- Again with Primer 38 (2026-11-30): `AnchoredOverlay does not accept renderAnchor=() => {}` (it must return an element). A second shape of the same probe gap: a prop that is required only as one branch of a union fails every value probe of the component. `IconButton` and `ActionBar` need `aria-label` or `aria-labelledby` (`{ 'aria-label'?: undefined; 'aria-labelledby': string }`), and `SelectPanel`'s variants need `onFilterChange`. The probe sets only the props marked `required`, so 21 IconButton values and 16 SelectPanel values each failed. Marking one branch's prop `required` hides it.
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): a callback's placeholder is `() => undefined as never`, and an enum value is judged by `ComponentProps<typeof X>["prop"]`, not inside a JSX use, so a value no longer fails because of the component's other props (`src/checks/domain/kit/kit-types.ts`). A learner line asks for `required` on the one prop of a set that a draft should give.
- Tests: "a render-prop callback passes with its placeholder", "an enum value is judged by the prop's type, so a required prop of one branch of a union does not fail it", "a value the type lacks is still reported on its line" (`test/checks/verify/kit-types.test.ts`).
- Lab (2026-12-02): primer `kit verify --only IconButton` on the lab copy: `types` passes. Mantine `Transition` is no longer in the copy's kit (`KIT_COMPONENT_NOT_FOUND`), so the render-prop half rests on the test above (`.superpowers/sdd/plan-40/progress.md`, "Part B live results").

### KB-039 · Chakra's dark theme half works: the default colour palette resolves on `<html>` (fixed 2026-12-02)

- Seen in `travel-booking-chakra` v1, option `theme` dark (2026-11-30): the ghost, outline and subtle buttons of the default palette (header links, the Dates and Guests triggers, the active "Explore") kept their light colours on the dark ground, near invisible, while text that uses `fg` was right. Cause: Chakra declares `--chakra-colors-color-palette-fg: var(--chakra-colors-gray-fg)` and the rest of the default palette in `:where(html, .chakra-theme)`, so the reference is resolved on `<html>` with the light `gray-fg` and inherited as a fixed value; kitvas puts the theme's `attributes` (`class="dark"`) on `<body>` (L31d), where only the plain tokens change. Chakra expects the class on `<html>`. `kit verify` never saw it: no step draws the kit's examples in a theme other than the default.
- Lab workaround: `colorPalette="gray"` on the draft's root `Box`, so the palette variables are declared again below `<body>` and resolve to the dark values.
- Wanted: a theme entry can name the element its attributes go on (`html` for Chakra and next-themes systems), or the learner rule sends Chakra's dark to `<html>`; and `render`/`tokens` of `kit verify` run once per theme.
- Code: `src/kit/domain/themes.ts`, the frame's theme switch (`client/frame/page/options.ts`), `reference/learn.md` L31d, `src/checks/app/verify/`.
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): a: a theme's attributes go on both `<html>` and `<body>` (`client/frame/page/theme-attributes.ts`, ADR 0114, which changes ADR 0083 in part; L31d says so). b: `tokens` of `kit verify` runs once for each theme that has a token file (`src/checks/app/verify/tokens.ts`), with the catalog drawing a theme by its address (`KB-033`). `render` stays on the default theme, as plan 40 decides (decision 2).
- Tests: "a theme's attributes are on both targets, and another theme's are taken off both", "a class another script put on the root stays", "a build without the option theme takes the attributes off both, a new build brings its own", "options without a theme leave both targets alone" (`test/client/frame/page/theme-attributes.test.ts`); "a theme's token file is compared in that theme", "a wrong value in a theme file is reported with the theme", "a kit with only the default theme is inspected once", "a theme with no token file is not compared" (`test/checks/verify/tokens.test.ts`).
- Lab (2026-12-02): `travel-booking-chakra` on the lab copy with `colorPalette="gray"` taken off the App root: the dark 1280 shot is byte for byte the shot with the workaround, and the ghost and outline buttons (Explore, Dates, Guests) are dark; check: fix 0, review 41, `runtime/console-error` 0 (`.superpowers/sdd/plan-40/progress.md`, "KB-039 live").

### KB-063 · A version's option holds at most 6 values, while a kit may have more themes (fixed 2026-12-02)

- Seen learning Primer (2026-11-30): the kit has 9 official colour schemes (light, dark, dark dimmed, light and dark high contrast, light and dark colorblind, light and dark tritanopia), all learned and verified. An `options.json` whose `theme` option lists all 9 is refused by `kitvas layout` ("2 to 6 values"). So a draft cannot offer every scheme of its own kit. Checking all 9 in the browser needed two versions.
- Wanted: the option `theme` may hold every theme the kit lists, or the limit follows the kit's theme count. The cost (one more check pass per value) is already said to the person before they choose.
- Code: the options schema in `src/shared/values/options.ts`.
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): only the option `theme` passes 6 values, up to every theme of the kit; each value must still be a theme of the kit, and every other option keeps 2 to 6 (`src/drafts/domain/options.ts`; `optionRank` in `src/edit/domain/style/scss-context.ts` orders any number of values).
- Tests: "the theme option may list nine themes of the kit", "another option with seven values is refused", "a theme value the kit lacks is still an issue" (`test/drafts/domain/options.test.ts`); "the ninth value of an option sorts after the eighth" (`test/edit/style/scss-context.test.ts`).
- Lab (2026-12-02): the lab copy's `primer-theme-probe` v2 lists all nine Primer themes: `kitvas layout primer-theme-probe` ok, valid, no issues; the studio's options row at 390, 768 and 1280 px scrolls sideways by 0 px, the row scrolls in itself (`.superpowers/sdd/plan-40/progress.md`, "KB-063 live").

### KB-064 · `kit verify` `tokens` reads only the default theme (fixed 2026-12-02)

- Seen learning Primer (2026-11-30): `tokens` passed, but it compares only the default theme's values with the browser. The 8 other theme files (`json/tokens.<id>.json`) were never compared with what Primer paints, so a wrong value in a theme file would pass. I compared them by hand through a probe draft.
- Wanted: `tokens` also opens each theme (its `attributes`, or the provider's props of ADR 0106) and compares that theme's file the same way.
- Code: the verify step `tokens` (`src/checks/domain/kit/token-compare.ts` and its caller).
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): `tokens` runs once more for each theme that has a token file and compares the base merged with that file, reporting `kitIssue.tokenMismatchTheme` and `kitIssue.tokenUnreadTheme` with the theme (`src/checks/app/verify/tokens.ts`, `src/checks/ports/browser.ts`).
- Tests: "a theme's token file is compared in that theme", "a wrong value in a theme file is reported with the theme", "a kit with only the default theme is inspected once", "a theme with no token file is not compared" (`test/checks/verify/tokens.test.ts`).
- Lab (2026-12-02): primer `kit verify --only Button` and `--only IconButton` on the lab copy: `tokens` compares each theme file, `tokenMismatchTheme` for light-colorblind, light-tritanopia and the rest; the three tokens off by a shade (`bgColor.neutral-muted`, `borderColor.translucent`, `borderColor.disabled`) are the lab kit's stale values, not fixed now by the owner's word (`.superpowers/sdd/plan-40/progress.md`, "Part B live results").

### KB-082 · A kit whose font is not on the machine draws every draft in the browser's serif, and nothing says so (fixed 2026-12-02)

- **Seen:** `employee-management-angular-material` v1, the shots of check 1 (2026-12-01). The kit's `font.plain` and `font.brand` are `["Roboto"]`, Angular Material's own default with no fallback. A real Angular app loads Roboto from Google Fonts in `index.html`. The lab has no Roboto, and Windows does not ship it. Every shot (text, buttons, fields) is drawn in Times.
- **What nothing reports:**
  - `kit verify` passed `tokens` and `look`.
  - `original` found no font difference, because the original falls back to the same serif.
  - `check` gave no finding about the font.
  - The draft looks broken only when a person opens the shots.
- **Wanted:**
  - `kit verify` asks the page whether each `font.*` family has loaded (`document.fonts.check`) and fails `tokens` or `look` with "Roboto is not available here; install a font package or …".
  - `check` gives a finding when an element's first font family is not loaded.
  - L31h's report sentence ("each font that shows only where it is installed") is then backed by a measurement, not left to the skill's judgement.
- **Lab workaround:** install `@fontsource/roboto` and add it to the kit's `runtime.styles.imports`. The originals still cannot load it (the entry above about a `code` kit's originals and package style files), so the step `original` will then show a font difference everywhere.
- **Code:** `src/checks/app/verify/` (the `tokens` and `look` steps), `src/checks/domain/` (a font rule), `reference/learn.md` L31h, `reference/write-kit-code.md`.
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): a: `kit verify` `render` asks the first family of every `font.*` token and reports `kitIssue.fontMissing` for each that does not draw (`src/checks/adapters/browser/font-draws.ts`, `src/checks/app/verify/render.ts`). b: the check reads the first family of each text element's `font-family` into `PageFacts.missingFonts`, and the rule `ui/font-missing` gives one review for each family that does not draw (`src/checks/domain/rules/ui-fonts.ts`). L31h names the report.
- Tests: "a font family the page cannot draw is a render issue", "a generic family is never one" (`test/checks/verify/render.test.ts`); "an installed family draws, an invented one does not", "a generic family always draws" (`test/checks/adapters/browser/font-draws.test.ts`); "each missing family is one review finding", "a page whose fonts all draw has none" (`test/checks/rules/ui-fonts.test.ts`).
- Lab (2026-12-02): primer `kit verify --only` on the lab copy: `render` gives `fontMissing` for Mona Sans VF (`font.sansSerif`, `font.sansSerifDisplay`), true, the lab has no Mona Sans. The angular-material copy's kit now loads `@fontsource/roboto`, so its Roboto draws and no `fontMissing` is right (`.superpowers/sdd/plan-40/progress.md`, "Part B live results"). The check's rule `ui/font-missing` has tests only; no ledger line shows it on a lab draft.

### KB-091 · A Tailwind 4 palette is oklch, and a token takes only sRGB, so every colour of the palette is a guess (fixed 2026-12-02)

- **Seen:** the Flowbite Svelte kit's base (2026-12-01). Flowbite's `theme.js` files use 21 of Tailwind 4's palettes, 50 to 950: 231 colours. Tailwind 4.3.5 writes every one as `oklch(…)` in `node_modules/tailwindcss/theme.css`, and `neutral` with a `none` hue.
- **Cause:** L22 takes a colour only as `srgb` components. L23 says, for `oklch`: "put a first guess, run `kit verify`, then copy the hex it reports in `actual`". That is 231 guesses, a verify of half an hour (see the entry on `kit verify` time), then 231 values copied back by hand. The tailor wrote the gray scale from memory and left the other 20 palettes out as a `missing` gap.
- **Done here:** I converted every palette with a script of my own (oklch to OKLab to linear sRGB, gamma, clipped to the gamut: 26 palettes, 286 values) and gave the file to the tailor. The gray it wrote from memory matched all 11 values.
- **Effect:** every Tailwind 4 kit, learned or written, meets this. A kit without the palettes has no colour tokens for the editor's pickers beyond the few the agent dared to write.
- **Wanted:** kitvas converts a colour the browser can read (`oklch`, `hsl`, `color-mix` with known parts) to sRGB when it reads tokens, or `kit new` for a Tailwind source writes the theme's palette as tokens itself. L23's guess and copy stays for the rest.
- **Code:** `reference/learn.md` (L22, L23), `src/kit/domain/` (token parsing), `src/kit/domain/css-vars.ts`.
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): a colour token may be written in `oklch` or `hsl`; kitvas converts it to sRGB when it reads the file, clipped to the gamut, with its alpha and `none` read as 0 (`src/kit/domain/color-space.ts`, `src/kit/domain/tokens.ts`). `color-mix` keeps L23's guess. L22 and L23 say so.
- Tests: "oklch white, black and a mid grey give their hex", "an oklch colour outside sRGB is clipped and keeps its alpha", "a none hue reads as 0", "hsl gives its hex" (`test/kit/tokens/color-space.test.ts`); "a colour token in oklch is read as sRGB with its hex" (`test/kit/tokens/tokens.test.ts`).
- Lab (2026-12-02): on the lab copy a token file `.kitvas/additions/mantine/tokens.json` with `color.probeOklch` and `color.probeHsl`: `kit check mantine` ok, no issues, and `kit show` lists both in `addedTokens`; the file was removed after (`.superpowers/sdd/plan-40/progress.md`, "Part B live KB-091").

### KB-103 · kitvas UI kit: the measure token holds 92 characters a line (fixed 2026-12-02)

- Found reading `KB-008` (2026-12-01). `size.measure` is 640 px. At the kit's paragraph size (15 px, `Text` `lg`) that is about 92 characters a line, and about 106 at the default 13 px; `ui/line-length` asks for 80 at most. It is the only token a maker has for a line's width, and 96 style sheets of the lab's drafts use it for one, so the remedy the check's own hint leads to cannot clear the finding.
- The kit's `Dialog` (its width) and `Empty` (its max width) use the same token.
- Wanted: a measure that holds a comfortable line at the kit's text sizes (448 px is 66 characters at 15 px and 76 at 13 px), and a `Dialog` whose width does not change with it.
- Code: `scripts/kitvas-ui-tokens.ts` (`size.measure`), `kits/kitvas-ui/scss/overlay/_dialog.scss`, `kits/kitvas-ui/scss/display/_empty.scss`.
- State: open; a look of the kit changes, so the owner sees it first.
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): the owner chose 448 px (2026-12-02), so `size.measure` is 448 px (`ADDED.size` in `scripts/kitvas-ui-tokens.ts`, written by `npm run kit-ui-tokens`), and `Dialog` takes its own width from `--kit-size-dialog`, 640 px (`kits/kitvas-ui/scss/overlay/_dialog.scss`).
- Tests: "the measure holds about 66 characters of running text, and a Dialog keeps its own width" (`test/kit/kitvas-ui-kit.test.ts`).
- Lab (2026-12-02): `kit verify kitvas-ui --only Dialog`: valid, 0 issues (`tokens`, `look` and `original` skipped as for a built-in kit); the shots of the look are in `.superpowers/sdd/plan-40/looks/` (`.superpowers/sdd/plan-40/progress.md`, "Owner on the looks" and "KB-103 live"). A kitvas.com draft rebuilt on the new measure is in neither ledger.

### KB-106 · The jsx runtime's map of kit names calls a system's getters, and one warns as the draft's console error (fixed 2026-12-02)

- Seen 2026-12-02, plan 39's live checks on a lab copy (`ant-design`, antd 6.7.2): a one-section draft with a plain `<Button type="primary">` gets `runtime/console-error` as `fix`: "Warning: [antd: ConfigProvider] ConfigProvider.SizeContext is deprecated. Please use `ConfigProvider.useConfig().componentSize` instead." The same with and without helpers, so plan 39 did not bring it.
- **Cause (a browser probe, 2026-12-02, the stack of the warning):** kitvas reads it. `kitName` of `client/jsx/jsx-dev-runtime.ts` builds its map of kit names with `Object.entries` of every export of the kit, and `Object.entries` calls each accessor. antd defines `ConfigProvider.SizeContext` as an accessor whose getter warns, so the first kit element a draft renders sets the warning off, and `runtime/console-error` reports it as the draft's.
- Wanted: the map reads only data properties (`Object.getOwnPropertyDescriptors`, a descriptor with `value`), never an accessor, so no getter of a system runs. Test: an export with a warning getter and a part leaves the console empty and still names the part.
- Code: `client/jsx/jsx-dev-runtime.ts` (`kitName`).
- Fixed in plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): `kitName` reads only data properties, so no accessor of a system runs, and a part held as a value is still named (`client/jsx/jsx-dev-runtime.ts`).
- Tests: "a kit export's accessor is never called, and a part held as a value is still named", "an accessor that throws does not stop the render" (`test/client/jsx-runtime-accessors.test.ts`).
- Lab (2026-12-02): `check` of the antd draft and of the Chakra draft on the lab copy: `runtime/console-error` 0 (`.superpowers/sdd/plan-40/progress.md`, "Part B live results"). In the measure, which ran the code before plan 40, the antd `enterprise-crm-antd` still came with this warning, as the ledger says.

### KB-107 · `ux/protected` misses a name that holds an invisible format character (fixed 2026-12-02)

- Seen 2026-12-02, plan 39's live checks (a rework of a page whose external link keeps its icon with a word joiner, U+2060): the protected item "GitHub (opens in a new tab)" is reported missing while the page shows it.
- **Cause:** `normalise` of `src/checks/domain/rework/inventory.ts` folded case, spacing, quotes and dashes, but kept the invisible format characters (`\p{Cf}`: a word joiner, a soft hyphen, a zero-width space), so the page's name and the protected text never matched.
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): `normalise` drops `\p{Cf}`. Test "normalise drops the invisible format characters a name may hold" in `test/checks/rework/inventory.test.ts`.
- Lab (2026-12-02): found by the measure on `kitvas-landing` (four protected links "… (opens in a new tab)" reported missing); fixed by the main session test-first, red then green (`.superpowers/sdd/plan-40/progress.md`). The draft was not measured again after the fix.

### KB-108 · `ui/edge-gap` reads text a scroll box or an ellipsis hides, and 15.7 px as under 16 (fixed 2026-12-02)

- Seen 2026-12-02, plan 40's measure of the lab's drafts: `kitvas-landing` (a code line in a scroll box, "-76 px from the edge"; a scrolling `pre`, "-9 px"), `email-client-fluent` (a folded preview cut by its own ellipsis, "-537 px"), `kitvas-design-systems` and `kitvas-changelog` (text at 15.7 px, "16 px from the edge").
- **Cause:** the rule took the text's whole range (KB-012) and never cut it by what clips sideways, and it compared the unrounded gap with 16.
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): `shownSpan` in `src/checks/domain/rules/ui-layout.ts` cuts the range by the node and every ancestor whose `overflow-x` is not `visible`, and the gap is compared in whole pixels. Tests "edge-gap reads only the text a person sees: a sideways scroll box hides what runs past it" and "edge-gap holds text that starts within a pixel of 16 px to be at 16 px" in `test/checks/rules/ui-layout.test.ts`.
- Lab (2026-12-02): found by the measure; read with the probe `probe-edge.mjs` on the saved build, and the fluent `-537 px` case is the same cause (the text is cut by its own ellipsis box, range 165..927, box 165..299); fixed test-first, 43 of 43 (`.superpowers/sdd/plan-40/progress.md`). The drafts were not measured again after the fix.

### KB-109 · `ui/section-edges` on a section whose content sits on a filled panel (fixed 2026-12-02)

- Seen 2026-12-02, plan 40's measure: `kitvas-landing`, the KitFacts section (a panel at 16 px, its text at 40) is reported as starting 40 px from the left among sections at 16.
- **Cause:** the rule took only the left of each section's text; a filled or framed box, where a person sees the content start, did not count.
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): a filled or framed box inside a section, not one from edge to edge, counts as its edge. Test "section-edges: a section whose content sits on a filled panel starts at the panel" in `test/checks/rules/ui-edges.test.ts`.
- Lab (2026-12-02): found by the measure on `kitvas-landing` (`.superpowers/sdd/plan-40/measure/summary.md`, "Came"); fixed test-first with the band case still reported, 21 of 21 (`.superpowers/sdd/plan-40/progress.md`). The draft was not measured again after the fix.

### KB-110 · `a11y/text-spacing` on text the override pushed out of its scroller's view (fixed 2026-12-02)

- Seen 2026-12-02, plan 40's measure: `ai-chat-workspace-shadcn`, 8 new findings, two of them `fix`, on chat messages inside the message scroller.
- **Cause:** the spacing pass's `cutOff` climbed past a scroll box to an ancestor that hides its overflow, so a message the wider spacing moved out of the scroller's view counted as cut, though a person scrolls to it.
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): above a scroll box, the axis it scrolls is no longer cut. The fixture `spacing-cut.html` has a chat; test "spacing names the text that is cut, not its box or hidden text; overlaps are pairs" in `test/checks/adapters/facts/playwright-facts-passes.test.ts`.
- Lab (2026-12-02): `ai-chat-workspace-shadcn` (the two `fix` and the message parts in `.superpowers/sdd/plan-40/measure/summary.md`, "Came") and the 12 `fix` `a11y/text-spacing` of `employee-management-angular-material`: the probe `probe-spacing-pass.ts` on approvals at 1280 shows the h2, p and span gone with the fix, listed by HEAD (`.superpowers/sdd/plan-40/progress.md`). The Material icons left in both are a ligature font that breaks into letters under letter-spacing, true and kit-internal.

### KB-111 · `ui/sticky-gap` on a short sticky side column (fixed 2026-12-02)

- Seen 2026-12-02, plan 40's measure: `kitvas-docs`, the "On this page" column, 19 px under the top bar, is reported as a bar content scrolls through.
- **Cause:** a bar was any sticky node wider than tall; a short column beside the content is one, and nothing passes through its gap.
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): a gap counts only when the bar's own block holds content under it across its width. Test "sticky-gap: a short sticky column beside the content is no bar: nothing scrolls through its gap" in `test/checks/rules/ui-edges.test.ts`.
- Lab (2026-12-02): found by the measure on `kitvas-docs` (`.superpowers/sdd/plan-40/measure/summary.md`, "Came"); fixed test-first, the two true cases got a row under the bar, 22 of 22 (`.superpowers/sdd/plan-40/progress.md`). The draft was not measured again after the fix.

### KB-113 · `a11y/focus-visible` on a control whose focus look shows only after a key press (fixed 2026-12-02)

- Seen 2026-12-02, plan 40's measure: `investment-platform-mui`, 12 new findings on MUI buttons, icon buttons, toggle buttons, a date picker and the data grid; the walk read 27 of 42 stops as unchanged.
- **Cause:** plan 36's fix of KB-072 reads the ground outside a ring with the focus taken off and given back by script, inside the stop's read and before the pixel comparison. MUI shows focus with a ripple only when a key moved the focus, so the look was gone when the pixels were compared.
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): `readRingGround` in `src/checks/adapters/facts/playwright-facts-focus.ts` reads the ground after the pixels. The fixture `focus-keyboard.html`; test "a focus look a script shows only after a key press is seen, and the ring ground is still read" in `test/checks/adapters/facts/playwright-facts-passes.test.ts`. On the MUI draft 9 stops of 42 stay unchanged, scroll regions among them.
- Lab (2026-12-02): `investment-platform-mui` (12 `a11y/focus-visible` in "Came" of `.superpowers/sdd/plan-40/measure/summary.md`): after the fix the walk reads 9 unchanged stops of 42, was 27; focus tests 13 of 13 (`.superpowers/sdd/plan-40/progress.md`).

### KB-114 · The learner reaches context7 only under the standalone server's tool names (fixed 2026-12-02)

- Seen 2026-12-02, the token audit of the owner's Claude Code setup: context7 was installed twice there, as a standalone MCP server (tools `mcp__context7__*`) and as the Claude Code plugin (tools `mcp__plugin_context7_context7__*`).
- **Cause:** `agents/learner.md` lists only `mcp__context7__resolve-library-id` and `mcp__context7__query-docs` in its `tools`. A person who has context7 only as the plugin gets the tools under the plugin's names, so the learner has no documentation lookup and learns a package from its files alone, with no warning.
- Wanted: the learner can look a library up whichever way context7 is installed (both sets of names in `tools`, or a list that does not depend on the server's name). The owner keeps the standalone server, so his runs are not affected.
- Code: `agents/learner.md` (front matter `tools`).
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): the learner lists both sets of names. Test "an agent that looks a library up reaches context7 whether it is installed as a server or a plugin" in `test/guards/skills.test.ts`.
- Lab (2026-12-02): the test was seen red, then green (5 of 5), and `claude plugin validate . --strict` passes (`.superpowers/sdd/plan-40/progress.md`). A learn run with the plugin install only is in no ledger.

### KB-115 · `a11y/focus-contrast` reads an inside ring against the fill, past the light rim between them (fixed 2026-12-02)

- Seen 2026-12-02, plan 40's measure: `repository-management-primer`, 10 new findings on Primer buttons, pagination and menu anchors. A probe of the primary "Code" button: `outline: 2px solid #0969da`, `outline-offset: -2px`, `box-shadow: inset 0 0 0 3px #ffffff` on a `#1f883d` fill; the walk read the ring against the green, 1.15 to 1, while it sits on the white rim, about 4.9 to 1.
- **Cause:** a ring drawn inside the box was read against the control's own ground, and an inset shadow between them was never looked at.
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): the inside ring meets the colour of the widest opaque inset shadow when there is one (`shadowColour(value, true)` in `src/checks/adapters/facts/playwright-facts-focus.ts`). The fixture `focus-ground.html` has `#rimmed`; test "a ring drawn inside the box over a light inset rim is read against the rim, not the fill" in `test/checks/adapters/facts/playwright-facts-focus.test.ts`.
- Lab (2026-12-02): found by the measure on `repository-management-primer` (the probe `probe-ring.mjs` on the primary "Code" button); ground tests 4 of 4. With the fix the walk lists one stop under 3 to 1, to be read again, the ledger says (`.superpowers/sdd/plan-40/progress.md`); the draft was not measured again.

### KB-116 · `a11y/control-contrast` on fields whose edge the wrapper draws (fixed 2026-12-02)

- Seen 2026-12-02, plan 40's measure: `employee-management-angular-material`, new reviews on an Autocomplete, a DatepickerInput, a ChipInput and a SlideToggle of Material 3: "The border and fill of this input both blend into what is around it".
- **Cause (a probe, 2026-12-02):** the field's edge is drawn by three `notch-piece` elements beside the input (`#74777f`, about 4.5 to 1), not by the input or its ancestors; the rule read the input alone.
- Fixed in plan 40 (committed 0fdb893 to fb90c6f): `drawnEdge` in `src/checks/domain/rules/a11y.ts` takes the field's own border or a line inside the wrapper that holds it alone, up to `frameLevels` (3) levels up. Test "control-contrast reads an edge the wrapper of one field draws around it, as a notched outline" in `test/checks/rules/a11y.test.ts`.
- Code: `src/checks/domain/rules/` (`a11y/control-contrast`).
- Lab (2026-12-02): the probes `probe-field.mjs` and `probe-outline.mjs` on the M3 field read the three `notch-piece` divs; fixed test-first, 38 of 38 (`.superpowers/sdd/plan-40/progress.md`). The draft was not measured again after the fix.

### KB-117 · `ds/unknown-prop` (fix) on a native attribute a field component passes to its control (fixed 2026-12-02)

- Seen 2026-12-02, plan 40's measure: `project-management-mantine`, "\"maxLength\" is not a prop of Textarea in the kit's catalog" as `fix`, new against the lab's last run. Mantine's Textarea passes the native `textarea` attributes on, so `maxLength` works.
- **Cause, read in the code:** `src/checks/domain/page/usage.ts` lets through a prop the catalog lacks only when it is a styling prop, `aria-*`, `data-*`, `id`, the polymorphic prop or a style prop; nothing says which native element a component's other props reach. A kit learned before the open props of ADR 0111 lists none.
- The owner's decision (2026-12-02): trust the types. Fixed in plan 40 (committed 0fdb893 to fb90c6f): `acceptedByTypes` in `src/checks/domain/page/usage.ts`, applied by `run-checks.ts`: an unknown prop is a `review` (`checkHint.unknownPropTyped`) unless a type message of the same file names it. Test "a prop the catalog lacks and the kit types accept is a review; one the types refuse stays a fix" in `test/checks/page/usage.test.ts`.
- Lab (2026-12-02): `project-management-mantine` (`ds/unknown-prop` `maxLength` on `TaskForm:form/Stack/Textarea`, a `fix` in "Came" of `.superpowers/sdd/plan-40/measure/summary.md`); the test was seen red, then green, 12 of 12 (`.superpowers/sdd/plan-40/progress.md`). The draft was not measured again after the fix.

### KB-119 · A values file cannot give `null`: the compiler reads it as "not filled" (fixed 2026-12-02)

- **Seen:** Task E step 5 (2026-12-02), lab kit `angular-material-c2`, after the tailors. MatExpansionPanel (`accordion`), MatChipInput (`_chipGrid`), MatTabGroup (`_bodyAnimationDuration`) and MatExpansionPanelHeader (`_getHeaderHeight`) have the value `null` at rest. The tailors wrote `null`, and every example stays without an original (`open values not filled`, `.superpowers/sdd/plan-38/stage2/why-no-original-e5.txt`). With the parts that meet them, 6 of the agents' 103 do not pass for this reason.
- **Cause:** `src/compile/domain/back/original.ts` (`Value`: "null is one not filled yet"; `missing = open.read.some((name) => (given[name] ?? null) === null)`). The skeleton marks a member to fill with `null`, so a member whose real value is `null` can never be given.
- **Wanted:** "not filled" and `null` are told apart, so a member can be given `null`.
- **Code:** `src/compile/domain/back/original.ts`, `src/compile/domain/back/examples.ts` (`openValues`), the values skeleton, `src/kit/app/brief-kit.ts` (`valueCounts`).
- **Fixed in plan 43 (committed f8b4e41):** a member not filled yet holds `{ "$fill": … }`, so `null` is a value (`back/at-rest.ts`, `back/examples.ts`, `src/kit/domain/compiled-entry.ts`; ADR 0116). Tests: "a member given null is filled, and the original is drawn with it", "a member that still holds the fill marker is not filled" (`test/compile/back/at-rest.test.ts`), "a member given null in the values file is filled: its component needs no brief" (`test/kit/compile/brief-kit.test.ts`), "a member given null, an object or a list is filled, an object with the fill key and another key too" (`test/kit/compile/compiled-entry.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the expansion panel's header gives `_getHeaderHeight` and `accordion` as `null`, a date input gives `rangePicker` as `null`, and all are compared (`code` in verify-f.json and verify-g-only.json).

### KB-120 · A values file drops an object or a list without a word, so the example keeps no original (fixed 2026-12-02)

- **Seen:** Task E step 5, same kit. MatSelect (`_errorStateTracker: {"errorState": false}`), MatPaginator (`_intl` with its labels), MatDrawerContent and MatSidenavContent (`_container`), and with them their containers and MatTimepicker: the tailors gave each value as JSON, as the brief asks, and every example stays without an original (`open values not filled`). With the parts that meet them, 7 of the agents' 103 do not pass for this reason. Two tailors wrote `false` where the value is a function or `undefined`, which JSON cannot hold.
- **Cause:** `openValues` in `src/compile/domain/back/examples.ts` keeps only a string, a number, a boolean or `null` ("a value that is no literal is left out, so its member stays not filled"). The brief says "give each member the value it has in that example, as JSON" and names no limit, and nothing tells the agent the value was dropped.
- **Wanted:** an object or a list is a value the original can read (`_errorStateTracker.errorState`), or the brief says what a value may be and `kit brief` names each one it dropped.
- **Code:** `src/compile/domain/back/examples.ts`, `src/compile/domain/back/original.ts`, the brief text in `src/kit/app/brief-kit.ts`.
- **Fixed in plan 43 (committed f8b4e41):** a value is any JSON, and the original reads its fields, its items and its length as the view does (`back/at-rest.ts`; ADR 0116). Tests: "an object's fields are read by the original as the view reads them", "a list's items, their fields and its length are read by the original as the view reads them", "an object with the fill key and another key is a value, not the marker" (`test/compile/back/at-rest.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the earlier work given back held 9 objects and 6 lists (restore.json); the expansion panel's header reads seven fields of `panel` and is compared (`code`).

### KB-121 · A method called at rest leaves the example without an original, even after an agent wrote it (fixed 2026-12-02)

- **Seen:** Task E step 5, same kit. MatFormField (`_hasFloatingLabel()` and others), MatDateRangeInput and MatListOption: the tailors wrote the methods, and each example stays without an original (`a call at rest`). 3 of the agents' 103.
- **Cause:** `src/compile/domain/back/original.ts` throws `NotCompared('a call at rest')` for any call in the template. A values file can give a member's value but not a method's result.
- **Wanted:** the values file can give what a method returns at rest in that example, or the original reads the method the agent wrote. A limitation, not a wrong answer: the example is honestly not compared.
- **Code:** `src/compile/domain/back/original.ts`, the values skeleton.
- **Fixed in plan 43 (committed f8b4e41):** a method of the class the view calls at rest takes its entry of the values file as its result; one method called with differing arguments in one example is not compared, with the reason (`method` in `back/at-rest.ts`). Tests: "a method of the class called at rest takes its entry as its result", "a method of the class called with an argument waits for its entry, and the skeleton names it", "one method called with differing arguments in one example leaves it not compared, with the reason" (`test/compile/back/at-rest.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the expansion panel's header gives the result of `_getHeaderHeight()` and is compared (`code`); a list option and the date range input are named as "called with differing arguments" (reasons-d.json).

### KB-122 · A compiled table's example puts text straight into `thead`, `tbody` and `tfoot` (fixed 2026-12-02)

- **Seen:** Task E (r4 and step 5), same kit. `MatTable.2`: `render` fails with React's nesting error ("text nodes cannot be a child of `<thead>`", and of `<tbody>` and `<tfoot>`), and its original page cannot be shot. MatTable stands for 5 of the agents' 103 (Table, NoDataRow, HeaderCell, Cell, FooterCell).
- **Cause:** not read yet. Plan 42's rule D puts a table part's text in a cell, but this example is the table itself.
- **Code:** `src/compile/domain/back/examples.ts`, `src/compile/domain/back/in-place.ts`.
- **Fixed in plan 43 (committed f8b4e41):** a slot drawn in a table part holds the example's text in a row's cell there, on both pages (`back/in-place.ts`, `back/examples.ts`). Tests: "a slot drawn in a table's head, body and foot holds the example's text in a row's cell there", "a slot drawn in the host itself keeps the text as it is, with no row or cell", "a slot that stands in places needing different parts leaves the example not compared, and empty" (`test/compile/back/in-place.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the table's second example lost its three render errors (verify-a.json).

### KB-123 · The calendar's compiled views fail `render`: the package's markup puts a `<span>` in `<tbody>` (fixed 2026-12-02)

- **Seen:** Task E (r4 and step 5), same kit. MatCalendar, MatMonthView, MatYearView and MatMultiYearView: `render` fails with React's nesting error ("`<span>` cannot be a child of `<tbody>`").
- **Cause:** the package's own template has that markup. The browser builds it without complaint when Angular creates the elements one by one; React's nesting check in the catalog page reports it as an error, and `render` fails the example.
- **Wanted:** a compiled copy of markup the package itself draws renders without an error, and its original is compared as the package draws it.
- **Code:** `src/compile/domain/back/view.ts`, `src/compile/domain/back/runtime.ts` (`el`), `src/checks/app/verify/render.ts`.
- **Fixed in plan 43 (committed f8b4e41):** the copy keeps such an element beside a template anchor and draws its content through a portal (`beside` in `back/runtime.ts`), the original holds it in a template both sides keep, also in a host whose tag its parent gives (`TABLE_PARTS`; ADR 0118). Tests: "an element its source draws in a table part stays there, in a template both sides keep", "an element drawn in a host whose tag its parent gives stays there, in a template both sides keep", "a host with no tag of its own keeps the element beside only where its given tag refuses it" (`test/compile/back/in-place.test.ts`), "an element its source draws in a table part stands there on the original page" (`test/checks/original/live.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the three calendar views render (verify-a3.json).

### KB-124 · A named portal outlet in a template is not read (fixed 2026-12-02)

- **Seen:** Task E step 5, same kit. MatCalendar: `not read: <ng-template [cdkPortalOutlet]="_calendarHeaderPortal">`, so its example has no original.
- **Cause:** rule 10 reads an outlet with nothing else on it as the default slot. An outlet bound to a member (a portal the class builds) is a different thing and is left as "not read".
- **Wanted:** such an outlet is an open member an agent can give, or the example says it waits for one. A limitation.
- **Code:** `src/compile/domain/front/angular/template.ts`, `src/compile/domain/back/original.ts`.
- **Fixed in plan 43 (committed f8b4e41):** the IR has the node `outlet`; the copy draws the node the member holds where the outlet stands, and the original says "content the class builds" (`front/angular/template.ts`, `back/view.ts`, `back/original.ts`). Tests: "an outlet bound to a member is that member, open and look, where the outlet stands", "the copy draws the node an outlet's member holds where the outlet stands, and the original is not compared" (`test/compile/front/angular/template.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the calendar, the datepicker's content, the expansion panel and the step are named "content the class builds" and none is "not read" for an outlet (reasons-d.json).

### KB-125 · A component compiled as `look` with no member to fill gets no brief and no other flow (fixed 2026-12-02)

- **Seen:** Task E step 5, same kit. MatStep is `look` in `kit compile`, but it has no behaviour or values file: its only open part is a template outlet (`<ng-template [cdkPortalOutlet]="_portal">`, not read). `kit brief --names` leaves it out, it is not in `notCompiled`, and no agent can reach it.
- **Cause:** `src/kit/app/brief-kit.ts` keeps only components with open members in the behaviour file (`one.open.length > 0` after `onlyMembers`); the compiler gives the state `look` for a part it could not read as well as for a member.
- **Wanted:** every component that is not done ends up in a flow: a brief, or the not-compiled flow of `compiled.md` step 7.
- **Code:** `src/kit/app/brief-kit.ts`, `src/compile/domain/ir.ts` (`stateOf`).
- **Fixed in plan 43 (committed f8b4e41):** `kit brief` hands on a component that is not done and has no member an agent can write in `notCompiled`, as `{ name, why }` (`src/kit/app/brief-kit.ts`). Tests: "a component that is not done and has nothing an agent can write is handed on as not compiled, with its reason", "a component with a member an agent can write, or one that passes as it is, is not handed on as not compiled" (`test/kit/compile/brief-kit.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the lab's briefs hand on one component with its reason, the text column ("its whole template is one part the compiler cannot read"; brief-b.json, brief-e.json); every other open component had a member an agent can write.

### KB-126 · Examples that draw nothing where they stand are still "a page that could not be shot" (fixed 2026-12-02)

- **Seen:** Task E (r4 and step 5), same kit. MatAutocomplete.1, MatMenu.1, MatStepper.1 to 3 and MatGridTile.1 have an original, and the original step reports `originalUnreadable` ("the page could not be shot"). Plan 42's rules B and C were made for this case: an example whose element draws nothing where it stands is not compared, and says why.
- **Cause:** not known. A panel template, a root with no size until a parent's script measures it, and an overlay are three candidates.
- **Code:** `src/compile/domain/back/in-place.ts`, `src/checks/app/verify/original.ts`.
- **Fixed in plan 43 (committed f8b4e41):** a host its own sheet hides, an empty element whose style sets only custom properties and a part with no size where it stands are not compared, each with its reason; the measure has the state `empty` and the verify says it as advice (`back/in-place.ts`, `src/checks/app/verify/original.ts`; ADR 0118). Tests: "a host its own sheet hides where it stands, by its tag or its class, is not compared, and says so", "a style that sets only custom properties gives an empty element no box: it is not compared, and says so" (`test/compile/back/in-place.test.ts`), "an original that draws nothing where it stands is not compared, with its reason, and is no unreadable page", "a copy that draws nothing beside an original that draws is a failure, not advice" (`test/checks/verify/original.test.ts`), "a page whose example draws nothing where it stands is told apart from a page that could not be read" (`test/checks/original/live.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): three examples are advice "draws nothing where it stands" (a calendar body, a grid tile, a snack bar's content) and none is "a page that could not be shot" (verify-f.json).

### KB-127 · Optgroup's disabled label is at 0.38 opacity in the copy, at 1 in the original (fixed 2026-12-02)

- **Seen:** Task E (r4 and step 5), same kit, and the proof of concept before it ("not explained yet" in `docs/design/compiler-poc/report.md`). `MatOptgroup.2`: `originalDiffers` on `opacity`, and `originalFar`. The markup of the two pages is the same, the disabled class included.
- **Cause:** not confirmed. Plan 42's diagnosis: a sheet the copy page loads for every compiled component (the catalog page loads all of them) reaches the label; the original page loads only the component's own sheets.
- **Code:** `src/kit/domain/compiled-entry.ts` (`project.styles`), the catalog page's sheets.
- **Fixed in plan 43 (committed f8b4e41):** the compiler names, for each component, the sheets whose selectors start at a class or a tag its originals draw (`styledBy`), and the original's page loads them after its own (`src/kit/domain/compiled-entry.ts`; ADR 0118). Tests: "a sheet with a selector that starts at a class or own tag an original draws styles it, in IR order", "a sheet that names what an original draws only inside another element does not style it" (`test/compile/back/describe.test.ts`), "project styles add the sheets that style what its originals draw, after the used ones, once each" (`test/kit/compile/compiled-entry.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the option group passes with no agent (count-a3.json).

### KB-128 · "The page at rest must match the originals" leads tailors to drop behaviour values (fixed 2026-12-02)

- **Seen:** Task E step 5, same kit. Three tailors of eleven gave a behaviour member a value chosen to match the original where the source gives another: MatCheckbox and MatSlideToggle ids and the label's `for` left out, MatDatepickerToggle's label service `{}`, the dialog's config `{}`. The original draws look members only (rule 11), so an id is absent there by design. The copy loses the label-to-input link, and no step sees it, because the comparison reads boxes and styles, not ids.
- **Cause:** the brief's line in `src/kit/app/brief-kit.ts` ("The page at rest must match the originals") does not say that a behaviour member keeps the source's value.
- **Wanted:** the brief says it, and a behaviour member's value comes from the source even where the original lacks the attribute.
- **Code:** `src/kit/app/brief-kit.ts` (the brief text).
- **Fixed in plan 43 (committed f8b4e41):** the brief's rules say that a member that changes no look at rest keeps the value it has in the source, even where an original lacks what it does (`src/kit/domain/brief-text.ts`). Tests: "a brief says a member that changes no look keeps the source's value, even where an original lacks it" (`test/kit/compile/brief-text.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): a tailor kept the progress bar's class the source sets and its original lacks, and said so in its report (the ten tailors of 2026-12-02).

### KB-130 · A fix round's briefs carry none of the `kit verify --only` findings (fixed 2026-12-02)

- **Seen:** Task E step 5 (2026-12-02). `compiled.md` step 5 runs `kit verify --only` the changed components, and step 6 starts the fix round with `kit brief --names` for the components with findings.
- **Cause:** `verifyKit` with `only` does not write `verify.json`, by design ("the kit's record stays the last whole run's", `src/checks/app/verify-kit.ts`). `kit brief` reads its issues and `passing` from that record only (`freshIssues` in `src/kit/app/brief-kit.ts`), and none at all when the kit's hash changed since. So a fix round's brief holds no finding text, and `passing` is the whole run's.
- **Wanted:** a fix round's brief names each component's findings from the run that found them.
- **Code:** `src/kit/app/brief-kit.ts`, `src/checks/app/verify-kit.ts`, `skills/learn/compiled.md` steps 5 and 6.
- **Fixed in plan 43 (committed f8b4e41):** `kit verify --only` writes `verify-only.json`, and `kit brief` reads both records: the newest fresh one speaks for each component it ran (`src/checks/app/verify-kit.ts`, `src/kit/app/brief-kit.ts`; ADR 0117). Tests: "a run of named components writes its answer to verify-only.json and leaves verify.json as it was" (`test/checks/verify/verify-kit.test.ts`), "a component's issues come from the newest fresh record that ran it", "a record speaks only for the components it ran, and only while its hash is the kit's" (`test/kit/compile/brief-kit.test.ts`), "`kit brief` reads the run of a part of the kit beside the whole run: the newer speaks for what it ran" (`test/cli/kit/kit-brief.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): ten briefs held the whole verify's findings (brief-b.json), and the fix round's brief held the finding of a partial verify (brief-e.json after verify-e-only.json).

### KB-131 · A compile never removes an entry, a file or an original the package no longer gives (fixed 2026-12-02)

- **Seen:** the Fable review of plan 38 (F10, `.superpowers/sdd/plan-38/review/fable-review.md`). After an upgrade the old version's entries, views, sheets and originals stay and still pass `kit verify`; `kit compile --names` moves `source.version` for the whole kit; an example that now waits for a value keeps its old original.
- **Cause:** `compileKit` only writes (`src/kit/app/compile-kit.ts`).
- **Wanted (plan 43, the main session's call from the review):** on a whole compile, an entry whose view starts with the compiled line and whose name the compile no longer gives is removed with its files; `source.version` moves only on a whole compile; hand-written entries are never touched.
- **Fixed in plan 43 (committed f8b4e41):** a whole compile removes a compiled entry the package no longer gives with its files, and an original the fresh compile no longer gives; a hand-written entry and a compile with names lose nothing (`staleFiles` in `src/kit/app/compile-kit.ts`). Tests: "a whole compile removes the compiled entry the package no longer gives, with its files", "a whole compile keeps a hand-written entry, its view and its originals", "a whole compile removes an original the fresh compile no longer gives", "a compile with names removes nothing and leaves the source version, a whole one moves it" (`test/kit/compile/compile-kit.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): a compile that stopped giving four originals removed them, and the next gave them back (compile-f.json, compile-g.json).

### KB-132 · A property binding is dropped when its name is also an open member's (fixed 2026-12-02)

- **Seen:** the Fable review (F11). `<input [disabled]="disabled">` with `disabled` left open: the view never writes the property and the original skips it; `[id]="title"` makes every `[title]` of the component drop. No case in the lab's package.
- **Cause:** a directive input is found by name alone (`src/compile/domain/back/view.ts`, `original.ts`, `front/angular/template.ts`).
- **Fixed in plan 43 (committed f8b4e41):** the open entry of a directive's input is named `[name]`, which no member can be, and the view and the original read it by that name (`front/angular/template.ts`, `back/view.ts`, `back/original.ts`). Tests: "an input of a directive on an element is not written as the element's property" (`test/compile/front/angular/template.test.ts`), "a property named like an open member read elsewhere is drawn alike in the copy and the original", "a property that reads an open member of its own name is written by the view and drawn by the original from its value" (`test/compile/back/view/view.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): no case of its own in the lab's package; the whole compile and the whole verify ran with the fix in and no error (compile-g.json, verify-f.json).

### KB-133 · Package text that stands bare in generated code or an original (fixed 2026-12-02)

- **Seen:** the Fable review (F15): prop and output names, a first value with a backslash, an example's compared value with `"`, attribute names in an original. Each ends as code that does not parse or an original refused, so as a missing component.
- **Cause:** names and literals are written without being held to an identifier or escaped (`view.ts`, `members.ts`, `examples.ts`, `original.ts`, `read-package.ts`).
- **Fixed in plan 43 (committed f8b4e41):** a compared value stands in braces as a script string, an input or an output whose name cannot stand in code is left out, and an original writes only the attribute names a page holds (`back/examples.ts`, `back/original.ts`, `front/angular/read-package.ts`). Tests: "a compared value is written in braces, so a quote or a backslash in it stays the value", "an original writes only the attribute names a page holds as they are" (`test/compile/back/examples.test.ts`), "an input or an output whose name cannot stand in code is left out", "an input whose public name has a dash, and an output named with a dash, are kept" (`test/compile/front/angular/read-package.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): no case of its own in the lab's package; the whole compile and the whole verify ran with the fix in and no error (compile-g.json, verify-f.json).

### KB-134 · A compiled kit.json the contract refuses is written first and fails after (fixed 2026-12-02)

- **Seen:** the Fable review (F16). More than 12 style lists, or a class name with `$` in a view's path: the files are written, then `loadKit` throws `KIT_INVALID` on this and every later compile.
- **Cause:** the next kit.json is not checked before the file loop (`src/kit/app/compile-kit.ts`).
- **Fixed in plan 43 (committed f8b4e41):** the next kit.json is parsed by the contract before the first write, and the error names the list that is too long (`src/kit/app/compile-kit.ts`). Tests: "a kit.json the contract refuses is refused before any file is written, and the error names the list" (`test/kit/compile/compile-kit.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): no case of its own in the lab's package; the whole compile and the whole verify ran with the fix in and no error (compile-g.json, verify-f.json).

### KB-135 · A literal's escapes are not read (fixed 2026-12-02)

- **Seen:** the Fable review (F20). A string literal with an escape is six characters in the original and in kit.json, one in the view.
- **Cause:** `literal` (`original.ts`) and `parsedValue` (`front/angular/names.ts`) take the text between the quotes.
- **Fixed in plan 43 (committed f8b4e41):** a literal is read by one reader that knows its escapes (`src/compile/domain/string-literal.ts`), and a backslash that escapes the closing quote makes no literal. Tests: "a first value whose backslash escapes its closing quote is no literal", "a first value with an escape inside its quotes is a literal, kept as written" (`test/compile/front/angular/members.test.ts`), "a constant whose literal holds an escape is read as the source reads it" (`test/compile/front/angular/expressions/names.test.ts`), "a first value whose literal holds an escape is drawn alike in the copy and the original" (`test/compile/back/view/view.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): no case of its own in the lab's package; the whole compile and the whole verify ran with the fix in and no error (compile-g.json, verify-f.json).

### KB-136 · A quote in a comment or a regex ends a class in the wrong place (fixed 2026-12-02)

- **Seen:** the Fable review (F21). No case in the lab's package.
- **Cause:** `balancedAt` (`front/angular/members.ts`) skips strings but not comments or regex literals.
- **Fixed in plan 43 (committed f8b4e41):** the reader of a class body skips comments and regex literals (`balancedAt` in `front/angular/members.ts`). Tests: "a quote or a brace in a comment does not end a class body", "a quote or a brace in a regex literal does not end a class body", "a division, and a string that holds a comment mark, a quote or a brace, are read as they are" (`test/compile/front/angular/members.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): no case of its own in the lab's package; the whole compile and the whole verify ran with the fix in and no error (compile-g.json, verify-f.json).

### KB-137 · A class re-exported from a chunk under another name gets no entry (fixed 2026-12-02)

- **Seen:** the Fable review (F22): `export { a as MatX } from './_chunk.mjs'`. No case in the lab's package.
- **Cause:** `offeredBy` (`front/angular/read-package.ts`) takes the name before `as`.
- **Fixed in plan 43 (committed f8b4e41):** an export under another name, from a chunk or local, offers its class (`front/angular/read-package.ts`). Tests: "a class an entry point re-exports from a chunk under another name is offered", "a local export under another name offers its class, and what only a chunk exports is not offered" (`test/compile/front/angular/read-package.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): no case of its own in the lab's package; the whole compile and the whole verify ran with the fix in and no error (compile-g.json, verify-f.json).

### KB-138 · A component name the kit lacks is ignored by `kit compile --names`, `kit brief --names` and `kit verify --only` (fixed 2026-12-02)

- **Seen:** the Fable review (F23). `--names Chekbox` answers `ok` and does nothing for it.
- **Wanted:** a usage error that names the unknown one.
- **Fixed in plan 43 (committed f8b4e41):** a name the kit or the package lacks is refused with its name before anything is written (`KIT_COMPONENT_NOT_FOUND`; `src/kit/app/compile-kit.ts`, `src/kit/app/brief-kit.ts`). Tests: "names the package lacks are refused with the first one, and nothing is written" (`test/kit/compile/compile-kit.test.ts`), "a name the kit lacks is refused with its name, and the briefs of the last run stay" (`test/kit/compile/brief-kit.test.ts`), "`kit compile --names` with a name the kit lacks answers an error that names it" (`test/cli/kit/kit-compile.test.ts`), "`kit brief --names` with a name the kit lacks answers an error that names it" (`test/cli/kit/kit-brief.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): no case of its own in the lab's package; the whole compile and the whole verify ran with the fix in and no error (compile-g.json, verify-f.json).

### KB-140 · A member worked out from an input the class keeps in another field is drawn as "not a number" (fixed 2026-12-02)

- **Seen:** 2026-12-02, plan 43's lab measure (kit `angular-material-c2`): the three examples of the progress spinner failed `render` with `<circle> attribute r: Expected length, "NaN"`.
- **Cause:** plan 43 folds a member that reads known values into a value. An input written as a getter and a setter over another field (`get size() { return this._size; }`, `_size = BASE;`) had no first value read, so the fold worked the member out from `undefined`.
- **Fix:** the front end reads such an input's first value from the field its getter returns (`initialOf` in `src/compile/domain/front/angular/members.ts`). Test: "an input its class keeps in another field starts with what that field starts with" (`test/compile/front/angular/expressions/names.test.ts`).
- **Left:** an accessor input whose getter works its value out (not a bare field) still has no first value.
- **Fixed in plan 43 (committed f8b4e41):** an input whose getter returns one field starts with what that field starts with, a module constant read as its literal (`initialOf` in `front/angular/members.ts`). Tests: "an input its class keeps in another field starts with what that field starts with" (`test/compile/front/angular/expressions/names.test.ts`). Lab (kit `angular-material-c2`, 2026-12-02): the spinner's three examples render and its view holds `diameter = 100` (compile-a3.json, verify-a3.json); it passes after the tailors (count-c-verdict.json).

### KB-141 · A values file the compiler no longer gives stays in the kit, and `kit brief` asks an agent to fill it (fixed 2026-12-02)

- **Seen:** 2026-12-02, plan 43's lab measure. Four tailors reported a values file that names a member the view never reads (three buttons, the icon button, two chip parts: one member each; the icon: one).
- **Cause:** a whole compile removes a gone component's files and the originals it no longer gives (`staleFiles` in `src/kit/app/compile-kit.ts`), never a values or behaviour file of a component that stays but no longer needs one. `kit brief` reads the values file from disk and lists its members as work.
- **When it happens to a person:** after any kitvas update that lets the compiler read more of a package: the earlier skeleton stays and the next brief asks for values nothing reads.
- **Wanted:** a whole compile removes a compiled component's values file when the compile gives none and the file holds no agent's work (every member a marker); a file with work in it stays and the brief does not ask for members the view no longer reads.
- **Fix (plan 43):** `kit brief` reads a values file as what the fresh skeleton names, each member with the value the file gives it (`filledFrom` in `src/kit/domain/compiled-entry.ts`), and asks nothing when the compile gives no values file; a whole compile removes a behaviour or values skeleton no agent filled that it writes no more (`staleFiles` in `src/kit/app/compile-kit.ts`). Tests: "a values file the compile gives no more is asked of no agent", "a member and an example the fresh skeleton does not name are left out", "a whole compile removes a behaviour and a values skeleton the fresh compile no longer gives", "a whole compile keeps a behaviour and a values file an agent filled, though it no longer gives them" (`test/kit/compile/`). Lab: the next whole compile removed one skeleton and no file an agent wrote.
- **Closed:** committed f8b4e41.

### KB-142 · A loop whose template names its index loses that name in the copy (fixed 2026-12-02)

- **Seen:** 2026-12-02, plan 43's lab measure, reported by a tailor and confirmed in the view: the calendar body's view reads `rowIndex` and `colIndex`, which nothing declares.
- **Cause:** the front end adds a loop's own names (`let rowIndex = $index`) to the names the template may read, the IR's loop holds no such names, and neither the view nor the original gives them a value. With no rows at rest nothing runs the loop, so `render` and `types` pass; with rows the copy throws on the first row.
- **Wanted:** the IR's loop carries the names its template gives the loop's own values; the view declares each and the original reads each; a nested loop reads the outer loop's index by its name.
- **Fix (plan 43):** the loop of the IR holds `named`; the Angular front end fills it from the loop's context variables, the view declares each name and the original reads each. Tests: "a loop inside a loop, each naming its own values, is drawn alike in the copy and the original" (`test/compile/back/view/view.test.ts`), "a loop keeps the names its template gives its own values" (`test/compile/front/angular/template.test.ts`). Lab: the five render errors of the calendar family are gone; the slider's view named an index too.
- **Closed:** committed f8b4e41.

### KB-143 · An advice of the verify puts its component into every brief (fixed 2026-12-02)

- **Seen:** 2026-12-02, plan 43's lab measure: after a fresh `kit verify --only`, `kit brief` wrote one brief, for the calendar body, whose only line of the verify is the advice "is not compared with its original: its element draws nothing where it stands". Nothing in it is for an agent to fill. The whole run before it briefed the snack bar's content the same way.
- **Cause:** plan 43 made "an original that draws nothing where it stands" an advice and made `kit brief` read the verify's issues; the brief took every line of the record as an agent's work. Each round would brief those components again, with no way to end.
- **Fix:** the advice keys of `original` live in `src/checks/domain/kit/kit-verify.ts` (`isAdvice`); the brief's command passes each line's flag, and `kit brief` opens a brief and lists "The last verify found" for findings only. An advice still keeps its component out of `passing`. Tests: "an advice of a fresh verify opens no brief and stands in none, and its component is not passing" (`test/kit/compile/brief-kit.test.ts`), "`kit brief` hands an agent no advice of the verify, and keeps its component out of the passing" (`test/cli/kit/kit-brief.test.ts`).
- **Closed:** committed f8b4e41. Lab: after the fix `kit brief` wrote one brief, the header's with its one finding, and none for the calendar body (brief-e.json).

### KB-144 · A name a template declares for a value is not read (fixed 2026-12-02)

- **Seen:** 2026-12-02, plan 43's lab measure: the three examples of the form field are not compared, with the reason "not read: @let isDisabled = …". Two such declarations in the lab's package, both in that component.
- **Cause:** the front end has no reading of a template's own declaration of a name (`@let name = expression;`): the node is unknown, so the example has no original, and the copy reads the name as if nothing gave it a value.
- **Wanted:** every later read of the name, in the same block and the blocks inside it, reads the declared expression; nothing new in the IR.
- **Fix (plan 43):** the names a template gives are a scope that holds, for a declared name, its expression (`Scope` in `src/compile/domain/front/angular/names.ts`); a read of the name is that expression. Test: "a name a template declares for a value is read as that value wherever it is read later" (`test/compile/front/angular/template.test.ts`). Lab: the form field's three examples have originals.
- **Closed:** committed f8b4e41.

### KB-145 · A brief says to fill a values file that has nothing left to fill (fixed 2026-12-02)

- **Seen:** 2026-12-02, plan 43's lab measure, the fix round: the brief for the expansion panel's header said "Fill `…values.json`: each example and the members it reads." and listed nothing, because every member already held a value. The only work was the verify's finding below it.
- **Cause:** `section` of `src/kit/domain/brief-text.ts` wrote the line whenever the component has a values file.
- **Fix (plan 43):** with no member left to fill the brief names the file and says it gives every member a value, to be changed only where a finding asks for it. Test: "a brief asks no filling of a values file whose every member has a value, and still names it" (`test/kit/compile/brief-text.test.ts`).
- **Closed:** committed f8b4e41. Lab: the case is brief-e.json itself; no brief has been written since, as the verify leaves no finding.

### KB-146 · An attribute no sheet names is left out of the original though its value is known (fixed 2026-12-02)

- **Seen:** 2026-12-02, plan 43's lab measure, the fix round: the expansion panel's header failed `original` with "root has states rest, hover 1, active 1, focus 1; its original has rest, hover 1, active 1". The tailor found the cause and could not mend it in the behaviour file: the copy's root has `tabindex="0"` and takes focus, the original's root had no `tabindex`.
- **Cause:** rule 11 of the original (`unseen` in `src/compile/domain/back/original.ts`) left out every class and attribute whose open members no sheet names, also when the values file already gave those members for another binding. The view draws them, so the copy and the original differed in what can take focus.
- **Fix (plan 43):** rule 11 still asks no value for such a binding. The original draws it with what the values file already gives, and leaves it out when that is not enough (a member not given, a call whose result the file does not hold), so it never costs the example its original (`known` in `original.ts`, on a record of its own so it asks nothing). Tests: "an attribute no sheet names is drawn once the values file gives every member it reads" and "an attribute no sheet names that the given values cannot work out is left out, and the example keeps its original" (`test/compile/back/original.test.ts`); the test of the rule with no value given stays ("a class and an id whose members are open with look false are left out of the original, and the view still reads them"). Lab: the header's original carries the id, the tabindex and the aria attributes the copy draws, and its finding is gone. The first cut drew every such binding once its members were given, and cost two date inputs their originals ("a call at rest"); the whole verify showed it (code 152 and read 26, against 153 and 25), the second cut gave them back.
- **Closed:** committed f8b4e41.

### KB-139 · A compiled component passes `original` while the package's own render differs (fixed 2026-12-02)

- **Seen:** 2026-12-02, a throwaway trial that started the lab's installed package in an offline headless browser (`docs/design/compiler-poc/engine-spike/`, `result2.json`). Of the 66 components whose first example ("At rest") was mounted alone and compared with the compiler's drawn original by structure (each element's tag and classes, in order), 41 are the same and 25 differ. 13 of the 25 count as passing today.
- **What differs** (the kinds, each with one case of the lab's package):
  - a class the component's code sets on its host: the kind of a button, a default colour, an icon's font class, a drawer's mode, a list item's line count;
  - a class a directive on an inner element adds (the ripple);
  - a part that draws nothing where it stands (a menu), whose template the compiler drew in place;
  - a class written from a value the compiler does not know, drawn as the text `undefined`.
- **Cause:** the copy and its original come from one reading of the template (the design says so: `original` proves the back end, not that the template was read right). What the class's code decides at run time is not in the template.
- **Wanted:** an original that is the package's own render where the package can be started (the idea "a fourth way" in `IDEAS.md`, in brainstorm 2026-12-02). Until then the level `code` of a compiled component proves less than the report suggests, and the report should say so.
- **Fixed in plan 44, stage A (committed b416461):** a whole `kit compile` starts the installed package in one offline page of the check's browser and keeps what it drew as each example's original, with the style text the framework put in the page (`originals/package.css`) and a record of which original the package drew (`reference.json`); `kit verify` compares those examples with the copy and gives the level `package` (ADR 0119). Tests: `test/checks/reference/live.test.ts` (an invented package started for real: the classes its code sets are in the original), `test/checks/reference/reference-run.test.ts`, `test/kit/compile/reference.test.ts`, `test/checks/original/compared.test.ts` and `test/checks/verify/original-package.test.ts`.
- **Lab (2026-12-02, kit angular-material-c2):** the package drew 220 of 291 examples (130 of 179 components whole), each refusal kept with the package's own reason; a whole compile with the run takes 9 s and gives the same bytes twice. Of the 13 rows that passed while the package's render differed, 9 pass against the package (FabButton, MiniFabButton, Icon, Input and Textarea, Checkbox, SlideToggle, Sidenav, Drawer, MenuItem) and 3 now fail honestly (Button, RadioButton, Chip). Of the agents' 103: 72 pass by verdict against the package's render where it drew (plan 43: 82 against the compiler's drawing); the copies that fail lack what their code sets at rest, which is stage B's work.

### KB-147 · `kit compile` does not say which files it removed (fixed 2026-12-02)

- **Seen:** 2026-12-02, plan 43's lab measure: a whole compile took away four originals of two date inputs (the first cut of KB-146) and its answer listed one changed file. The loss showed only in the next whole verify, as two components gone from `code` to `read`.
- **Cause:** `changed` of the compile's answer holds the files written; the files a whole compile removes (plan 43's stale files: entries, originals, unfilled skeletons) are named nowhere, for people or with `--json`.
- **Wanted:** the answer names the removed files beside the changed ones, so a compile after a change to the compiler shows every original it cost.
- **Fixed in plan 44 (committed b416461):** the compile's answer has `removed`, the kit paths it took away, sorted (the stale files of a whole compile, and the package's record and sheet when nothing of the package is kept), and without `--json` a line "Removed N file(s) this compile no longer gives: …" stands after the counts (`src/kit/app/compile-kit.ts`, `src/cli/commands/kit/kit-compile.ts`). Tests, each watched red: "a whole compile removes an original the fresh compile no longer gives" and "a compile with names removes nothing and leaves the source version, a whole one moves it" hold `removed` (`test/kit/compile/compile-kit.test.ts`), "the answer names each file a whole compile removed, and says nothing when it removed none" and the key list of "`kit compile <id> --json` answers the compile report" (`test/cli/kit/kit-compile.test.ts`).

### KB-148 · A selector's attribute written beside a binding of the same input hands that input an empty text first (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, run d2: a tiny package's field, whose setter calls the picker it is given, was refused with "picker?.register is not a function". The lab's opened date picker was mounted as `<input matDatepicker [matDatepicker]="kvOpened">`.
- **Cause:** the package run's mount (`elementOf` and `standing` of `src/compile/domain/back/mount.ts`) wrote the directive's opening with its selector's attribute and then the binding. The framework gives a static attribute that names an input to that input, so the setter got `''` before the bound value. An app writes only the binding, which satisfies an attribute selector too.
- **Fix (plan 45):** a static attribute of a mounted element that a binding on the same element names is left out (`headOf`). Test: "a static attribute a binding on the same element names is left out" (`test/compile/back/mount.test.ts`), and the live tests of `test/checks/reference/live-opened-by-code.test.ts`.
- **Closed:** committed 26d025e (2026-12-03).

### KB-149 · A binding written in an attribute's spelling is dropped from a compiled copy (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, run d3: the lab's tree and its node failed `original` with "root has states rest; its original has rest, hover 1, active 1, focus 1". The package's node holds `tabindex` from its host binding `[tabindex]`; the copy drew none.
- **Cause:** `bindingOf` of `src/compile/domain/front/angular/template.ts` checked the DOM property under the written name (`tabindex`, `readonly`, `for`), which no element has, so the binding was taken for a directive's and left out. The framework maps the name first (`tabIndex`, `readOnly`, `htmlFor`).
- **Fix (plan 45):** a property binding's name goes through the schema registry's mapped name before the property check, and the IR keeps the DOM property; an `[aria-*]` property on a plain element or a host is its attribute; a measured attribute that a property binding reflects is no fact (`unbound` of `back/measured.ts`, through `REFLECTED` of `back/original.ts`). Tests: "a property binding in an attribute's spelling is the DOM property it maps to …" (`test/compile/front/angular/template.test.ts`), "an attribute a property binding reflects is no fact: its binding decides it" (`test/compile/back/measured.test.ts`).
- **Closed:** committed 26d025e (2026-12-03). Lab: the tree and its node pass; the calendar's cells and the slide toggle's label gain the attribute their originals hold.

### KB-150 · A directive's own classes are missing from the elements of a template that carry it (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, run d2: the lab's simple snack bar failed `original` with ten differences (height 24 vs 52 px, padding 0 vs 14px 8px 14px 16px). Its label `<div matSnackBarLabel>` was drawn without the directive's host classes.
- **Cause:** the front matched a template element against components only; nothing added the static host classes and attributes of the attribute directives that match it.
- **Fix (plan 45):** an element or a component node of a template takes the static host classes and attributes of each directive of the package or its bases that matches it, after its own and once each; host bindings stay out, and a static class a host binding of those directives names is left to the binding (`withHost`, `Matchers.hostOf`). Test: "an element takes the static host classes and attributes of each directive it matches …" (`test/compile/front/angular/template.test.ts`).
- **Closed:** committed 26d025e (2026-12-03). Lab: the simple snack bar and the step header pass; the chips keep passing.

### KB-151 · A base package's style that the package loads is missing from the copies (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, run d2: the lab's date picker and its content failed `original` ("span has structure text span; its original has frame button", look 97.4 and 87.1). The calendar header's period label is hidden in the original by `.cdk-visually-hidden` and showed in the copy.
- **Cause:** a style-only declaration is a sheet every page loads, but the front took sheets from the package's own declarations only. The rule lives in a base package's declaration that the package's code loads by name.
- **Fix (plan 45):** a base package's sheet whose class name the package's own code names is one of the package's sheets (`loads` of `read-package.ts`). Test: "a base package's sheet the package's own code names is one of its sheets; one it does not name is not" (`test/compile/front/angular/front.test.ts`).
- **Closed:** committed 26d025e (2026-12-03). Lab: the date pickers look 99.8 at 1280 px.

### KB-154 · A component that draws only its own element is taken for a sheet and is not compiled (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, the whole lab run: the agents' divider has no compiled copy (`compiled: null` in the count). The compiled kit holds `styles/compiled/MatDivider.css` as a sheet every page loads, and no component.
- **Cause:** `isSheet` of `src/compile/domain/front/angular/read-package.ts` takes any declaration with an empty template and styles for a sheet. The divider's template is empty too, but its own element carries a selector, two inputs, a static class, an attribute and three bindings. The package's real sheets (the loaders its code names) have no selector of their own and nothing on their host.
- **Fix (plan 45, round F):** a declaration is a sheet only when it takes no input and has nothing on its host. Tests: "an empty template with a host class, attribute or binding and an input is a component, not a sheet" and the two beside it (`test/compile/front/angular/own-element.test.ts`).
- **Closed:** committed 7f52ee1 (2026-12-03). Lab: the divider compiles and passes at the level `package`.

### KB-155 · The progress spinner's copy draws a whole ring where its original draws an arc or none (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, the whole lab run: the progress spinner's first example looks 48.9 and its second 74.7, at both widths (size 100, colour 82.7 and 91.7). The copy of the first draws a full ring; its original draws nothing.
- **Cause:** the package starts `mode` from its element's tag. The examples that leave the prop held a different value under each tag, so the measures gave no default (`measuredProps` of `back/measured.ts` needed one value for all), the copy's `mode` stayed undefined and the determinate ring was drawn whole.
- **Fix (plan 45, round F, ADR 0121):** a prop the examples leave takes a measured default for each host tag, when every tag has an example that leaves it with one value (IR prop `byTag`). Tests: "a prop the package starts by its element's tag starts, in the copy, at the value that tag's examples held" and its guard (`test/compile/back/measured-by-tag.test.ts`).
- **Closed:** committed 7f52ee1 (2026-12-03). Lab: the progress spinner passes.

### KB-157 · A plain attribute that sets a nested component's boolean prop is drawn as false (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, round F: the lab's paginator looks 99.4 to 99.8 with every number equal. Its navigation icons are grey in the original and dark in the copy.
- **Cause:** the template writes a plain attribute (`disabledInteractive`) on a nested icon button. The package reads it through the input's boolean transform as true, so the button gets `aria-disabled="true"`. The copy handed the attribute's text, `""`, which a script reads as false (`back/view.ts` and `back/original.ts`).
- **Fix (plan 45, round F):** a plain attribute that names a nested component's boolean prop gives true, and false only for the text "false" (`attributeValue` of `back/names.ts`, used by both). Test: "a nested component's boolean prop a plain attribute sets is true, and false only for the text false" (`test/compile/back/nested-boolean-attribute.test.ts`).
- **Closed:** committed 7f52ee1 (2026-12-03). Lab: the paginator passes.

### KB-158 · A component its trigger opens never gets the open state's facts (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, round F: of the opened components, only the ones a service draws held measured classes in their open state. The time picker's opened panel held none.
- **Cause:** `factsOf` of `back/measured.ts` found the drawing's root at place 0. An opened drawing leaves the host out, and place 0 sits only on the host, so every example a trigger opened gave no facts. ADR 0120's decision did not reach them.
- **Fix (plan 45, round F, ADR 0121):** the root is found by its scope mark (the host, or the first part the opening drew). Test: "opened by its trigger, the copy's parts hold what the package's code adds to them once open" (`test/compile/back/measured-opened.test.ts`).
- **Closed:** committed 7f52ee1 (2026-12-03).

### KB-159 · A static host class that a host class binding names is always drawn (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, round F: the lab's basic chip row is `inline-flex` in the copy and `inline` in the original.
- **Cause:** the row's static host classes include one that an inherited host binding (`class.<name>`) turns off for a basic chip. In the framework the binding decides; the front merged the static classes as they were, so the copy always drew it.
- **Fix (plan 45, round F):** a static host class that a `class.<name>` host binding names, own or inherited, is no static class (`whole` of `read-package.ts`). Test: "a static host class an inherited host class binding names is no static class of the host" (`test/compile/front/angular/host-class-bound.test.ts`).
- **Closed:** committed 7f52ee1 (2026-12-03). Lab: the chip row passes.

### KB-160 · An element's tab stop is missing from a copy (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, round F: the lab's chip row has one element that takes focus where the original has two (its primary action), and the list option's root takes no focus.
- **Cause:** the action's `tabindex` comes from a directive's host binding that calls a method, and the list option's from its selection list's code. The measures kept an attribute only when a sheet names it, or when it is `role` or `aria-*`, so `tabindex` was never a fact.
- **Fix (plan 45, round F, ADR 0121):** `tabindex` is a measured fact like `role` and `aria-*`. Its binding still decides it where one exists, and examples that disagree drop it. Tests: "a tabindex the package holds on an element in every example is a fact of it" and its two guards (`test/compile/back/measured-focus.test.ts`).
- **Closed:** committed 7f52ee1 (2026-12-03). Lab: the chip row and the list option pass.

### KB-161 · A bound checked state with no change listener warns in the render step (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, the whole lab run: `render` failed on the three list option examples with "You provided a `checked` prop to a form field without an `onChange` handler".
- **Cause:** the runtime's `props()` (`back/runtime.ts`) wrote a bound `checked` onto the native field, and the package listens for the change elsewhere.
- **Fix (plan 45, round F):** `props()` gives a bound `checked` or `value` a change handler that does nothing, and the view's own listener still overrides it. No attribute is added. Test: "a bound checked state with no change listener draws with no warning and no readonly" and its guard (`test/compile/back/bound-field-state.test.ts`).
- **Closed:** committed 7f52ee1 (2026-12-03). Lab: `render` holds only the font that is not installed on this machine.

### KB-163 · The range picker's opened panel stands 1 px lower in its original (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, round F: the range picker's open example has no difference in numbers (13 frames, 0 differences), but it looks 99.6 at 390 px and 99.8 at 1280 px. In the pictures the whole panel of the original stands 1 px lower: the header is at y 42 against 41, and the first row at 169 against 168.
- **Cause:** the picture's frame, not the panel. The step `original` cuts each picture to the boxes of every element under the root joined (`drawnBox` in `src/checks/adapters/layers/playwright-measure.ts`). The package's panel begins with its focus trap's anchor, an element hidden the way screen-reader text is (`position: absolute`, 1 × 1 px, `margin: -1px`, `clip: rect(0 0 0 0)`): it paints nothing, but its box stands 1 px above the panel's edge, so the original's frame starts 1 px higher. The copy has no anchor. The same frame made MatDatepicker.2 look 99.8 and 99.6 beside its focused cell.
- **Fix:** an element clipped to nothing (`clip: rect(0 0 0 0)` or `clip-path: inset(50%)`, the two ways to hide text for screen readers) is no part of the picture's frame. Test: "an element clipped to nothing is no part of the picture" in `test/checks/original/live.test.ts` (red 96.5, then 100). Lab: both pickers' pictures are no longer far; what is left is KB-152's focused cell.

### KB-164 · A copy does not draw what the package's code moves once a component is open (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, after the run waits for the page to settle (KB-152): the snack bar container's open example. 150 ms after it is drawn, the package's code moves the label out of the element hidden from screen readers into the live region, so the settled original holds one row of text where the copy holds two (height 48 px against 24 px, a `structure` finding, look 50). Before, the run read the panel before the timer and the copy passed against a state a person never sees once it settles.
- **Cause:** the copy's open state draws the template with the measured values and classes; an element the package's code moves to another place once drawn has no such measure.
- **Fix (plan 45, round H, ADR 0123):** when the order pairing of the open example fails, the measures find the one move after which it pairs (an element drawn once, with all it holds, now the last child of another element drawn once, under no loop or condition of their own; the own texts decide between moves), and the copy's open state draws the element there. Tests: `test/compile/back/opened/measured-moved.test.ts` (two red, two guards).
- **Closed:** committed 7f52ee1 (2026-12-03). Lab: the snack bar container's open example passes (0 differences, look 100).

### KB-165 · A part's state its code computes from its parent is not in the copy (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, round G: the lab's stepper, all three examples, look 99.7 to 99.9 with three differences each. The selected step's icon is grey in the copy and the theme's primary colour in the original; the second header draws an icon part where the original draws its number; the controls' states differ.
- **Cause:** the step's members the header reads (whether it is selected, which indicator it shows, whether it can be reached) are computed by the step's code: one from its parent's selected index and its own place, the others from options and getters over signals. The copy reads none of them, and the package's run records an item's fields without calling a signal, so it measures none either.
- **Wanted:** (a) a computed member that compares the parent's value with the part's own place, read through the parent the part injects; (b) a value every item holds alike in every example, measured once the run reads signals. Neither alone removes a difference. Not decided.
- **Fix (plan 45, rounds L and M, ADRs 0124 and 0125):** the copy carries the step's own class code, and a part that injects its parent's class gets the instance of the copy it stands in, so the step computes its state as the package does. Test: "a part whose class asks for its parent's class gets the instance of the copy it stands in" in `test/compile/back/carried/parents.test.ts`.
- **Closed:** committed ee511f4 (2026-12-04). Lab (bare compile, no agent, l13): the stepper passes.

### KB-167 · A value a template computes with an injected service's method is nothing in the copy (fixed 2026-12-03)

- **Seen:** 2026-12-03, plan 45, round H: the lab's date picker (2), range picker (2) and picker content (1) still differ on one calendar cell's state layer after the focus classes are drawn (KB-152). No cell of the copy holds the active class.
- **Cause:** the month view gives its body the active cell as `_dateAdapter.getDate(activeDate) - 1`, a method of the date service the component injects. The compiler reads no injected service, so the copy computes `send(null, "getDate", …)`, which is nothing, and the body's `_isActiveCell` is false for every cell.
- **Wanted:** a universal rule, not decided: the package's default service for that injection compiled with the component, or the nested input's value the package's render held, measured where the parent's expression cannot be read.
- **Fix (plan 45, round L, ADR 0124):** the copy carries the component's class code, and the kit's root gives the services the package provides at its root and what its provider functions give, so the service's method runs in the copy. Test: "the copy draws what the package's own code works out: a root service, a provider function's value, a start hook and an input" in `test/compile/back/carried/carried.test.ts`.
- **Closed:** committed ee511f4 (2026-12-04). Lab (bare compile, no agent, l7 and l13): the date picker, the range picker and the calendar pass.

### KB-168 · A class that reads its own view's queries, or a directive on an element of its view, finds nothing in the copy (fixed 2026-12-04)

- **Seen:** 2026-12-03, plan 45, the bare compile (l13): the lab's slider, 38 differences. The thumb's width and padding differ from the package's.
- **Cause:** the slider's hook that runs once it is drawn reads two queries of its own view: the thumb copies its view draws, and an element its template names by a reference. The thumb reads a directive instance that stands on a plain element of its view. The copy fills only content queries (ADR 0125), and the IR keeps neither a template's references nor the directives on a view's elements. The failed step loses the ripple's radius, so the padding is not a number.
- **Wanted:** a class's view queries (by component and by reference) and the instances of directives on its view's elements.
- **Fix (plan 45, ADR 0125 and after):** a class's view queries find the element its view names, the copies its view draws (a list, or by a token), and the directive an element of its view makes. Tests in `test/compile/back/carried/live-host.test.ts`: "a view query finds the element its view names: …", "a list view query of a class finds the copies its view draws, in their order", "a view query that asks for a token finds the copy its view draws whose class gives it: …", "a view query that asks for a directive of the package finds the one an element of its view makes: …"; and in `live-directives.test.ts`: "an element its template names that also makes a directive keeps both marks: …".
- **Closed:** committed af8aae5 and 3a7448e (2026-12-04).

### KB-075 · A `code` kit cannot be learned from an installed package of another technology (fixed 2026-12-02)

- **Seen:** learning Angular Material 22.3.0 in kitvas-lab (2026-12-01).
  - `kit new angular-material --from code:node_modules/@angular/material` gave `KIT_SOURCE_INVALID`: "is not a folder of the project (a path from its root, without "..")".
  - `PROJECT_PATH` (`src/kit/domain/contract.ts:47`) refuses any path that holds `node_modules`, and the `npm` source is only for React packages.
  - So a design system published as an Angular, Vue or Svelte package has no source kitvas accepts, though the goal is "any input" (the owner's founding premise).
- **Worse:** the package does not ship each component's template and styles as files. In `fesm2022/*.mjs` they are strings inside `ɵɵngDeclareComponent({ template, styles })`.
- **Lab workaround:**
  - a script (`scratchpad/ng-extract.mjs`) wrote each component's template and CSS, an index of selectors, inputs and outputs, the prebuilt themes and the CDK overlay sheet to `kitvas-lab/sources/angular-material/`;
  - then `kit new --from code:sources/angular-material` worked.
- **Wanted:**
  - a `code` source may name an installed package (`code:npm:@angular/material`), read in place and pinned to its version;
  - for Angular, kitvas itself reads the compiled declarations (template, styles, selector, inputs, outputs) into the originals the tailor needs.
- **Code:** `PROJECT_PATH` and the `code` source in `src/kit/domain/contract.ts`, `src/kit/app/new-written-kit.ts`, `reference/write-kit-code.md`.
- **Fix (plan 38, ADR 0112):** a `code` source may name an installed package (`code:npm:<package>`), read in place and pinned to its version, and for Angular the compiler reads the package's compiled declarations (template, styles, selector, inputs, outputs).
- **Closed:** committed 1bde9a6 (2026-12-02). Test: "code:npm: names a package" in `test/kit/sources.test.ts`.
- **Fixed and closed by plan 38 (2026-12-02, committed 1bde9a6):** a `code` source names an installed package (`code:npm:<package>`, kept with its installed version), and kitvas reads the package's compiled declarations itself (`src/compile/`, `src/kit/adapters/kit-compiler.ts`, ADR 0112). Tests: "`kit new --from code:npm:` compiles the installed package into the kit at once" (`test/cli/kit/kit-compile.test.ts`), "a package code kit is compiled at once" (`test/kit/new-kit.test.ts`), "a code source with both path and package is an issue" (`test/kit/contract.test.ts`), "a compile gives the components, the package folder and no experimental warning" (`test/kit/adapters/kit-compiler.test.ts`). Its case run again in kitvas-lab: `kit new angular-material-c2 --from code:npm:@angular/material` (22.3.0) wrote 178 entries in 5 s with no extraction script (`.superpowers/sdd/plan-38/smoke-new.json`).

### KB-081 · A written kit lists no `styling`, so every `className` on its components is a `fix` finding (fixed 2026-12-04)

- **Seen:** `employee-management-angular-material` v1, check 1 (2026-12-01). It had 34 `ds/unknown-prop` fixes, all of the form `"className" is not a prop of Card` (and of Row, Cell, Button, Toolbar, Sidenav, TabGroup and others).
- **Why:** every component of the `angular-material` kit takes `className` and merges it into its root's classes (`components/Card.tsx:12`, `:23`), but none of its 103 entries in `kit.json` lists `styling`.
  - `usageFindings` lets a prop through only when it is in the entry's `styling`, or matches `OPEN_PROP` (`src/checks/domain/page/usage.ts:41`, `:75`).
  - L11 of `reference/learn.md` asks a learner to list `styling`. `reference/write-kit.md` and `reference/write-kit-code.md` never say it, so a tailor's kit has none.
  - `kit verify` does not compare a component's own props type with its entry.
- **What it costs:** a maker who styles a kit card or row through `className` gets a fix for each. The editor also reads `styling` (`src/edit/app/inspect.ts:261`, `takesClassName`), so it treats these components as unable to take a class.
- **Wanted:** the write-kit rules ask for `styling` the way L11 does. `kit verify` (step `types` or `schema`) names a component whose props type takes `className` or `style` while its entry lists no `styling`.
- **Code:** `reference/write-kit.md`, `reference/write-kit-code.md`, `src/checks/domain/page/usage.ts`, `src/checks/app/verify-kit.ts`.
- **Part fixed by plan 38 (2026-12-02, committed 1bde9a6), `KB-081a`:** every entry of a compiled kit lists `styling: ["className"]` (`src/kit/domain/compiled-entry.ts`). Test: "an entry lists className styling" (`test/kit/compile/compiled-entry.test.ts`); seen in kitvas-lab on `angular-material-c2`. Not closed: a kit a tailor writes (Figma, a website, images, a project's folder) still has no rule for `styling`, `kit verify` names no entry that lacks it, and the case's draft was not checked again.
- **Fix (plan 45, ADR 0127):** `kit verify` measures whether each component takes a class (the class probe of the `render` step) and adds `className` to a project kit's kit.json when it does. A component whose class reaches no page is the issue `classNotTaken`. W10 asks a written component to join the given `className` to its root's classes. Lab copy of the agent-learned kit, 10 components: Tab and Datepicker got `className`; Input, Select, Checkbox, RadioGroup, SlideToggle, Slider, Chip and Step fail with `classNotTaken`. The compiled lab kit: all 180 entries take the class.
- **Closed:** committed ee511f4 (2026-12-04). Tests in `test/checks/verify/render.test.ts` ("a component takes a class when one of its shown examples shows it on the page", "a written kit's component whose class reaches no page is reported though its entry lists none"), `test/checks/verify/verify-kit.test.ts` ("an entry whose component takes a class gets className in kit.json, and nothing else changes") and `test/client/jsx-runtime.test.ts` ("with the class probe on, a component with an id also gets its id as a class").

### KB-170 · The package's run refuses the table, so the table and its parts are not compared (fixed 2026-12-04)

- **Seen:** 2026-12-03, plan 45, the bare compile (l13): the lab's table, its no-data row, and its header, body and footer cells are not compared. The run refuses the table: "Missing definitions for header, footer, and row".
- **Cause:** the table draws its rows from definitions (a header, a row and a footer definition, each naming its columns) bound to its data. The example holds no definitions, and the carried class has no templates or view containers to draw rows into.
- **Wanted:** an example with column and row definitions that name each other and data, and carried code that draws templates. Large; not decided.
- **Fix (plan 45, ADR 0128):** the table's rows are compiled from its row, column and cell definitions, paired by shared name words. The run's example writes the column with each cell definition and each row definition on an explicit template, fed three items. Lab (bare compile): 97 of 103, up from 92; Table, NoDataRow, HeaderCell, Cell and FooterCell pass, none newly fails.
- **Closed:** committed ee511f4 (2026-12-04). Tests `test/compile/back/rows/run.test.ts`, `test/compile/back/rows/copy.test.ts` and `test/compile/front/angular/stand-rows.test.ts`.

### KB-171 · `kit verify` waits for good on a page that never answers (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45: two whole lab verifies of the bare compile (w8 and w9) stopped writing after about 8 minutes and never ended. The select's example stood in a stepper, and a press on a step header started an endless redraw that ran the page out of memory.
- **Cause:** the `original` step's measure of one page (`measurePage`) had no limit of its own. Each Playwright call has one, but a call that waits on a page whose script never yields, or a crashed one, may never come back. The run then waits for that page for good.
- **Fix (plan 45):** the measure gives up after `MEASURE_TIMEOUT_MS` (60 s), closes the page's context and fails that example (`kitIssue.originalUnreadable`, "the page did not answer within 60 s"). The run goes on. Lab: `kit verify --only MatSelect` on w9 ended in 135 s with that issue.
- **Closed:** committed 4ac782f (2026-12-04). Test `test/checks/adapters/layers/playwright-measure.test.ts`.

### KB-172 · Focus the code gave at its start is read as part of rest, in the walk and in the judge (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: a copy's script that focuses a part at its start (a calendar focusing its active day) had that focus read as part of rest and of the pointer's states. At 1280 px an original kept a mark of the focus the code gave at its start, so the first window's rest differed from the other windows'.
- **Cause:** nothing took focus off before a page was read, and the walk held each window's rest to the first window's own rest, not to the markup the example's original holds.
- **Fix (plan 45, ADR 0129):** nothing of an example has focus as its walk begins, and the judge begins its read of either page with nothing focused. The walk holds each window's rest to the markup the example's original holds, the first window too.
- **Closed:** committed d8a1b48 (2026-12-04). Tests: the opened-walk tests in `test/checks/reference/live-opened-walked.test.ts`; "focus the page's script gives at its start is no part of rest or of the pointer's states" in `test/checks/original/live-measure.test.ts`; "an example whose code marks the focus it gives at its start keeps its rest with nothing focused in every window" in `test/checks/reference/live-opened-by-code.test.ts`.

### KB-173 · The walk of an opened part presses off the page, is sized wrong, and keeps what its entrance set (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: in the walk of an opened part a press let go off the page made a click that closed the part; a backdrop covered the pointer; what the part's code sizes by its box (a ripple) was sized differently than on the judge's page; a tip the pointer drew became part of the part's state; and a mark the package sets while the part moves in stayed on.
- **Cause:** the part was walked where it opened, under the page's backdrop, and moving it starts its entrance again.
- **Fix (plan 45, ADR 0129):** a press let go off the page makes no click. The part is moved to the end of the page during its walk and put back after, nothing else of the page takes the pointer meanwhile, its state holds only what its opening drew, and its entrance ends at once.
- **Closed:** committed d8a1b48 (2026-12-04). Tests in `test/checks/reference/live-opened-walked.test.ts`: "an opened example is walked in the page's flow, as the judge's page holds it, with no backdrop over it, and a press let go off the page closes nothing" and the state test (asserts no tip); in `test/checks/reference/live-opened-by-code.test.ts`: "an example walked whose code sets no state has none, one that is opened or served too, and one refused is not walked".

### KB-174 · A copy does not see reduced motion (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: a copy that asks the framework for the reduced-motion setting threw and lost it, so its motion differed from the package's.
- **Cause:** a copy's optional ask of a token its kit does not carry was not answered, and the walk's and the judge's pages did not ask for reduced motion.
- **Fix (plan 45):** the walk's and the judge's pages ask for reduced motion, and an optional ask of a token the kit does not carry answers null.
- **Closed:** committed 68c9d9f (2026-12-04). Test: the test of an optional ask answering null in `test/compile/back/carried/live-hooks.test.ts`.

### KB-175 · A state the judge swaps in jumps back to the top of a scrolled list (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: a list scrolled under the pointer jumped back to its top when the state the run kept was swapped in.
- **Cause:** the kept state is markup, and markup holds no scroll.
- **Fix (plan 45, ADR 0129):** a state the judge swaps in stands scrolled as the page stood.
- **Closed:** committed d8a1b48 (2026-12-04). Test: "a state a run kept stands scrolled as the page stood when it is swapped in" in `test/checks/original/live-measure.test.ts`.

### KB-176 · A member an optional inject leaves null breaks where it is called (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: a class that injects something optional had the member null, and a call on it failed in the copy; a copy that makes its class gave a worked-out value instead of the measured one.
- **Cause:** a null from an optional inject was treated as a null worked out from it.
- **Fix (plan 45):** the member keeps working where it is called, and a copy that makes its class gives the measured value while the member is null.
- **Closed:** committed 68c9d9f (2026-12-04). Tests: "the null of an optional inject keeps its member where it is called on, and a null worked out from it does not" in `test/compile/front/angular/expressions/names.test.ts`; `test/compile/back/measured/measured-nested-input.test.ts`; `test/compile/back/carried/live-injected.test.ts`.

### KB-177 · A write to a member of the class in a template handler never reaches the class (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: a template handler or a two-way binding that sets a member of the component's class changed only the copy's own value, so the class's setter never ran.
- **Cause:** the write named a value of the copy, not the member of the class instance.
- **Fix (plan 45):** the write reaches the class instance (its setter runs, then the copy draws again). A copy that makes no class still writes it as before.
- **Closed:** committed 68c9d9f (2026-12-04). Tests: `test/compile/back/carried/live-written.test.ts`; "a write names the member of the class it sets as the template names it, …" in `test/compile/front/angular/expressions/expression-forms.test.ts`; "a copy that makes no class writes a write to a member …" in `test/compile/back/view/expression-forms.test.ts`.

### KB-178 · What a class does to its host does not reach the copy (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: what a carried class writes on its host (styles, classes, appended elements) did not show on the element the copy draws; a listener added through the framework's renderer heard nothing; a component that hides its own host at rest was not shown in its examples.
- **Cause:** the class's host was not the element the copy draws, the renderer's listeners were not wired to it, and the example did not set the prop that shows a hidden host.
- **Fix (plan 45, ADR 0130):** the host is the copy's element, a listener added through the renderer hears its element, and each example sets the prop that shows a component its own host hides at rest.
- **Closed:** committed 68c9d9f (2026-12-04). Tests: "what the class writes on its host reaches the element the copy draws: …" and "a listener a class adds through the framework's renderer, …" in `test/compile/back/carried/live-host.test.ts`; "a component its own host hides at rest is shown in each example through the prop that shows it" in `test/compile/back/examples.test.ts`.

### KB-179 · A directive, a spread value or a part's own element is missed in a copy (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: a directive of a base package matched by a bare attribute, an element whose attribute alone matches a directive, and a value of its module a class only spreads were missing from a copy; a component whose template only its parent draws got an element of its own in a parent that draws nothing of what it holds.
- **Cause:** the matcher needed a bound input, the carry did not follow a spread, and the part stood in the parent whatever the parent drew.
- **Fix (plan 45):** a bare attribute matches the directive and the element makes it, a base package's directive is carried from its module, a spread name is read and its value carried, and such a part has no element of its own in a parent that draws nothing of what it holds.
- **Closed:** committed 68c9d9f (2026-12-04). Tests: "a directive of the package an element matches by a bare attribute, with no input bound, is made on that element and writes on it" and "a directive of a base package an element matches by a bare attribute is made on that element from the module the kit carries" in `test/compile/back/carried/live-directives-matched.test.ts`; "a directive of a base package an element's bare attribute matches is the element's, …" and "a value of its module a class's code only spreads is carried with the class" in `test/compile/front/angular/carry/carry.test.ts`; "a name that is spread is read" in `test/compile/front/angular/carry/script.test.ts`; "an element whose attribute alone matches a directive makes it, …" in `test/compile/front/angular/template.test.ts`; "a component whose template only its parent draws has no element of its own in a parent that draws nothing of what it holds" in `test/compile/front/angular/stand-opened.test.ts`.

### KB-180 · Markup HTML refuses, a part with no element, the run's states and a focus move give false findings (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile: markup a page gave inside a table part lost elements HTML refuses there; a component whose element the package never draws was compared as one element; the states the run kept had no place beside the original; and focus on another element, or on one page only, was several findings.
- **Cause:** the template parser dropped what HTML refuses in a table part, the original had no per-part form, the states were not kept as a file, and the compare counted each focus difference alone.
- **Fix (plan 45, ADR 0129):** the template keeps each element HTML refuses in a table part; a component whose element the package never draws is compared as its parts; the states the run kept are a file beside the original; focus on another element, or on one page only, is one finding.
- **Closed:** committed 68c9d9f and d8a1b48 (2026-12-04). Tests: "markup a page gave keeps in a template each element HTML refuses in a table part, and the rest as it is" in `test/compile/back/in-place.test.ts`; the two tests "one whose element the package never draws: …" in `test/compile/back/view/view-opened.test.ts`; "the states the run kept of an example are a file beside its original, each inside the example's frame" and the three tests after it in `test/kit/compile/reference.test.ts`; "focus on another element, or on one page only, is one finding" in `test/checks/original/compare.test.ts`.

### KB-181 · The package run does not start on an Angular that needs a zone library (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile of older Angular Material majors: on 20 and 19 the package's run refused every example (`NG0908: In this configuration Angular requires Zone.js`), so only 29 of 103 components were compared.
- **Cause:** the run's page loads no zone library. Angular 21 and later run without one by default; 20 and older need to be told so.
- **Fix (plan 45):** the starter asks the framework to run without a zone library through the call it has for that (the stable one, or the early one of older versions); a framework with neither starts as it does. Angular 20 then reached 79 of 103 and 19 reached 72 of 103; 22 is unchanged.
- **Closed:** committed bfcdf17 (2026-12-04). Test: "a framework that can run with no zone library is told to, by the call it has for it" in `test/client/starters/angular-mount.test.ts`.

### KB-182 · A content query finds a part by a class the part only extends (fixed 2026-12-04)

- **Seen:** 2026-12-04, plan 45, the bare compile of Angular Material 21: the sidenav's content, in the drawer container, drew nothing in its copy where its original drew the container's own content element around it (102 of 103).
- **Cause:** the class runtime gave a part to a query that asks for a class the part's class extends. The framework does not, unless the part gives itself as that class (Material 22 does so for the sidenav's content, 21 does not).
- **Fix (plan 45, ADR 0131):** a query that asks for a class finds a part whose own class is that class, or whose own providers give it as the part. Angular Material 22 is unchanged (103 of 103, the whole kit 149 of 181).
- **Closed:** committed bfcdf17 (2026-12-04). Test: "a content query finds what the copy is given, never what its own view draws; a base class's list query starts empty" in `test/compile/back/carried/live-host.test.ts`.

### KB-183 · The run reads a component's sheet after the framework dropped it (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a snack bar's text was gone by the end of the run.
- **Cause:** the framework drops a component's sheet with the component, and the run read the sheets at its end.
- **Fix (plan 45):** the starter keeps the sheets (`client/starters/angular.ts`, `start`).
- **Closed:** committed 84f27d8 (2026-12-05). Test: "the sheet of a component that is gone by the end of the run is kept" in `test/checks/reference/live-opened-by-code.test.ts`.

### KB-184 · A part found by its class is read again on a tip the walk drew (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a part found by its class in what opening drew was read again on a tip the walk drew.
- **Cause:** the part was found by its class each time, so a second element of that class was read.
- **Fix (plan 45):** the starter's `openedPart` marks the part with the opened mark and reads it by that mark.
- **Closed:** committed 84f27d8 (2026-12-05). Test: "a part found by its class is read on the element its opening drew, never on a tip the walk drew" in `test/checks/reference/live-opened-walked.test.ts`.

### KB-185 · A part its parent's code makes held its label in its example (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a part its parent's code makes held its label in its example.
- **Cause:** the example gave the part a label the parent's code makes.
- **Fix (plan 45):** the part holds none (`back/examples.ts`).
- **Closed:** committed 5c0e8de (2026-12-05). Test: "a part its parent makes with no content holds none in its example either" in `test/compile/back/examples-drawn-by-parent.test.ts`.

### KB-186 · A directive on a template took its host's tag (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a directive on a framework template had the tag of its host.
- **Cause:** the framework's template is never an element of the page, and the directive was given a tag.
- **Fix (plan 45):** the directive on a template has no tag of its own.
- **Closed:** committed 5c0e8de (2026-12-05). Test: the assertion marked "Failed while the template's tag was the host's" in "a directive on a lazy template stands in its parent with the boolean input the parent's code reads where it draws it", `test/compile/front/angular/stand-opened.test.ts`.

### KB-187 · A part its parent shows once an input is true stood in that parent closed (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a part its parent shows once an input is true stood in that parent with the input unset.
- **Cause:** the stand did not give the parent that input.
- **Fix (plan 45):** the part stands in the parent given the input, as the run stood it.
- **Closed:** committed 5c0e8de (2026-12-05). Test: "a part its parent shows once an input is true stands in that parent given the input, as the run stood it" in `test/compile/back/mount/stand-whole.test.ts`.

### KB-188 · The copy of an example the run held whole stood alone (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: the copy of an example the run held whole stood alone, not in the parts the run stood it in.
- **Cause:** the copy's code took the example's own component only.
- **Fix (plan 45, ADR 0132):** the copy stands in the parts the run stood it in (`back/stood.ts`, `stoodIn`).
- **Closed:** committed 5c0e8de (2026-12-05). Tests: the five "the copy of …" tests in `test/compile/back/mount/stand-needed.test.ts`, the first being "the copy of a component that cannot start without a part holds one, given nothing, as the run does".

### KB-189 · The copy of a part of two forms could not name the attribute that chooses its other form (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: the copy of a part of two forms had no prop for the attribute that chooses its other form.
- **Cause:** the copy declared no such prop.
- **Fix (plan 45, ADR 0132):** the attribute is a prop of the copy and reaches the root through the rest props.
- **Closed:** committed 5c0e8de (2026-12-05). Test: "the copy of a part of two forms takes the attribute that chooses its other form, as a prop of its own" in `test/compile/back/mount/stand-needed.test.ts`.

### KB-190 · A content query missed a part given to a slot the view draws only once the query holds it (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a chip's part given to a slot its view draws only once its query holds the part was never found.
- **Cause:** the copy drew a given part only where its view drew the slot.
- **Fix (plan 45, ADR 0133):** what a copy is given and no slot drew stands off the page as its content, so queries find it.
- **Closed:** committed ae3ff00 (2026-12-05). Test: "a part given to a slot the view draws only once its content query holds that part is found, and then stands in the slot, once" in `test/compile/back/carried/live-content.test.ts`.

### KB-191 · A part on a template a copy keeps was drawn nowhere (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a tab's label and a step's label drew nowhere.
- **Cause:** a class that asks for the framework's template got none, and an outlet given the part or its template drew nothing.
- **Fix (plan 45, ADR 0133):** the class gets a template that draws its copy's element, and an outlet given the part or the template draws it.
- **Closed:** committed ae3ff00 (2026-12-05). Tests: "a part on a template that a copy keeps is drawn where an outlet is given the part, and nowhere else" and "a part on a template that a copy keeps is drawn where an outlet is given the template it holds, and nowhere else" in `test/compile/back/carried/live-content.test.ts`.

### KB-192 · A class that asks for its host's tag lost that member (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a chip's edit part lost a member that holds the host's tag.
- **Cause:** the framework's token for the host's tag was not carried, so the member was lost.
- **Fix (plan 45, ADR 0133):** the class gets the tag its copy draws, in small letters.
- **Closed:** committed ae3ff00 (2026-12-05). Test: "a class that asks for the tag of its host gets the tag its copy draws" in `test/compile/back/carried/live-injected.test.ts`.

### KB-193 · The framework's differs of a list were not carried (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a class that asks for the differs of a list lost that member and threw when it asked for a diff.
- **Cause:** the differs were not carried.
- **Fix (plan 45, ADR 0134):** they are carried as a stand-in that reports no change in any list.
- **Closed:** committed ae3ff00 (2026-12-05). Test: "the framework's differs are carried: a differ made of them reports no change in any list" in `test/compile/front/angular/carry/framework.test.ts`.

### KB-194 · Parts drawn for each item of a list held no item (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a tree's nodes held no item, so all registered under one key and none was a tab stop or had its place in the set; giving the tree data threw on the page.
- **Cause:** the copy draws its parts from its children, so the item the parent's code writes on each part was never written; and a list query's list was made before the first inputs, so a setter that subscribes at once ran before its outlet existed.
- **Fix (plan 45, ADR 0134):** each part made inside a copy given a list takes the next item in the member the parent's code writes, and the list query's list is made after the first inputs.
- **Closed:** committed ae3ff00 (2026-12-05). Tests: the three in `test/compile/back/carried/live-items.test.ts`, "the member a class takes its item in is the one code of its module writes on the instance the class keeps as made last" and "a class nothing writes on, or one written on through a member its constructor does not fill with itself, takes no item" in `test/compile/front/angular/carry/rewrite.test.ts`, and "the carried file of a component that draws a part for each item of a list names the input the list is given by" in `test/compile/front/angular/carry/carried-file.test.ts`.

### KB-195 · The copy of a parent that draws a part for each item of a list was given no list (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: the copy of a tree held its nodes but no list.
- **Cause:** the copy's code gave the parent neither the list the run fed nor what its class starts with.
- **Fix (plan 45, ADR 0134):** the copy is given the list and its start inputs; a container that draws rows gets none.
- **Closed:** committed 5c0e8de (2026-12-05). Tests: the first three in `test/compile/back/mount/stand-fed.test.ts`, the first being "the copy of a parent that draws a part for each item of a list is given the list and what it starts with, as the run feeds it".

### KB-196 · Table parts stood in the table's own tag, and a row's definition lost its row (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a cell in a tag a table keeps stood in a `div` table, and a row's definition lost its row.
- **Cause:** the parts stood in the example's first tag, not in the table's own form, and the definition's template replaced the row.
- **Fix (plan 45, ADR 0132):** each part stands in the table tag HTML keeps, and a row's definition keeps its row after its own text.
- **Closed:** committed 5c0e8de (2026-12-05). Tests: "a cell in the tag a table keeps stands in the table as a table element, each row and cell in the tag it keeps" and "a row's definition stands given the names of the columns, in place of its own, keeping its row after its text, in the table fed three items" in `test/compile/back/rows/run.test.ts`; "a cell in the tag a table keeps, held whole, stands in each row of its kind in the table as a table element, each row and cell in the tag it keeps" and "a row's definition the run held whole stands in the slot of its outlet before the row it keeps, as the run's template holds them" in `test/compile/back/rows/copy-whole.test.ts`.

### KB-197 · The judge lost a kept state's scroll once it swapped the state in (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a state the run kept of a scrolled page was read unscrolled.
- **Cause:** markup holds no scroll, and the swap put the state in at the top.
- **Fix (plan 45, ADR 0129):** each element at the place of one the walk scrolled is scrolled as far.
- **Closed:** committed 84f27d8 (2026-12-05). Test: "a state a run kept stands scrolled as the page stood when it is swapped in" in `test/checks/original/live-measure.test.ts`.

### KB-198 · A check of its view the class asks for waited, and a view query listed parts in the order drawn (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a range slider placed both thumbs on one.
- **Cause:** a check the class asked for waited until the class's code had run, so the class read its view query before the view had drawn; and a view query listed what it found in the order it was drawn.
- **Fix (plan 45, ADR 0135):** the check draws at once (`back/carried/redraws.ts`) and a view query lists in the page's order (`back/carried/view-queries.ts`).
- **Closed:** committed ae3ff00 (2026-12-05). Test: "a check of its view the class asks for draws at once, and a view query lists what it finds in the view's order" in `test/compile/back/carried/live-hooks.test.ts`.

### KB-199 · The run's narrow window began from what the wide window's presses had left (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a range slider's moved thumb stayed moved in the narrow window.
- **Cause:** the walk went on in the same mounted examples from one window to the next.
- **Fix (plan 45, ADR 0136):** each window after the first mounts the examples that stand at rest anew, and an opened one stays open (`client/starters/angular-mount.ts`, `again`; `src/checks/adapters/reference/playwright-walk.ts`).
- **Closed:** committed 84f27d8 (2026-12-05). Tests: "each window walks the example as it stood at rest: what a press left in one is gone in the next" in `test/checks/reference/live-opened-by-code.test.ts`; "an example opened by a press is walked once open: a press of each control it drew is kept, in each window" in `test/checks/reference/live-opened-walked.test.ts`, whose trigger now takes its panel off the page as it ends (`test/checks/reference/helpers/tiny-overlay.ts`).

### KB-200 · A part a definition draws was read alone, without what its parent's code wrote on it (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a tree node's tab stop and its place among the items were missing in its copy.
- **Cause:** the run read the first node alone, and the copy alone has no parent to write them.
- **Fix (plan 45, ADR 0132):** the part stands in its parent on the definition with its root marked, so the run holds it whole, and its copy stands in the parent once for each item.
- **Closed:** committed 5c0e8de and 84f27d8 (2026-12-05). Tests: the three added in `test/compile/back/mount/stand-fed.test.ts`, the first being "a part its parent draws from a definition stands in that parent, its root marked, and its copy held whole stands in the parent once for each item"; "the part a definition draws stands in its parent on the definition, its root marked: the run holds it whole, one for each item" in `test/checks/reference/live-drawn-by-parent.test.ts`.

### KB-201 · A part only another component's view draws was never compared (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a calendar's body draws nothing visible alone, so there was nothing to compare.
- **Cause:** the part had no place to stand: in no part, held by none, drawn by no code.
- **Fix (plan 45, ADR 0132):** its example is the example of the first component whose template draws it. It passes exactly when that view does.
- **Closed:** committed 5c0e8de and 84f27d8 (2026-12-05). Tests: the five in `test/compile/back/mount/stand-in-view.test.ts`; "a part that draws nothing alone stands again in the component whose template draws it, held whole there with nothing read on it" in `test/checks/reference/live-opened-by-code.test.ts`.

### KB-202 · A part that stands for a table's column drew nothing, and its original was a lone header cell (fixed 2026-12-05)

- **Seen:** 2026-12-05, plan 45, the bare compile: a text column's copy drew nothing, and its original was a lone header cell.
- **Cause:** the package draws no element for the part, only the cells its view holds; the front end dropped the cell templates of a container that holds only definitions.
- **Fix (plan 45, ADR 0132):** the run holds the part whole while its parent draws, the front end keeps each cell template named by its definition, and the copy's view returns the cell it is asked for.
- **Closed:** committed 5c0e8de and 84f27d8 (2026-12-05). Tests: "a part whose parent draws only what its view holds, and no element of it, is held whole: its original is that parent, read on what holds its instance" in `test/checks/reference/live-held-whole.test.ts`; "a part that holds the column in its view stands in its place, named as the column, and the rows whose cells it holds list it" and "the copy of a part that holds the column in its view draws each cell it holds when asked for it by its definition, with what the cell gives its element" in `test/compile/front/angular/stand-rows.test.ts`; "a part that stands for the column, held whole, stands in each row whose cell it holds, asked for that cell and fed what the run fed it, in the table as a table element" and "the copy of a part that stands for the column draws the cell it is asked for, as its view holds it, and no element of its own" in `test/compile/back/rows/copy-whole.test.ts`; "a container of a column's definition holding only its cells' templates draws nothing where it stands, and keeps each cell as a part named by its definition's attribute" in `test/compile/front/angular/template-forms.test.ts`.

### KB-203 · A build in a folder reached through a link loses every element id (fixed 2026-12-05)

- **Seen:** 2026-12-05, the macOS check of the pull request: `kit verify` said every component of a fixture kit takes no class and puts no element id on the page (W10), where the same kit passes on Windows. The temp folder on macOS is reached through a link (`/var` to `/private/var`).
- **Cause:** esbuild takes the build's working folder in the system's own spelling, but not the folder an entry given as text resolves from: from a linked folder the entry's name in each dev JSX call climbed out of it (`../../…/kitvas-catalog.tsx`), so no element id of the build's map matched. A project opened through a link loses its ids the same way.
- **Fix:** the bundler resolves the entry from the working folder's real path (`src/render/adapters/esbuild-bundler.ts`).
- **Closed:** committed 0d6718a (2026-12-05). Test: "a build in a folder reached through a link names its entry as in any other folder" in `test/render/esbuild-bundler.test.ts`.

### KB-204 · The package's run stops whole when one of its modules imports a package the project did not install (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 (with `@primeuix/themes` 3.1.1) in kitvas-lab, `kit new primeng-bare --from code:npm:primeng`, no agent: the run answered `not-run`, "the package did not bundle: Could not resolve \"chart.js/auto\"". No component got an original: 281 of 303 compared stay at the level `read`.
- **Cause:** the run bundles every entry of the package at once; the chart's entry imports an optional peer the project leaves out, and one import that cannot be resolved fails the whole bundle.
- **Fix:** an import a package's own module makes of a package nothing answers becomes a stand-in that throws only where code uses it, so only what needs the missing package fails; the person's own import of it stays a build error (`src/render/adapters/missing-package.ts`, last plugin of every bundle in `esbuild-bundler.ts`).
- **Closed:** committed 0d6718a (2026-12-05); the PrimeNG run in kitvas-lab ran (318 drawn). Test: "a package that imports one the project did not install fails only where that one is used" in `test/render/esbuild-bundler.test.ts`.

### KB-205 · A template's SVG and attributes reach the copy in the wrong case and outside SVG (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 (with `@primeuix/themes` 3.1.1) in kitvas-lab, `kit new primeng-bare --from code:npm:primeng`, no agent: 275 examples report errors in `kit verify`'s render step: `viewbox` for `viewBox` (68), `path`, `rect`, `g`, `defs` and `clipPath` drawn as unknown HTML elements (29 to 53 each), `autocorrect` and `inputmode` for `autoCorrect` and `inputMode`.
- **Cause:** an icon's selector names only an attribute, so its host got no tag and the copy drew it as a `div`: its `<svg:path>` elements landed in HTML and `viewBox` was lower-cased as an HTML attribute. The table of HTML attributes React spells in camel case held 12 names, without `inputMode` and `autoCorrect`.
- **Fix:** a template that writes its elements in the SVG namespace with no `svg` of its own has an `svg` host (`componentOf` in `src/compile/domain/front/angular/front.ts`); the table holds every HTML attribute React spells otherwise than lower case (`src/compile/domain/back/names.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG verify has no such render error left. Test: "a template written in the SVG namespace with no svg of its own is drawn in its host, an svg, and each attribute keeps React's name" in `test/compile/front/angular/front.test.ts`.

### KB-207 · The split button's copy throws as it draws (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 (with `@primeuix/themes` 3.1.1) in kitvas-lab, `kit new primeng-bare --from code:npm:primeng`, no agent: SplitButton's three examples are not shown, "TypeError: text4 is not a function" in the `<SplitButton>` component.
- **Cause:** the component has an input named `text`, which as a local name in the copy's view hid the kit's helper `text()` the view draws text with.
- **Fix:** the names of the helpers a view imports are reserved: a prop of such a name takes the `Value` suffix, as a word of the language does (`HELPERS` and `RESERVED` in `src/compile/domain/back/names.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG verify shows the split button. Test: "a prop named as a helper the view calls takes another name, so the view still draws" in `test/compile/front/angular/front.test.ts`.

### KB-208 · A part stands in the wrong parent, or in none, when it takes several of its parents' tokens (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the package's run refused 80 examples with "No provider found for `InjectionToken …_INSTANCE`" (the accordion's, tabs', gallery's, carousel's, scroll area's, stepper's, colour input's and compare's parts), each mounted alone.
- **Cause:** where a part stands was read from the first token it takes. A token it takes from its own element only (`self: true`, a directive its own host carries) named that directive as its parent; a token its own `providers` give counted as one a parent must give; `inject(forwardRef(() => X))` was not read; and of several parents (a panel inside a list) the first token's one won, so a part that takes both stood in the outer one.
- **Fix:** a token taken `self: true` or given by the class's own providers names no parent; a token wrapped in a forward reference is read; of the parts that give what it takes, it stands in the one none of the others stands in (`tokensOf`, `insideOf` in `src/compile/domain/front/angular/stand.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the refused examples of the PrimeNG run went from 120 to 67. Test: "a part that takes what a panel gives, and the panel what a list gives, stands in the panel, which stands in the list" in `test/compile/front/angular/stand.test.ts`.

### KB-206 · A theme the package makes in code at run time gives the kit no base (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 (with `@primeuix/themes` 3.1.1) in kitvas-lab, `kit new primeng-bare --from code:npm:primeng`, no agent: the base is `theme: null, tokens: 0` and the kit's page keeps the browser's margin and font (`pageBase`); 298 of 321 components compile without their look. After the first fix the Material run fell to 101 of 103: a style element the package added with nothing in it became an empty `package.css`, and the run's page refused a style of no text.
- **Cause:** the package ships no theme sheet. Its theme is a preset of design tokens a provider turns into style rules in the page at run time, and the base reads only sheets.
- **Fix:** `kit compile` reads the project's own calls of the package's provider functions (`src/kit/app/project-calls.ts`, `src/kit/domain/provider-calls.ts`) and the run makes each as the project does. The run answers the style elements the package's code added (`written`); the kit keeps them as `styles/package.css`, and a kit with no `tokens.cssVars` takes the custom properties of the written theme sheets as its base (`writtenBase` in `src/kit/app/new-base.ts`). Written styles with nothing in them are dropped (`withReference` in `src/kit/domain/reference.ts`) and the run hands the page no empty sheet (`src/checks/app/reference-run.ts`). ADR 0137.
- **Closed:** committed 0d6718a and c27b3d8 and 74e864c (2026-12-05); the PrimeNG run in kitvas-lab reads the theme the provider writes, and Material stays at 103 of 103. Tests: "the sheets a package's code wrote in its run are one sheet of the kit, listed before the compiled ones" and "a style element the package added with nothing in it is no sheet of the kit" in `test/kit/compile/compile-written.test.ts`; "a call of the package's provider comes with the import of the preset by its absolute path and the constants it uses" in `test/kit/compile/project-calls.test.ts`; "the sheet the package's code wrote comes back among its own, with the theme the project's call gives" and "a sheet of the kit with nothing in it is not handed to the page" in `test/checks/reference/live-written.test.ts` and `test/checks/reference/reference-run.test.ts`.

### KB-209 · A part of a container that draws only named templates stands nowhere the package stands it (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: parts of containers that draw only templates they ask for by name were refused or stood in the wrong place.
- **Cause:** a container whose view draws only templates it asks for by reference name, with no content, was not a place a part could stand; and a part that takes what two parents give stood in one only.
- **Fix:** such a container names the first template its view draws, and a part stands on a template of that name there (`stand.named`); a part with several givers stands in the first and the mount wraps it in the others (`stand.around`). A directive that takes what a container gives counts as a giver in `insideOf` (`src/compile/domain/front/angular/{queries,asked,stand}.ts`, `back/{elements,mount,stood}.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Tests: "a part that takes what such a component gives stands in it, on a template of that name" and "a part that takes what two parts give stands in the first and names the other beside" in `test/compile/front/angular/stand/named.test.ts`; "a part in one that draws only the templates it asks for by name stands on a template of that name" in `test/compile/back/mount/stand-named.test.ts`.

### KB-210 · A part that needs a service only an application gives is refused (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: examples refused with "No provider found" for a service no declaration gives and the root does not give; a dialog's first example, standing in its holder without the services an application gives that holder.
- **Cause:** the run mounted the example with the framework's own providers only, and the mount of a held part carried none of its holder's.
- **Fix:** a service the package takes and nothing gives is listed as `stand.provides`, and `mount()` hands it to the example's component; the `held` mount and the `held` of `drawnIn` carry the holder's `provides` (`front/angular/needs.ts`, `back/{mount,examples}.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Tests: "a service of the package no declaration gives is one the run gives the example" in `test/compile/front/angular/stand/named.test.ts`; "the services an application gives go with the mount of each example whose classes take them, once" in `test/compile/back/mount/stand-named.test.ts`; "the part it is held in, or drawn in, gives it the services an application gives that part" in `test/compile/back/mount/stand-in-view.test.ts`.

### KB-211 · A required input has no value at rest, and the component throws as it starts (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: examples of components with a required input were refused.
- **Cause:** the example gave a required input no value.
- **Fix:** a required input starts with the simplest value of its type, a literal type as that value (`front/angular/starts.ts`, `stand.starts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "an input the declaration requires starts with the first single value of its type" in `test/compile/front/angular/stand/named.test.ts`.

### KB-212 · A component with no selector is refused: it matches together with the run's own example component (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: "NG0300: Multiple components match node with tagname ng-component". A component declared with no selector, which the framework names `ng-component`, matched together with the component the run made for the example.
- **Cause:** the component the run makes for each example had no selector either, so the framework gave it the same default name; a standalone component may draw itself, so both matched the example's element.
- **Fix:** the run's example component has a selector of its own (`client/starters/angular-mount.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "a part on a named template is drawn by its container, a service an application gives is given by the example, and one with no selector is drawn" in `test/checks/reference/live-named.test.ts`.

### KB-213 · An element is the wrong component when selectors differ only in the value of a plain attribute (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the icons of carousel parts, pick lists, the paginator, the speed dial, the split button, tiered menus, selects and the rating showed in the wrong component or in none (`structure` lines).
- **Cause:** a selector that asks one value of a plain attribute matched an element that holds another.
- **Fix:** an element is the component whose selector asks the value its attribute holds; an alternative that asks another value of a plain attribute does not fit, a bound value fits as before (`fit` in `src/compile/domain/selector.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "an element is the component whose selector asks the value its attribute holds" in `test/compile/front/angular/front.test.ts`.

### KB-214 · A binding of a whole style is not drawn (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the skeleton's first example differed from the package where the package gives a style as `[style]="value"`.
- **Cause:** only a binding of one property was read.
- **Fix:** a binding of the whole style is drawn from an object or from the text of declarations, the whole first (`front/angular/{front,template}.ts`, `back/runtime.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "a binding of the whole style is drawn: an object of properties, or the text of declarations" in `test/compile/front/angular/front.test.ts`.

### KB-215 · A member a part calls with no argument is empty inside its parent (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the accordion content parts and a motion part differed from the package.
- **Cause:** a method called with no argument was not among the members read inside the parent, so the part held no answer.
- **Fix:** such a member is read inside its parent and answered by a function (`heldInside` in `back/reads.ts`, `back/within.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "a member the part calls with no argument is asked on its instance and answered by a function inside the parent" in `test/compile/back/measured/measured-part-members.test.ts`.

### KB-216 · An outlet of a choice draws nothing (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a tab panel's first example differed from the package, which draws `*ngTemplateOutlet="a ? a : name"`.
- **Cause:** only an outlet of one name was read.
- **Fix:** an outlet of a choice draws the branch its test picks (`chosenOutlet` in `front/angular/outlets.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "an outlet of a choice draws the branch its test picks: the template's own part by its name" in `test/compile/front/angular/front.test.ts`.

### KB-217 · A select's copy shows no option chosen where the template marks one (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the editor's first example differed from the package where a template marks an option of a select as chosen.
- **Cause:** the option a template marks as chosen was not the select's value.
- **Fix:** it is the first value of its select, as `defaultValue` (`chosenOption` in `back/view-fields.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "the option a template marks as chosen is the first value of its select" in `test/compile/front/angular/front.test.ts`.

### KB-218 · A member the look calls with an argument is read as nothing (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a one-time-password input, whose list comes from a member called with a prop (`getRange(length())`), stayed "open values not filled".
- **Cause:** a member called with an argument that is no literal gave the run nothing to read.
- **Fix:** such a call is one read marked `calls`; before an example is mounted the run keeps what each call returned, per its arguments, the calls of all examples join, and the copy answers by its arguments (`CALLS`, `callsKey` in `back/names.ts`; `back/{reads,measured,behaviour}.ts`; `client/starters/data.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Tests: "a member called with an argument that is no literal is asked by the calls the render makes of it" and "the skeleton answers a kept call by its arguments, and the copy draws what the package drew" in `test/compile/back/measured/measured-kept-calls.test.ts`; "each call the drawing made of the member comes back by its arguments, but one handed no data" in `test/checks/reference/live-kept-calls.test.ts`.

### KB-219 · A template drawn by an outlet written on the container's own line, or given an unnamed `let-`, is not drawn (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: parts that draw `*ngTemplateOutlet="name; context: { … }"` were not drawn in place, and a template with an unnamed `let-` read nothing from its context.
- **Cause:** the outlet written on the container was not read as the bound form, an object inside a context was unknown, and an unnamed `let-` was not read as the context's `$implicit`.
- **Fix:** such an outlet binds as the bound form: one of the view's own templates with a context is drawn in place, any other value as the node it holds; an object inside a context is read by its keys; an unnamed `let-` reads `$implicit` (`contextOf` in `front/angular/outlets.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Tests: "an outlet with a context written on the container's own line draws its template in place too" and "a `let-` name given an object written in the context reads each of its values by its key" in `test/compile/front/angular/context-outlet.test.ts`.

### KB-220 · A template the user gives by a reference name is no slot of the copy (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a template the user gives a component by a reference name could not be given to its copy.
- **Cause:** a content query that keeps the first template of a reference name was no slot, so the outlet of its member had nothing to draw.
- **Fix:** such a query is a slot of the copy named `<ref>Template`; a read of the query's member is a read of that prop; the outlet draws a node as it is and a function with the outlet's context; a part that stands named and is held whole is written as that prop (`slots[].template` in `ir.ts`, `front/angular/{asked,names,outlets,template}.ts`, `back/{view,view-script,view-fields,stood}.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Tests: "each content query of a reference name is a slot of the copy, named apart from every input", "a template given as a node is drawn where the outlet of its member stands" and "a template given as a function is drawn with the context the outlet gives it" in `test/compile/back/view/given-template.test.ts`; "the copy of a part the run held whole there is given to the copy of that component as that template" in `test/compile/front/angular/stand/named.test.ts`.

### KB-221 · A package whose modules are indented with tabs is read as empty (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a tree table row lost the start it needed.
- **Cause:** the package's modules are tab-indented while the class reader reads two-space indents, so what a member returns and other per-member reads came back empty for every class of that package.
- **Fix:** each leading tab is read as two spaces (`spaced` in `modulesOf`, `src/compile/domain/front/angular/read-package.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "a package compiled with tabs is read as one compiled with spaces" in `test/compile/front/angular/read-package.test.ts`.

### KB-222 · An input that holds nothing at rest makes a component throw on a member of it (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a tree table row and its toggler were refused, throwing on a member of an input.
- **Cause:** an input the component reads two members deep as it draws started with nothing.
- **Fix:** such an input (its template, its host bindings and the getters those read) starts with the object those reads go through, when its selector's attribute names the input, or when it starts empty and the template reads a member of it outright (`objectsOf` in `front/angular/starts.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Tests: "an input its selector's attribute names, read two members deep as it draws, starts with the object those reads go through" and "an input that holds nothing and whose template reads a member of it outright starts with that object" in `test/compile/front/angular/stand/starts.test.ts`.

### KB-223 · A dialog a service opens is refused when the service keeps the component in a field of its own (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a dialog a service opens was refused.
- **Cause:** the service keeps the components it opens in a field of its own class, and its method requires a settings object after the component; neither was read.
- **Fix:** `serviceOf` counts a service whose own fields' types name the component; `stand.service.settings` counts the required parameters after the first that are typed as a class, and the starter hands an empty object for each (`front/angular/service.ts`, `servedOf` in `client/starters/angular.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Tests: "a service whose own field holds the component draws it, through a method that requires settings after the component" in `test/compile/front/angular/opened-by-code.test.ts`; the live run in `test/checks/reference/live-opened-by-code.test.ts`.

### KB-224 · A service the root does not give is refused with "No provider found" (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the same dialog was then refused with "NG0201: No provider found" for its service, which is not provided in root.
- **Cause:** the starter made the service as the root does, and the root does not give it.
- **Fix:** the starter makes such a service in an injector beside the root (`servedOf` in `client/starters/angular.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: `test/checks/reference/live-opened-by-code.test.ts`, whose invented service is no longer provided in root; four of its tests fail without the fix.

### KB-225 · Steps and a radio button are refused: the run bundles only the framework's core (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: steps (which take the framework's router) and a radio button (which takes the framework's forms) were refused.
- **Cause:** the run bundled the framework's core and the platform only.
- **Fix:** the run bundles the framework's router and forms packages when the project has them (`GIVEN` in `src/checks/app/reference-run.ts`), and the starter gives the router with no routes (`noRoutes` in `client/starters/angular-mount.ts`).
- **Closed:** committed c27b3d8 and 74e864c (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Tests: "the framework's router is bundled beside the framework when the project has it, and only then" in `test/checks/reference/reference-run.test.ts`; "the router the project has is given with no routes" in `test/client/starters/angular-mount.test.ts`.

### KB-226 · A class a module declares, not standalone, is refused (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a header and a footer declared by a module were refused.
- **Cause:** the run imported such a class as if it were standalone.
- **Fix:** a class a module declares is imported through the module that exports it (`importable` in `client/starters/angular-mount.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "a class a module declares is imported through the module that exports it" in `test/client/starters/angular-mount.test.ts`.

### KB-227 · A signal input's kind is unknown when its transform is in its own call (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: signal inputs with `booleanAttribute` or `numberAttribute` read as of unknown kind; seven Material components got no boolean example (a button's progress state, the time picker's inputs).
- **Cause:** a signal input's transform is in its own `input(…, { transform })` call, while the declaration's is null.
- **Fix:** the transform of that call gives the kind (`signalTransform` in `front/angular/literal.ts`, used by `inputsOf` in `read-package.ts`); the seven Material components gained boolean examples.
- **Closed:** committed c27b3d8 (2026-12-05); Material stays at 103 of 103 and 181 of 181. Test: "a signal input's transform in its own call gives its kind" in `test/compile/front/angular/read-package.test.ts`.

### KB-228 · A part that draws its own container's template draws itself without end (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the scroll view of a tree table was refused with "Maximum call stack size exceeded".
- **Cause:** it stood on its container's named template, and its own view draws that same template through the container.
- **Fix:** such a part (`drawsItsTemplate`, `front/angular/asked.ts`) stands `within` its container (`stand.ts`); the run draws the container with true in each boolean input its view tests on the way to the part (`shownBy` in `back/within.ts`, used by `mountOf`); a part only another draws, standing in nothing of its own, has its first example only, since the other one sets its values (`variantsOf` in `back/examples.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples. Test: "a part that draws the template it would stand on in its part stands within that part, which draws it when given true where its view tests" in `test/compile/front/angular/stand/named.test.ts`.

### KB-229 · A directive that takes the template it stands on, which nothing asks for, is drawn by no one (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: "the package drew no element of the component" for a mark on a template. The package asks for its templates by reference name instead.
- **Cause:** such a directive stood on a template alone, which the run can never draw.
- **Fix:** it is skipped with the reason "a mark on a template that nothing of the package asks for" (`unasked` in `front/angular/asked.ts`, `front.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the PrimeNG run refuses 0 of 445 examples (120 at the start of this round, 67 after KB-208, 4 before the last four fixes). Tests: "a mark on a template that nothing of the package asks for draws nothing, and is skipped" in `test/compile/front/angular/front.test.ts`; `test/compile/front/angular/stand-needed.test.ts` changed to match.

### KB-230 · A part on a named template stands directly in a table part (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a part that stands on a named template drawn in a table part was put directly in that table part, an HTML nesting error.
- **Cause:** the part stood in the element of the template's outlet, not in the parts that element holds.
- **Fix:** it stands in the parts the element around that template's outlet holds (`onNamed` in `back/in-place.ts`, used by `wrapped` of `mountOf` in `back/mount.ts` and by `back/stood.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); of 302 components, 194 compared clean before round 7, 210 after it. Test: "a part on a template drawn in a table part stands in the parts that table part holds, on both sides" in `test/compile/front/angular/stand/named.test.ts`.

### KB-231 · A class a build writes as `var A = class A extends B` is carried as a value (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: classes the package's build writes as a `var` that holds a class were carried as values.
- **Cause:** the declarations reader knew a class only by its own statement.
- **Fix:** a `var` that holds a class of its own name is that class (`front/angular/carry/module.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); 210 of 302 after round 7. Test: "a `var` that holds a class of its own name is that class; one of another name or none stays a value" in `test/compile/front/angular/carry/module.test.ts`.

### KB-232 · The view does not call a member it calls elsewhere (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a member the view calls in one place was read as a value in another.
- **Cause:** `read()` of the view script called a member only where it first met a call.
- **Fix:** a member the view calls is called wherever it is read (`read()` in `back/view-script.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); 210 of 302 after round 7. Test: "a member the view calls is called wherever it is read" in `test/compile/back/view/view-called-member.test.ts`.

### KB-233 · A component its own code opens from an effect on an input is drawn closed (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: components that open from an effect on one of their inputs were drawn closed in the run and in the copy.
- **Cause:** no example gave that input a true value.
- **Fix:** that input is true in each example (`stand.shows`, `front/angular/by-code.ts`; `shownBy` in `back/examples.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); 210 of 302 after round 7. Test: "the input an effect turns into the state its template tests shows the component" in `test/compile/front/angular/stand/shows.test.ts`.

### KB-234 · The run keeps no calls of a function an instance holds as a field (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a measured answer was missing when the class holds the function as a field.
- **Cause:** the run watched the methods of the prototype only.
- **Fix:** `watch` in `client/starters/data.ts` is called on each instance in `client/starters/angular-mount.ts`.
- **Closed:** committed c27b3d8 (2026-12-05); 210 of 302 after round 7. Test: "the calls of a function the component holds as a field, on no prototype, come back too" in `test/checks/reference/live-kept-calls.test.ts`.

### KB-235 · A list that holds nothing at rest and that the view loops over draws nothing (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the original had no box (level `read`, 36 components) because the list drew no item.
- **Cause:** the example gave the list no item.
- **Fix:** such a list is given three items, in the run and in the copy (`itemsOf` in `back/at-rest.ts`, used by `back/examples.ts` and `back/mount.ts`); a list whose item a loop inside it iterates itself gets none (`iteratesItem`).
- **Closed:** committed c27b3d8 (2026-12-05); the `read` level went 36 → 22, 194 → 210 of 302 clean after round 7. Tests: "a list the view iterates that holds nothing at rest is given three items in the run, each with the text its loop draws" and "a list whose items a loop inside it iterates is given no items" in `test/compile/back/examples-items.test.ts`.

### KB-236 · The classes a directive's host binds never reach its element (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: an element a directive styles through its host classes drew without them.
- **Cause:** the copy carried the directive's code but never wrote the classes its host binds.
- **Fix:** the classes are written on the element at each drawing, and one the host no longer gives leaves (`hostClasses` and `HOST_CLASSES` in `back/carried/directives.ts` and `back/view-fields.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); 255 of 302 after round 8. Test: "the classes a directive's host binds stand on its element, as the directive made there answers them at each drawing, with the element's own" in `test/compile/back/carried/live-directives.test.ts`.

### KB-237 · A bound value that holds nothing leaves the field uncontrolled (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: React threw when the text of a field came after a bound `value` that held nothing.
- **Cause:** a value that holds nothing was left out, so the field was uncontrolled.
- **Fix:** `props` in `back/runtime.ts` gives the empty text.
- **Closed:** committed c27b3d8 (2026-12-05); 255 of 302 after round 8. Test: "a bound value that holds nothing keeps the field controlled, empty as the page writes it" in `test/compile/back/bound-field-state.test.ts`.

### KB-238 · A listener on an output of a directive the element makes is dropped (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a press or change the directive's code emits reached no listener of the template.
- **Cause:** the template's listener was read as a listener of the element's own events.
- **Fix:** the listener says it is on an output (`IrListener.output` in `ir.ts`, `front/angular/template.ts`, `front.ts`), is handed to `directed` and connected in `placedOn` (`back/carried/directives.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); 255 of 302 after round 8. Test: "a listener the template sets on an output of a directive the element makes hears what the directive's code emits" in `test/compile/back/carried/live-directives.test.ts`.

### KB-239 · An example at rest whose element draws nothing is read empty when its component drew elsewhere (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: for an overlay moved to the end of the page, the run read only the empty element.
- **Cause:** the run read the example's own element and nothing else.
- **Fix:** the run reads what the component drew at the end of the page, carrying the mark (`movedFrom` and `markedOf` in `client/starters/angular.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); the `read` level went 22 → 17 after round 8; the run draws all 445 examples and refuses none. Test: "an example at rest whose element draws nothing is what it drew at the end of the page, carrying the mark" in `test/checks/reference/live-opened.test.ts`.

### KB-240 · A template given as a prop does not fill the carried class's content query (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a computed that tests whether the template is given drew the default too.
- **Cause:** the class's query held nothing for a template given as a prop.
- **Fix:** such a template fills the query that asks for it (`templateGiven` in `back/carried/queries.ts`, given through `back/carried/inputs.ts` and `carried.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); 255 of 302 after round 8. Test: "a template given as a prop fills the content query that asks for it: the class sees it and the copy draws no default" in `test/compile/back/carried/queries.test.ts`.

### KB-241 · An object written in a template is read as an unknown part (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a call given an object written in the template (`{ index: 0 }`, `{ item }`) missed its measured answer.
- **Cause:** the expression reader had no form for an object with entries.
- **Fix:** such an object is an object of its entries, each read as any expression (`toExpr` in `front/angular/names.ts`); the outlet's context reads it the same way (`outlets.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); 255 of 302 after round 8. Test: "an object written with entries is an object of its entries, each read as any expression" in `test/compile/front/angular/expressions/expression-forms.test.ts`.

### KB-242 · The framework's effect after drawing has no stand-in (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: a host its own effect hid after drawing stayed hidden.
- **Cause:** the carried framework had nothing for an effect that runs after drawing.
- **Fix:** it has one that runs then (`afterRenderEffect` in `front/angular/carry/framework.ts`).
- **Closed:** committed c27b3d8 (2026-12-05); 255 of 302 after round 8. Test: "what a class asks the framework to run as an effect after drawing runs then: a host its effect hid shows again" in `test/compile/back/carried/live-host.test.ts`.

### KB-243 · A carried class never asks its own providers, so class names from a package beside it are lost (fixed 2026-12-05)

- **Seen:** 2026-12-05, PrimeNG 22.1.6 in kitvas-lab, `kit compile primeng-bare`: the class-name helpers a class imports through the main entry of a package installed beside it were `$absent`, and its class names were lost wherever examples differed.
- **Cause:** the carry did not read that entry, and the class asked only the parents above it, never its own providers.
- **Fix:** `reach` and `declared` in `back/carried/runtime.ts` ask the class's own providers first (a class listed bare included, unless `skipSelf`; a carried file gives `type`), and `carry/carry.ts` imports such a name from the installed package.
- **Closed:** committed c27b3d8 (2026-12-05); taking the helpers as installed without the providers fix made 111 copies lose their classes; together, 47 components were fixed (255 of 302 after round 8). Material stays at 103 of 103 and 181 of 181. Tests: "a name from a package installed beside it whose manifest names its main entry, a module the carry does not read, is taken from it too" in `test/compile/front/angular/carry/carry.test.ts`; "a class that asks for a class its own providers list gets an instance of it, and one that asks past itself for a token its own providers give gets nothing" in `test/compile/back/carried/parents.test.ts`.

### KB-244 · Every kit's page base is reported missing once checks open pages over http (fixed 2026-12-06)

- **Seen:** 2026-12-06, the test folders after `74e864c`: `kit verify` failed `render` with `kitIssue.pageBase` (margin) for the tiny, npm and kitvas UI kits and for the e2e project kits (11 tests), whose sheets do set the body's margin.
- **Cause:** the check reads the rules that match the body through DevTools, which keeps a sheet's written text only for a sheet it watched load. At the page address (ADR 0138) a sheet is answered by the context's routing and cannot be fetched again, so no declaration had its text and none counted as written.
- **Fix:** `watchBase` in `src/checks/adapters/browser/playwright-base.ts` turns DevTools' view of the sheets on before the page opens (`inspect` in `playwright-browser.ts`).
- **Closed:** uncommitted (2026-12-06). Tests, red before and green after: "the tiny fixture kit is valid: it bundles, compiles and shows its example" and the four other kit tests of `test/checks/verify/real-tools.test.ts`, and the project kit tests of `test/e2e/` (verify 154 of 154, e2e 35 of 35).

### KB-245 · A directive bound to a name the template gives an element is told twice, first with nothing (fixed 2026-12-06)

- **Seen:** 2026-12-06, after round 10 (`c27b3d8`): the directive's input setter ran with nothing, then with the element, where the framework tells it once.
- **Cause:** round 10 gives an input bound to nothing, as the framework does, but the copy read the name while it drew, before the element was there. The framework binds only once it made the view's elements.
- **Fix:** what the view binds to a directive's inputs is read once the element is drawn (`directed` in `back/carried/directives.ts`), and a name the template gives an element is read there as that element (`named`; `refsIn` of `ir-walk.ts`, `back/view-fields.ts`).
- **Closed:** uncommitted (2026-12-06). Tests: "a name the template gives an element reads the element itself, the same at each drawing: the directive given it is told once" in `test/compile/back/carried/live-directives.test.ts`; the written bindings in `test/compile/back/carried/carried.test.ts` and `test/compile/front/angular/template.test.ts`.

## Known from before (in the memory file `kitvas-next-steps`)

- `nestInRoot` (review 2.7, second half).
- After the undo of a step that made the selected element, the props panel asks about the gone id: two 404 lines in the console.
- `playwright-press.test.ts` "the press pass tells what each kind of control did" went red 3 of 3 times beside a running carry sweep; green alone.
