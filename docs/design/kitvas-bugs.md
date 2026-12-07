# kitvas bugs found while using it

**Count (2026-12-07):** 28 open · 17 fixed in code, to confirm in the lab · 43 fixed, not committed · 212 fixed, confirmed and removed (in git) · 3 known from before.

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-293); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

### KB-032 · Compose: one maker per section, with no rule for a big section

- Seen 2026-11-30 (`project-management-mantine`): step 4 of `skills/compose/SKILL.md` says "one `kitvas:maker` agent per section" and nothing else, so a whole app drawn as one section (shared state, about 11 part files under `sections/<id>/`) went to one maker, 14 steps in a row. Earlier the main agent split such sections by hand (the kitvas.com compare, demo and docs pages: two or three makers on one section) while the CRM went to one maker: the choice depends on the run, not on a rule. The learn skill has the shape that works ("everything": groups, fragment paths, `kit merge`). Compose could say: when a section lists more than a few part files, the main agent decides how many makers; the first writes `data.ts` and the section file with each part's props (the contract), then two or three write the parts in parallel, each owning its files.

### KB-044 · `ds/unknown-prop` holds back HTML attributes a system's components pass to their root

- Seen in `project-management-mantine` v1 (2026-11-30): `role`, `tabIndex`, `onClick`, `draggable`, `onDragStart`, `onDragOver`, `onDrop` on `Card`, `Paper` and `Text` were 12 `fix` findings. Mantine (like MUI and antd) passes every attribute of its root element through, but L11 has the learner skip props inherited from HTML, and `usageFindings` (`src/checks/domain/page/usage.ts`, `OPEN_PROP`) opens only `aria-*`, `data-*` and `id`. A draft must wrap each such component in a plain `<div>` for drag and drop, a live region or a click. A kit could say which element a component's rest props reach (for example `rest: "div"`), and the rule could then accept that element's attributes and events.

- Seen again in `travel-booking-chakra` v1 (2026-11-30), with the Chakra kit: 12 `ds/unknown-prop` in check 1, among them `role` on `Box`, `Text`, `Stack` and `Input` (a `role="status"` line, a composed combobox and its options), `value` and `onChange` on `Textarea`, and `onBlur` and `onKeyDown` the maker routed through plain `<div>` wrappers because the kit's `Input` lacked them. `role` is not in `OPEN_PROP` (`^(?:aria-|data-)|^id$`), though it is as open as `aria-*`. Lab workaround: the learner added the props to the components.

- The worst case so far, in `investment-platform-mui` v1, check 1 (2026-11-30): 33 `fix` findings, all `"onClick" is not a prop of Button` (or IconButton, MenuItem, ListItemButton, TableRow, Chip). The `mui` kit (learned before L11 said "keep the props a control needs") lists no `onClick` on Button, and 91 of its 138 components list no event prop at all. `kit verify` passed it every time: nothing holds an interactive component without its events. Every draft on an older kit pays for it in fixes, or in wrappers. Lab workaround: the learner added the events to the kit.

### KB-045 · To consider: R-SLOP-20 against a kit whose own component is uppercase

- Seen in `project-management-mantine` v1 (2026-11-30): the maker cited R-SLOP-20 ("never uppercase or letter-spaced labels") and turned off the `text-transform` of every Mantine `Badge` with `.mantine-Badge-root { text-transform: none }`, though uppercase badges are part of Mantine's look. The rule is meant for labels a maker writes; it could say that a kit component's own type style stays.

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
- **Seen again (2026-12-07, gates r19 and r20, the second with nothing else running, 2287 s):** three files now run out of time, all on a draft's build (`kitvas build … stopped after 90050` and `120103 ms`): this one, `test/e2e/project-kits.test.ts` and `test/checks/layers/measure-layers.test.ts`, whose tests time out at 120 s. Gate r17c (2026-12-06) already timed out measure-layers. Alone, one after another, all three pass: 9/9 in 101 s, 4/4 in 173 s, 5/5 in 114 s. The rest of the gate passed (7841 of 7857), coverage 94.44 %.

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

### KB-291 · The walk keeps the 1280 px states of an example the time cut off at 390 px (open)

- **Seen:** 2026-12-06, plan 45, read in the code while the walk's time was raised (ADR 0140); not met in a measure since.
- **Cause:** in `src/checks/adapters/reference/playwright-walk.ts`, inside `inWindows` (about line 335), `if (Date.now() > until || dropped.has(example.key)) continue;` skips an example once the time is out but does not drop it. Its states from the 1280 window stay, and the 390 window has none, while the doc of the walk says an example it does not reach is not walked.
- **Wanted:** an example the time cut off in any window is dropped, as `dropExample` does for one that fails.

### KB-026 · A scroll container reads as clipped text (open)

- Seen in `ai-chat-workspace-shadcn` v1 (2026-11-30), after the app became one window with the thread in the kit's `MessageScroller`: `ui/clipped-text` ("Text in this <div> is cut off by overflow") on `MessageScroller` at 390, 768 and 1280 px, and `a11y/focus-hidden` on its viewport. A region that scrolls (`overflow: auto`, with a scroll bar and keyboard scrolling) does not cut text off; the rule should leave out an element whose content can be scrolled to. Every chat, inbox or app shell with a scrolling pane gets this review.
- Part b fixed by plan 36 (2026-12-01): `a11y/focus-hidden` leaves out a stop that is itself the scrolling pane, and still reports a stop under a sticky bar, a link in a scrolling pane included (`src/checks/domain/rules/a11y.ts`). Tests: "focus-hidden: a stop that is the scrolling pane itself is not hidden", "twin: focus-hidden still reports a stop under a sticky bar, a link in a scrolling pane included" (`test/checks/rules/a11y.test.ts`). Lab (2026-12-02): `ai-chat-workspace-shadcn` (`a11y/focus-hidden` on `MessageScrollerViewport`) is in "Gone" of `.superpowers/sdd/plan-40/measure/summary.md`.
- Part a is not fixed: plan 36 made `ui/clipped-text` leave out a box that scrolls on the axis the text overflows (`src/checks/domain/rules/ui-layout.ts`; tests "clipped-text leaves out a box that scrolls on the axis the text overflows", "clipped-text still reports overflow that hides text, also beside a scroll on the other axis" in `test/checks/rules/ui-layout.test.ts`), but the lab still shows it.
- Lab 2026-12-06: `ai-chat-workspace-shadcn`, `ui/clipped-text` still reports the scrolling message pane `sections/workspace/Thread.tsx:119` (`MessageScroller`) in the states filled, loading and error-send at 390, 768 and 1280 px, and also `Workspace.tsx:195` (the h1, at 768) and `Answer.tsx:48` (a code block title, at 390).

### KB-048 · To consider: a kit's own hover and focus colours are `fix` findings of the draft (open)

- Seen in `enterprise-crm-antd` v1 (2026-11-30): eleven `a11y/state-contrast` fixes on antd's own `Button` hover (primary hover `#4096ff` with white text, 3.0:1; link hover, 1.8:1) and on sortable table headers with focus (3.2:1). The draft sets none of these colours; fixing them means overriding the system's look, which the compose rules forbid. The finding is true, but it belongs to the kit (a kit report, or `review` with "the kit's own style") rather than to the draft's fix list.
- Plan 36 (2026-12-01) made a finding of `a11y/state-contrast` on a control inside a kit component a `review` with the kit hint, and collapsed the findings of one rule and one kit component in one visit to the first (`src/checks/domain/rules/a11y-states.ts`); tests in `test/checks/rules/a11y-states.test.ts`. The lab does not show it working.
- Lab 2026-12-06: `enterprise-crm-antd` has 13 `a11y/state-contrast` findings of severity `fix` on the kit's own buttons' hover (for example `CustomersView.tsx:85` "Import" drops to 3.0:1 under the pointer, `:151` "Open pipeline" to 1.8:1, `CustomerTable.tsx:148` to 1.7:1) and on the table headers' focus (`CustomerTable.tsx:83`, 3.2:1).
- Wanted: one review that names the kit, not a `fix` for each control.

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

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

## Fixed

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.

### KB-246 · A member the class holds nothing in is drawn as nothing where code outside the class set it (fixed 2026-12-06)

- **Seen:** 2026-12-06, round 10 whole measure: Angular Material fell from 181 to 178 of 181; three date picker examples opened their calendar on the wrong view (a header button 119.67 px wide instead of 101.27, the years' range instead of the month).
- **Cause:** a field with no first value that another class of the package fills on the instance it opens is carried, but the copy does not run that other class: the instance holds nothing there, and `carry` gave that nothing instead of what the run measured.
- **Rule:** in the framework, a field another class writes on an instance holds what that class wrote; a copy that does not run that class takes what the run measured there.
- **Fix:** `carry` in `src/compile/domain/back/carried/answers.ts` gives the measured value where the instance holds nothing (`orMeasured`).
- **Closed:** uncommitted (2026-12-06). Tests, red before and green after: "a member the class holds nothing in is drawn as the run measured it, where the run saw it set" (an object the opener writes) and "a plain value a parent writes on a member the class holds nothing in is drawn as the run measured it" in `test/compile/back/carried/set-outside.test.ts`. Lab: `kit verify angular-material-bare --only` on the three, 0 issues each.

### KB-247 · A directive bound to what a method of the view's class makes anew at each call draws again without end (fixed 2026-12-06)

- **Seen:** 2026-12-06, round 10 whole measure: seven PrimeNG components (DatePicker, Dialog, Menu, MenuItemContent, Select, TieredMenu, TreeSelect) fell to the level `read`: their copies' pages did not answer within 60 s once pressed.
- **Cause:** the fix of KB-245 reads what the view binds to a directive once the element is drawn, in its ref, where the copies no longer count as drawing. A method of the class called there (one that makes a new object at each call) asked for a drawing of its own; that drawing made the ref again, which called the method again.
- **Rule:** in the framework, reading what a template binds is part of a check of the view and starts no check of its own.
- **Fix:** `directed` in `src/compile/domain/back/carried/directives.ts` reads the bound values as the view draws (`drawing` held), as a template's read starts no check in the framework.
- **Closed:** uncommitted (2026-12-06). Tests, red before (the directive told 29946 times) and green after: "a directive bound to what a method of its view's class makes anew at each call is told once per drawing: the read is the view's, and asks for no drawing of its own" (a setter given a new object) and "a directive's signal input bound to what a method of its view's class answers the same at each call is told once, and checked once per drawing" (red before: checked without end) in `test/compile/back/carried/live-directives.test.ts`.

### KB-251 · The page's own nodes came back unscrolled after a swap (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the kept press, swapped in after the kept hover, stood at the list's top.
- **Rule:** in the page, a node that a swap puts back keeps the scroll it had.
- **Test:** `test/checks/original/live-measure.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-252 · Focus came right after the blur, so the blur's close hid the panel the focus had opened (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** a close a frame after the blur hid the panel the focus had opened, and the focus state was read closed.
- **Rule:** in the framework, a blur's own close is done before focus is given; the judge and the package run give focus once the blur has passed.
- **Test:** `test/checks/original/live-measure.test.ts`, `test/checks/reference/live-opened-walked.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-253 · A shadow at the page was cut at the panel's border box (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the page ended at the panel's border box, so the shadow below it and beside it was cut (a picture 85 x 47).
- **Rule:** in the page, a shadow is part of what an element draws; the judge's picture holds it.
- **Test:** `test/checks/original/live-measure.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-254 · What an example's code moved out of the root was missing from the measure (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the measure read the root alone, so a root whose code moved its panel to the end of the page was told to draw nothing; the count of the root's children came before the moved elements stood back, so a root the code emptied was told to be a page that rendered nothing; and the roots and moved elements were not stood once before the rest was read, so what the code moved later was missing from every state.
- **Rule:** in the framework, code may move an element out of its root; the judge stands the moved elements back first, reads them in the root, and only then judges the root empty.
- **Test:** `test/checks/original/live-measure.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-255 · An element with a box in one dimension only was never compared (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** an element with a width and no height drew "nothing", so a layout spacer was never compared.
- **Rule:** in the page, an element with a box in one dimension is walked, though it has no picture.
- **Test:** `test/checks/original/live-measure.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-256 · A fixed root with nothing in flow was told to draw nothing (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** a fixed root with nothing in flow was stood in the page, and its height came from an auto-height parent, so it had no area.
- **Rule:** in the page, a fixed root keeps its fixed place and its own area.
- **Test:** `test/checks/original/live-measure.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-257 · A part fed by a service that draws a component stayed empty (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** nothing called the service, so the note stood empty and its original drew nothing; a service marked only by its trigger's example left the bubble at rest; and only a service that draws a component was read.
- **Rule:** in the framework, a service that draws a component is called by the run, and the part it feeds is drawn.
- **Test:** `test/checks/reference/live-fed-by-service.test.ts`, `test/compile/back/mount-opened-by-code.test.ts`, `test/compile/front/angular/opened-by-code.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-258 · A part out of flow in a parent that draws no area was compared in an empty frame (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the part stood in an empty parent that drew no area, so it had none either and nothing of it was compared; the copy stood in its parent with nothing beside it, where the original held the parent's name; and the record kept only `whole`, so the compiler never heard the run stood the example as its mount's `held` gives it.
- **Rule:** in the framework, a part out of flow in a parent that draws no area is stood again behind the parent's name, as the parent's own example holds it, and the run and the record say so; a part that stands for a column has no such stand.
- **Test:** `test/checks/reference/live-filled.test.ts`, `test/compile/back/mount/stand-filled.test.ts`, `test/kit/compile/reference.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-259 · A method that takes an event was called with no argument and threw (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the run called a method marked with the event with no argument, so it threw reading the event, or compared the event with a threshold, drew nothing, and the example was refused; and only a method named like the open state that takes no argument, or only a method's answer that holds the component, opened one.
- **Rule:** in the framework, a method that takes an event is given one made on the component (a number where the method compares it with a threshold), and any method that opens a component counts, whatever its parameters.
- **Test:** `test/checks/reference/live-opened-by-event.test.ts`, `test/compile/front/angular/stand/opened-by-event.test.ts`, `test/compile/back/mount-opened-by-code.test.ts`, `test/compile/front/angular/opened-by-code.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-260 · The walk read a root its opening drew again, and kept a rest of its own (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** each read of the walk looked the root or the part up again, in its example only, or by its class, after the walk had stood it at the end of the page: the read took a tip the pointer drew, the part's own element, or the holder's focusable panel for the root, and kept it as a rest of its own in each window; and an opened example whose code closed it during the walk was read there closed.
- **Rule:** in the package run, the walk reads the element its opening drew where the walk stood it; an opened example its own code closes during the walk is left unwalked, and its original is what opening drew.
- **Test:** `test/checks/reference/live-opened-by-event.test.ts`, `test/checks/reference/live-opened-walked.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-261 · A component drawn open at mount that a call fills kept only what the call drew (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** only the elements new since the call were kept, so the original was the bare icon; and a call that drew no new element was refused with "opening it drew nothing".
- **Rule:** in the package run, an example drawn open at mount and filled by a call is its whole moved-out panel, and a call that changes text only is not a refusal.
- **Test:** `test/checks/reference/live-opened-drawn.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-262 · A part in a parent that takes no area was read alone (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the run read the part alone, so its original was the part in the viewport, where its copy has a parent.
- **Rule:** in the package run, a part in a parent that takes no area, with nothing moved out, is held whole in that parent.
- **Test:** `test/checks/reference/live-run-page.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-263 · A style a class adds for one instance was gone when the example was mounted anew (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the run read the sheets last, and the instance mounted anew in the narrow window had removed the sheet of the one it replaced.
- **Rule:** in the package run, a style a class adds for one instance and removes with it is kept when the example is mounted anew.
- **Test:** `test/checks/reference/live-run-page.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-264 · An example opened by a call was opened with its opener far down the page (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the opener stood far down the run's page, so a panel placed by the room under its opener flipped, as it does not on the judge's page.
- **Rule:** in the package run, an example opened by a call is opened with its opener in view.
- **Test:** `test/checks/reference/live-run-page.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-265 · The package run's page lacked the router, took a sheet of no text, and left out the project's calls and written sheets (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the run bundled the framework's four packages only, so a class that reads the router threw that it has no provider; the page was handed a style of no text and refused it, and the run stopped; the script held nothing of the project's calls; and the answer's shape had no field for the sheets the package's code wrote, so the whole answer was refused.
- **Rule:** in the package run, the router is bundled when the project holds it, a sheet of no text is not handed to the page, the project's calls stand in the script, and the sheets the package's own code wrote come back in page order.
- **Test:** `test/checks/reference/reference-run.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-266 · A directive's events, host bindings and host directives were left out of the copy (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the copy kept only the element's own events, so the directive's output reached no one; the directive's host bindings of its classes were left out, so the element held only its own class; and the declaration's host directives were not read, so the class asked for one it stands on and was given one made nowhere.
- **Rule:** in the framework, a directive's outputs, host bindings and host directives are part of the element it stands on, and a class a host gave at the first drawing leaves once the host gives it no more.
- **Test:** `test/compile/back/carried/live-directives.test.ts`, `test/compile/front/angular/carry/carry.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-267 · A plain attribute named for a directive's input stayed on the element alone (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** only a bound input reached a directive, so the directive kept its own default; and the framework's query for one part was not carried, so the member it made was lost and the host's classes called it and threw.
- **Rule:** in the framework, a plain attribute named for a directive's input gives the directive that value, and a query for one part is carried.
- **Test:** `test/compile/back/carried/live-directives.test.ts`, `test/compile/front/angular/template.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-268 · A part on a template a copy keeps was drawn nowhere (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the copy dropped what it was given, no class could take the template it stands on, and no part's class was given the template its view query names, so the panes drew nothing and the caption stood where it was written; a content query saw only what a slot of the view drew; every content query the view reads held a fixed empty list; and the carried file named no list input and no member for the template of its own view.
- **Rule:** in the framework, a part on a template is drawn where an outlet is given that part or its template and nowhere else; a content query is answered by its class; the carried file names the list input and the member a class needs for them.
- **Test:** `test/compile/back/carried/live-drawn-templates.test.ts`, `test/compile/back/carried/queries/live-content.test.ts`, `test/compile/front/angular/stand/drawn-templates.test.ts`, `test/compile/front/angular/carry/carried-file.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-269 · A template given as a prop, in a condition or inside a nested component was dropped (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the template given as a prop never reached the class's query, so the copy drew the default beside it; a named template a view writes inside a nested component's element was dropped, so the nested copy drew its default; and a given template in a condition was dropped, so the part got no `content`.
- **Rule:** in the framework, a template given to a part by a prop, in a condition or inside a nested component reaches the part's query.
- **Test:** `test/compile/back/carried/queries/queries.test.ts`, `test/compile/back/view/given-template-in-condition.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-270 · An effect ran once and never saw a later input (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** an effect ran only once, so a panel's effect never saw its input turn true and a mark kept its first value; a directive's effects ran once too, made on the element as the copy first drew it, and never saw the attributes its host's class set or a new input. With no cap the effect would run again without end.
- **Rule:** in the framework, an effect runs again when what it reads changes, for a class and for a directive, with a cap against a loop.
- **Test:** `test/compile/back/carried/live-effects.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-271 · A class's first effects and the measured value came in the wrong order (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** a class's first effects ran after its parts' start hooks, so an effect put a new record or list in place of the one its parts had written into or joined, and the parts drawn again later read nothing back; and the measured value came after the class's answers, so a panel or drawer stayed shut inside its parent.
- **Rule:** in the framework, a class's first effects run before its parts' start hooks, and the class's own answers come after the measured value.
- **Test:** `test/compile/back/carried/live-effects.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-272 · A class that asked for the framework's differs, platform id or security contexts lost the field (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the framework's differs, platform id and contexts of security were not carried: a later read of the differ threw, a check of the browser platform failed so the work done only in a browser never ran, and a table built from the contexts was a lost value, so a directive's effect threw and the host held no section.
- **Rule:** in the framework, the differs, the platform id and the contexts of security a class asks for are carried with it.
- **Test:** `test/compile/front/angular/carry/framework.test.ts`, `test/compile/back/carried/live-effects.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-273 · An added style stood after the static sheet and won over it (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the head took the added rules (and an appended style) after the static sheet, so the added rules' own order won, not the static sheet's.
- **Rule:** in the framework, the static sheet of a component stands in the head after the styles its classes add.
- **Test:** `test/compile/back/carried/live-page-styles.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-274 · A bare `this`, a pipe, an array and an object with spreads in a template were read as unknown (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** a bare `this`, a pipe, an array literal (with a spread item) and an object written with entries or spreads were not read: each was an unknown part, listed open, so the method was given nothing, the text was an unknown part, the style bound as one was nothing, and the copy drew nothing; a bound inner markup was drawn as a property React ignores; and the framework's platform check was not carried.
- **Rule:** in the framework, a template's expression may be `this`, a pipe, an array, or an object with spreads in the order written, and each is read as any expression.
- **Test:** `test/compile/back/carried/live-this-pipes.test.ts`, `test/compile/front/angular/expressions/arrays-this-pipes.test.ts`, `test/compile/front/angular/expressions/expression-forms.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-275 · A view or content query declared as a signal was given the handle or list itself, and an effect on it ran once (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the runtime gave a signal query (first or list, of the view or of the content) the element's handle or the list itself, so the class's code, which calls it, threw and wrote nothing; and a signal list query was filled in place with no change an effect could see, so an effect that reads it ran once, before the parts started, and kept that.
- **Rule:** in the framework, a query declared as a signal is read by calling it, and an effect that reads it runs again once the parts it names are drawn or started.
- **Test:** `test/compile/back/carried/queries/live-signal-queries.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-276 · A component that draws only a template given by name was run with no template (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the example gave no template, so the run drew an empty pane or three empty stops; a stand named no template, so what stood in the grid was never drawn; a mark stood as the grid's content or children, which the grid does not draw; and a stand named one part only, so nothing gave the button its row.
- **Rule:** in the framework, a component that draws a template given by name is given one, with its text, in the run and in the copy, once for each item it is drawn for.
- **Test:** `test/compile/back/examples-named-template.test.ts`, `test/compile/front/angular/stand/named.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-277 · A template drawn in a table's head or body held bare text, and one stood on its own template without end (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the template held bare text, but a table's head or body holds rows only, so HTML moved the text out of the table; a mark stood bare on the template the sheet draws in its table put a div in a table; and a stand on the template that holds it drew that template without end; and its input stood alone, where nothing gives what it takes from the sheet.
- **Rule:** in the framework, a template drawn in a table's head or body is given as a row, and a stand never stands on the template that holds it.
- **Test:** `test/compile/back/examples-named-template.test.ts`, `test/compile/front/angular/stand/named.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-278 · A template drawn in place of content of the component's own was given too (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** every template drawn by name was given, so the filler text stood in place of a field's own meter or a prompt's own question.
- **Rule:** in the framework, a template drawn in place of content of the component's own, in the first branch of a condition or in the last branch of one whose first draws content, is not given.
- **Test:** `test/compile/back/examples-named-template.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-279 · A stand named no service, injection, form control or required input, so the framework threw (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** a stand named no service, so the package found no provider; the run gave a class that takes no injection one; the run stood a part bare where nothing gives the form control; and a required input or text had no value, so the framework threw as the class read it.
- **Rule:** in the framework, a stand gives a class what it asks for (a provider, a form control, a value for each required input) and gives nothing to a class that takes no injection.
- **Test:** `test/compile/front/angular/stand/named.test.ts`, `test/compile/front/angular/stand/stand-needed.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-280 · A part held in a view that draws a named template was held bare (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the part was held in a bare view, so the view's own example drew its head from the template given and the part's drew its tables empty; and the copy of a part the run held within its view stood alone, so it drew nothing where it stood.
- **Rule:** in the package run, a part held in a view that draws a named template is held with that template and those inputs, and its copy stands within that view as the run held it.
- **Test:** `test/compile/back/mount/within-named.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-281 · A bound value that holds nothing, or NaN, was left out (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** a bound value that holds nothing was left out, so a field showed no placeholder where the package's shows "undefined", a link had no target, and the host took no focus; and a number that is not one was written as it came, so React refused NaN for the tab order and the copy drew nothing.
- **Rule:** in the framework, a bound value that holds nothing is written as the element turns it, and a numeric property bound to NaN holds the property default.
- **Test:** `test/compile/back/view/live-bound-nothing.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-282 · An element's entering and leaving classes were left open (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the entering and leaving bindings were an open property, which kept the pane from done: an element never held its entering classes, and one removed with leaving classes went at once.
- **Rule:** in the framework, the classes an element takes as it enters and as it leaves are its motion: it holds them until its animation ends.
- **Test:** `test/compile/back/view/live-motion.test.ts`, `test/compile/front/angular/template-forms.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-283 · A class, a package's modules and a class looked up in them were read as values (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** such a class was read as a value, so neither copy carried a member; a package was read as one whose modules the carry reads, so each name taken from it was `$absent` and the member that used it was not carried; and the class was looked for in the package's own modules, so a path was `$absent` and the copy drew none.
- **Rule:** in the framework, a class is carried as a class, and a name is looked for where the package's own modules hold it.
- **Test:** `test/compile/front/angular/carry/carry.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-284 · Carried code kept its own dynamic import of a package the page cannot resolve (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the carried code kept its own dynamic import by name; the page could not resolve the name, the code logged the failure, and the example was refused with that error.
- **Rule:** in the framework, a package a carried class loads by name is resolved as the package's own code resolves it, not left to the page.
- **Test:** `test/compile/front/angular/carry/carry.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-285 · A template drawn through an outlet with a context, or a container's outlet, was drawn once or left open (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** such a template was drawn in place once (only the top node), an outlet inside it stood open, only the bound form of a list was read, an object or a computed field written in a context was not read, and a container with any other binding or any attribute was left unread, as was a component outlet named nowhere or a template handed on with no bound input.
- **Rule:** in the framework, an outlet is read whatever its context holds and whatever else its container binds, and a template it names is handed on with what it is given.
- **Test:** `test/compile/front/angular/context-outlet.test.ts`, `test/compile/front/angular/outlet-containers.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-286 · A component an effect shows was not counted as shown (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the stand counted only the inputs an effect read itself, only a component's own effect, only a state the template tests, and only an effect run at once, so an effect run after drawing, or one that hides or shows a host, left nothing that showed the component.
- **Rule:** in the framework, an input that an effect (its own, a directive's, run at once or after drawing) reads to show or hide the host counts as what shows the component.
- **Test:** `test/compile/front/angular/stand/shows-computed.test.ts`, `test/compile/front/angular/stand/shows.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-287 · A directive on a template was given the template's tag (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the template's tag was taken as the host's, but the framework's template is never an element of the page, so the directive on it has no tag of its own.
- **Rule:** in the framework, a directive on a template has no tag of its own; its copy draws what the run draws.
- **Test:** `test/compile/front/angular/stand/stand-opened.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-288 · The templates of a column's cells were dropped from the view (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of the lab's compiled kits.
- **Cause:** the view dropped the templates of a column's container, so a copy that stands for the column had no cell to draw in the rows.
- **Rule:** in the framework, a column's container keeps the templates of its cells, and a part that holds the column draws each cell when asked for it by its definition.
- **Test:** `test/compile/front/angular/stand/stand-rows.test.ts`, `test/compile/front/angular/template-forms.test.ts`
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-289 · The test run stalled after a test timed out (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the gate.
- **Cause:** the build tool runs one service for each process, so a test that timed out closed its build tools late and stopped the build of the next test.
- **Rule:** a test file makes its build tools once and closes them after its last test, and the test scripts end the run when the tests end (`--test-force-exit`).
- **Test:** `test/checks/layers/measure-layers.test.ts`, `test/render/build-catalog.test.ts`; `package.json` (the test scripts)
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-290 · The package run's walk had too little time for a big package (fixed 2026-12-07)

- **Seen:** 2026-12-06, plan 45, the whole measure of a package of 431 examples.
- **Cause:** the walk had 300 s in total, while the at-rest windows of a 431-example package take about 300 s alone, so no opened example was walked and the 390 px window's tail was read at rest only.
- **Rule:** in the package run, the walk has time for each example in each window the judge reads (5 s each, `WALK_SHARE_MS` × examples × windows in `src/checks/app/reference-run.ts`), so the time grows with the package. ADR 0140.
- **Test:** `test/checks/reference/reference-run.test.ts`, "five seconds for each example in each window"
- **Fixed in:** commits a669fd0..5c9df1f (feat/beta-fixes)

### KB-292 · A compiled kit whose theme leaves the font to the app drew every page in the browser's serif (fixed 2026-12-07)

- **Seen:** 2026-12-07, plan 45, the whole verify of the lab's compiled PrimeNG kit: all 302 components matched, but the kit failed `render` (`kitIssue.pageBase` with the font missing, `kitIssue.fontMissing` for the family `inherit`). It had since r13.
- **Cause:** the theme declares its family property as `inherit`. The base read the keyword as a font's name, made a font token of it and pointed the page's font at it, so the page kept the browser's default font. With that fixed, the base rebuilt by a compile drew the copies on the system's fonts. The run had drawn the originals before the base existed, in the browser's font, so Password differed by 11 px in width.
- **Rule:** in the kit's base, a CSS-wide keyword names no font, and a theme that names no family gives the page the system's fonts; a theme with a family keeps it. A compile that takes its base from the run runs the package again on the page that base gives (ADR 0142).
- **Test:** `test/kit/base/theme-tokens.test.ts`, `test/kit/compile/compile-written.test.ts`
- **Fixed in:** not committed yet.

## Known from before (in the memory file `kitvas-next-steps`)

- `nestInRoot` (review 2.7, second half).
- After the undo of a step that made the selected element, the props panel asks about the gone id: two 404 lines in the console.
- `playwright-press.test.ts` "the press pass tells what each kind of control did" went red 3 of 3 times beside a running carry sweep; green alone.
