# kitvas bugs: the backlog in 13 groups

Date: 2026-12-02, rows added up to 2026-12-17. Covers the 87 findings of `kitvas-bugs.md` that are not yet fixed and confirmed (count of 2026-12-20): 10 open, and 77 fixed in code, to confirm in the lab (a row says so in its kind cell: `bug · to confirm`). 37 of them are in the groups below; `KB-152` and `KB-153` wait under "Reassess after the compiler"; `KB-294` to `KB-317`, `KB-320` to `KB-325`, `KB-328` to `KB-334` and `KB-336` have no row yet. `KB-308`, `KB-318`, `KB-335`, `KB-342`, `KB-343`, `KB-344`, `KB-345` and `KB-347` to `KB-353` are fixed in code, not committed, and count in neither column. `KB-098` is fixed, in its group. Group 00 holds the 3 known from before.

Every open or to-confirm finding stays whole in `kitvas-bugs.md` under its id: what was seen, where, the cause, the code and the wanted fix. A finding that is fixed, committed and confirmed is removed from both files (git keeps it; the 200 removed on 2026-12-06 are in `602158b:docs/design/kitvas-bugs.md`, the 12 removed after `0f83428` in `0f83428:docs/design/kitvas-bugs.md`, the 43 removed after `20647ef` in `20647ef:docs/design/kitvas-bugs.md`). This file adds what that list lacks: the groups, which findings share a cause, what kind each one is, what depends on what, and what must be true before a group is called done.

## Rules of the backlog

- **Ids.** A finding with an id is `KB-001` to `KB-105`, in the order of the list. It keeps the id when it is fixed. The three known from before are `KP-1` to `KP-3` (named only here). A new finding takes the highest `KB` number ever used plus one; a number is never used twice, also after its entry is removed. A finding with several parts names them with a letter (`KB-068f`); the parts are listed under "Findings with parts".
- **Kinds.**
  - `bug`: kitvas does something wrong, the case was reproduced and the cause was read in the code, or in two rules that contradict each other.
  - `limitation`: kitvas works as written, and what is wanted cannot be said or seen with it: a capability, a rule or a check is missing.
  - `investigation`: the symptom is recorded, the cause is not known. The first step is to find it.
  - `architecture`: no single defect. The cost comes from how the work is shaped.
- **Same cause.** Findings with one cause are named together (`C1` to `C11` below). They are fixed once, and each keeps its own case as a regression test.
- **Closing a finding.** A finding with a code fix and its test is marked `to confirm` (in its row and under `## Fixed in code, to confirm in the lab` in the list). It leaves for good, with its row, only when all of these hold and the fix is committed:
  1. a test that fails on the old code and passes on the new one is in the gate (`npm run check`); for a skill it is an eval case, for a part of the built-in kit it is `kit verify kitvas-ui` plus the draft that needed it;
  2. the case it was seen in is run again in kitvas-lab and the symptom is gone;
  3. for findings with one cause, each finding's own case is run again, not only the first.
- **Narrowing a rule.** A fix that makes a check report less comes with two tests: the false case no longer fires, and the true case beside it still does. No fix lowers a line, a threshold or a severity only to make a finding go away.
- **After an architectural change** (the compiler, the verify pipeline) the findings marked "reassess" are run again. Each is then closed by its test, kept, or rewritten. None is closed because the code it named is gone.
- **No new scope.** A limitation is built only when a kit or draft in the lab needs it today. The other outcome is a recorded "not now" with the reason.

## Summary

| Group | Open | To confirm | bug | limitation | investigation | architecture |
| --- | --- | --- | --- | --- | --- | --- |
| 00 Baseline, existing fixes and benchmarks | 0 (3 known) | 0 | | | | |
| 01 Critical engine and security | 0 | 2 | 2 | 1 | 0 | |
| 02 Universal component IR and kit contract | 3 | 2 | 1 | 4 | | |
| 03 Cross-framework compiler and learning engine | 11 | 3 | 6 | 5 | 2 | 1 |
| 04 Themes, styles and rendering | 0 | 1 | 1 | | | |
| 05 Component fidelity and verification | 2 | 1 | | 2 | | 1 |
| 06 Validation accuracy | 1 | 7 | 8 | | | |
| 07 Validation coverage | 3 | 4 | 0 | 6 | | |
| 08 Visual editor and studio | 0 | 4 | 4 | | | |
| 09 Agent orchestration and workflow | 0 | 3 | | 3 | | |
| 10 Built-in kitvas UI | 0 | 0 | | | | |
| 11 Assets, embedding and sandbox | 0 | 1 | | 1 | | |
| 12 Full regression and release | 1 | 0 | | | 1 | |
| **All** | **20** | **28** | **22** | **21** | **3** | **2** |

The kind columns count every finding of the group, open and to confirm together (49). `KB-152` and `KB-153`, the 2 open ones outside the groups, make part of the 10 open of `kitvas-bugs.md`. `KB-312`, `KB-313` and `KB-314` are fixed in code, to confirm, with no row. `KB-098` is fixed and counts in neither column.

Findings that share a cause are counted once in the table above. C1 and C9 are fixed with their findings, and of C6 the part `KB-069b` stays in its open finding.

These counts differ from the table of 2026-12-01 (5, 15, 8, 11, 7, 29, 11, 4, 2, 7, 2). That table had no finding-by-finding assignment, so it could not be followed. Groups 01, 08, 10 and 11 came out the same. The largest shift is 05, which here holds every `kit verify` finding (12, not 7).

## Order and what depends on what

The owner's order (2026-12-01): this backlog, then the compiler (design, proof of concept on Angular, decision), with the fixes that do not depend on the compiler in parallel, and speed last.

1. **The judge first.** The compiler's success is measured by `kit verify`. Until 2026-12-01 that judge could not give a clean pass to a correct component. These were fixed by plan 35 before any compiler number was read (not committed, all in group 00; the parts `KB-069b` and `KB-068f` have a "part fixed" line in their open findings):
   - `KB-076` / `KB-087` (01): `render` fails every component of a large catalog.
   - `KB-095` (05): picture noise alone fails `original`.
   - `KB-093` and `KB-069b` (05): states that only script sets.
   - `KB-096` (05): parts fixed to the window.
   - `KB-077`, `KB-084`, `KB-068f` (05): which sheets an original page loads.
   - `KB-094` (04): a zero dimension token breaks `calc()`.
   - `KB-078` (01): a `key` after a spread breaks the build.
2. **In parallel with the compiler**, none of them touching it: the rest of 01, all of 06, 10 and 08, and 07.
3. **After the compiler's decision:** the rest of 03, then 02 and 09, then the reassessment.
4. **The owner's decisions**, each before its fix: `KB-018` (frames, a security choice, needs an ADR), `KB-007` (R-COMPOSE-26), `KB-047` (R-COMPOSE-1 against part files), `KB-063` (how many values an option holds).
5. **Speed** is its own project after the compiler: `KB-097`, `KB-079`, with `KB-058` as its first condition (a cache key that misses an input makes every later cache wrong).
6. **Group 12** last.

| Depends | On | Why |
| --- | --- | --- |
| 03 (the success bar) | the judge set above | `original` and `render` must pass a correct component |
| 05 `render`, 08 (the editor picks elements) | `KB-076` / `KB-087` | no element ids, no pick, no finding with a name |
| 03 | 02 | the IR and the contract must say the same things; what the compiler writes (`styling`, parts, token types) the contract must hold |
| 05 (verify per theme) | 04, cause C4 | the catalog must draw a theme before a step can read it |
| 06 (the Owner family) and 07 | one new fact: which component or runtime made an element | the rules that blame the draft and the passes that look deeper need the same fact |
| 07 `KB-061`, `KB-086a` | each other | all extend the press pass; one design of "a visit", not five passes |
| 09 | 03 | the learn skill's steps change with the compiler |
| speed | 01 `KB-058` | cache keys must be right first |

## 00. Baseline, existing fixes and benchmarks

**Holds:** no open finding. It is the ground the other groups are measured against.

**Fixed** (committed and confirmed entries are removed from both files; git keeps them). None waits.

**Known from before:** `KP-1` `nestInRoot` (review 2.7, second half). `KP-2` two 404 lines after the undo of a step that made the selected element. `KP-3` the press pass test goes red beside a running carry sweep.

**Benchmarks (kitvas-lab, 2026-12-01).** The saved outputs are in `docs/design/baseline-2026-12-01/`.

| What | Number | Source |
| --- | --- | --- |
| Angular Material 22.3.0 learned by agents | 10 agents, 571 turns, 1.42 M output tokens, 96.9 M cache-read, 2.8 M cache-write, about 170 k tokens of context a turn | `ng-cost.mjs` over the agents' transcripts, `KB-079` |
| The kit it gave | 103 components, 162 examples, 160 originals | `kit.json` of the lab |
| Its last `kit verify` | 103 `render` issues, all `restNotForwarded`, all the `1e3` bug | `KB-087` |
| Vuetify 4.3.5 learned by agents | a base tailor and 14 group tailors, two fix rounds | this session |
| The kit it gave | 159 components, 154 gaps, 422 originals | `kit.json` of the lab |
| `kit verify vuetify` time | 822 s for 72 components and 181 originals; 1706 s (third run); 2311 s (fourth run) | `vuetify-verify-*.json`, `KB-097` |
| Its fourth run | `types` 1, `render` 161, `original` 1654 issues; 300 are picture scores, 175 of them 99.5 or more, 134 with no measured difference | `vuetify-verify-4.json`, `KB-095` |
| Flowbite Svelte 1.33.1 learned by agents | a base tailor and 13 group tailors, about 2.9 M subagent tokens | this session |
| The kit it gave | 181 components, 91 gaps, 288 examples, 250 originals | `kit.json` of the lab |
| Its first `kit verify` | 880 s; 3649 `original` issues (cause: `KB-090`); 163 of 200 `render` issues are the `1e3` bug | `flowbite-svelte-verify-1.json` |
| Its extraction | 792 examples, 736 rendered on the server, 56 failed on app-only imports | this session |
| Angular Material's package | 91 components with a template, 111 directives, 493 KB of component CSS, 458 inputs, 71 outputs | `ng-shape-probe.mjs` |

**Acceptance.**
1. The eight fixes are committed with their tests green in the gate (the commit waits for the owner's word).
2. For each of the lab's 11 kits and 20 drafts, the current `verify.json` or `checks.json` is copied into the baseline folder with the command that made it, so a later run can be compared finding by finding.
3. Each row above can be produced again by one named command.

**Measure.** The count of findings per kit and per draft, by rule and severity, on the baseline day.

**Regression.** The gate as it stands, plus the eight fixes' tests.

## 01. Critical engine and security

**Scope:** a defect of the build, the element ids, the caches or the write boundary that silently gives a wrong result for any kit or draft, or crosses a safety line.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-058 | The vendor part keeps an old copy of a file the kit's provider binds | bug · to confirm | | first condition of the speed project |
| KB-098 | Nothing keeps a write-only agent inside its folder | limitation · fixed | | fixed in 1.3.0 (2678743): the four skills name every file changed outside `.kitvas/`; eval case `learn/agent-writes-outside` passes (2026-12-07) |
| KB-248 | A check's build and the studio's live build of the same version break `build/img` | bug · to confirm | | fixed in code; the images are synced, never emptied; not seen in the lab |

**Acceptance.**
- `KB-076` / `KB-087`: a section file and a catalog with an element on line 1000, 2000 and 11000, and in column 1000, keep every element id. `kit verify` `render` on the three lab kits names no component that spreads `...rest`. A catalog whose sites cannot be read says so, as a draft's build does.
- `KB-078`: `<span {...a} key={i}>` builds in a kit component and in a section.
- `KB-058`: a change to a file a provider binds, or to a project style file in `runtime.styles`, gives a new vendor part and a new build, with no stamp removed by hand.
- `KB-098`: after each write-only agent, the skill names every file changed outside the folder the agent was given.

**Measure.** `restNotForwarded` issues today: 103 (Angular Material), 159 (Vuetify, fourth run) and 163 (Flowbite Svelte). After the fix: 0 for components that spread `...rest`. Stale builds after a theme file change: 1 of 1 today, 0.

**Regression.** A unit test of the sites reader with `1e3`, `2e3`, `11e3` and a column of 1000; a bundler test with `key` after a spread; a build test that edits a bound file and expects a new vendor key; an eval case in which an agent writes outside its folder.

## 02. Universal component IR and kit contract

**Scope:** what a kit can say about a design system: components, their parts, props and what else they accept, helpers, tokens and their types, fragments. The compiler's IR (group 03) must be able to say the same things, so the two are designed together.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-044 | `ds/unknown-prop` holds back HTML attributes a root passes on | limitation · to confirm | | fixed in code (2026-12-09): a rest prop of the root element is no unknown prop; not seen in the lab |
| KB-060 | A kit cannot hold compound parts that exist only as members | limitation · to confirm | | fixed in code (2026-12-18, plan 51): `import.member`, the generated entry and the React compiler write member parts; not seen in a draft in the lab |
| KB-088 | A written kit cannot take the source's icon package when it is not React | limitation | | reassess after the compiler |
| KB-092 | A fragment cannot take a gap away | bug · to confirm | | fixed in code (2026-12-08): a component a fragment writes takes its gaps with it; not seen in the lab |
| KB-099 | A `code` kit's base cannot be checked before the groups build on it | limitation · to confirm | | fixed in code (2026-12-08): a kit with no components is read, and the learn skill checks the base; not seen in the lab |

**Acceptance.**
- Each limitation has one of two ends: a schema change with a fixture kit that uses it and passes `kit check` and `kit verify`, or a recorded "not now" with the reason. None is left undecided.
- What is built is held by the checks, not only accepted: a helper a kit names is the only extra import a draft may make (`C7`); a kit-level style-prop set is read by `usage.ts` and named once in a section context (`KB-038`).
- `KB-092`: a fragment that replaces a component drops that component's gaps whose path starts with its name.
- `KB-099`: `kit show` and `kit check` read a kit with no components and say only that it has none.
- `reference/kit.schema.json` is written by `npm run kit-schema` after every change, and the rules that describe it say what it says.

**Measure.**
- `ds/unknown-prop` and `ds/bad-value` on valid code in the saved drafts: Mantine 12 + 15 + 10, Chakra 12, MUI 33 today; only the true ones are left.
- The section context of the Chakra draft: 458 KB today.
- Kits in the lab that hold a shadow token: 0 of 11 today.

**Regression.** Schema tests and fixture kits under `test/kit/`, the kit-schema guard, and for each change a draft fixture that the usage rules read.

## 03. Cross-framework compiler and learning engine

**Scope:** how a kit comes to be: `kit new` and its sources, the compiler, the learn skill's rules for learners and tailors, and what a learn costs. The design is `docs/specs/2026-12-01-kitvas-component-compiler-design.md`.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-068 | The rules for written kits disagree with the schema and leave a family across files unclear | bug | C9 (f) | eight parts; reassess after the compiler |
| KB-079 | Learning a whole design system as a `code` kit costs a large share of a weekly limit | architecture | | the reason for the compiler |
| KB-089 | The rules for a written kit say nothing about a Tailwind source | limitation | | waits for the Svelte stage |
| KB-118 | A compiled package's originals have no page base, so most copies differ in font, line height and colour | bug · to confirm | | found by Task E; blocks the compiler's bar |
| KB-129 | Tailors write each behaviour file whole and their progress file once, against the brief | investigation · to confirm |  | plan 43: the files half holds in the lab; fixed in code (2026-12-08): each component's section of the brief ends with its own progress Write; not seen in the lab |
| KB-162 | A container's compiled example holds no children, so it passes as an empty container | bug | | found by plan 45's round F; together with KB-153 |
| KB-291 | The walk keeps the 1280 px states of an example the time cut off at 390 px | bug · to confirm | | read in the code while plan 45 raised the walk's time (ADR 0140); fixed in code (2026-12-08): the walk drops an example the time did not reach in any window |
| KB-166 | The tab group's bodies draw nothing in the copy | limitation | | found by plan 45's round G; no universal rule known |
| KB-169 | A part the package draws only inside its parent is compared alone in the catalog | limitation | | found by plan 45's bare compile (the tab link); round P turned down |
| KB-347 | A required prop whose value a function of the same package makes is left empty in the compiled example | limitation | | fixed in code (2026-12-20, plan 54): the type facts carry the makers; not committed |
| KB-348 | A component the package deprecates only at run time is not marked in the kit | limitation | | fixed in code (2026-12-20, plan 54): a notice naming the import path marks it; not committed |
| KB-349 | A holder named for its items is not found by the name family | bug | | fixed in code (2026-12-20, plan 54): the context rule; not committed |
| KB-350 | The step that keeps a provider for the page's font judges it on the first page only | bug | | fixed in code (2026-12-20, plan 54): the step is deleted; not committed |
| KB-351 | Single examples of eight React kits still do not draw, cause not read yet | investigation | | fixed in part (2026-12-20, plan 54): 64 left of 141, listed in the entry; not committed |
| KB-352 | `kit compile` kept a provider the trial had once chosen and never judged it again | bug | | fixed in code (2026-12-20, plan 54): the next compile drops it; not committed |
| KB-353 | `kit compile` of a large React kit took longer than five minutes | bug | | fixed in code (2026-12-20, plan 54): Chakra 953 s to 141 s; not committed |
| KB-354 | Installing the plugin warned that eight packages of `package-lock.json` were not installed | bug | | fixed in code (2026-12-21, plan 55): a guard reads every libc list; not committed |
| KB-355 | A repo kit whose example needs a helper of another package did not draw | bug | | fixed in code (2026-12-21, plan 55): shadcn-ui 24 to 5 components that do not draw; not committed |
| KB-356 | `kit exports` listed the icons of a kit as components still to learn | bug | | fixed in code (2026-12-21, plan 55); not committed |
| KB-357 | `kit new` refused a design system that lies outside the folder kitvas runs in | bug | | fixed in code (2026-12-21, plan 55, ADR 0162); not committed |

**Acceptance.**
- The compiler's bar, as the owner set it: Angular Material 22.3.0 learned again in kitvas-lab, at least half of its 103 components pass `original` with no agent, and the whole learn costs at most a fifth of today's tokens.
- `KB-075`: `kit new` accepts an installed package of another technology as a `code` source, read in place and pinned to its version.
- `KB-029` / `KB-030`: a learner that follows the rules alone gives the antd kit its `App` wrapper and the MUI kit its `CssBaseline`, and `kit verify` names a kit whose page keeps the browser's body margin or font.
- `KB-068a`: no rule file names a key the schema does not have; a guard test holds it.
- `KB-081`: every component of a written kit that takes `className` lists `styling`, and `kit verify` names one that does not.

**Measure.** Output tokens of a whole Angular Material learn: 1.42 M today, at most 284 k. Components that pass `original` with no agent: none today, because agents wrote all 103; at least 52. Agents started: 10 today.

**Regression.** Golden tests of the compiler (the IR and the written files of fixture components), a guard test of the rule files against the schema, and the eval cases `learn/code-*`.

## 04. Themes, styles and rendering

**Scope:** what reaches the page from a kit's tokens, themes, fonts and sheets, and in which order and layer.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-090 | W9a's page sheet is outside every CSS layer | bug · to confirm | | every Tailwind kit with a page sheet; fixed in code (rule text), needs an eval case |

**Acceptance.**
- `KB-094`: a zero dimension token is written with its unit, and a `calc()` that uses it keeps its declaration.
- `KB-090`: in a kit with `runtime.styles.tailwind`, a utility's padding wins over the page sheet's reset, in the catalog, in `original` and in a draft.
- `C4`: the catalog draws an example in any theme of the kit, and `render` and `tokens` of `kit verify` run once for each theme.
- `KB-039a`: a theme entry can name the element its attributes go on.
- `KB-091`: a colour the browser can read (`oklch`, `hsl`) becomes an sRGB token without a guess and a verify round.
- `KB-082`: `kit verify` and `check` say when a kit's first font family did not load.

**Measure.** Flowbite's first verify: 3649 `original` issues from the unlayered reset, 0 from that cause. Themes of the Primer kit that `kit verify` reads: 1 of 9 today, 9. The seven Vuetify fields that came out 24 px or 4 px short: 0.

**Regression.** A token sheet test with a zero dimension; a catalog style test with a Tailwind utility against a reset; a verify test with a kit of two themes, one wrong value in the second; a colour conversion test against the 286 values of the lab's `fs-palettes.json`.

## 05. Component fidelity and verification

**Scope:** `kit verify` and its steps (`types`, `render`, `tokens`, `look`, `original`), and the original pages it draws.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-069 | An original cannot hold a state that only a DOM property sets | limitation · to confirm | C6 (b) | fixed in code: part a, property-only states; part b (2026-12-09), `data-kv-focus-class`; not seen in the lab |
| KB-085 | A prop mode with no example is never drawn | limitation · to confirm | | part a fixed by plan 38; part b fixed in code (2026-12-08, rule text W20), needs an eval case |
| KB-097 | `kit verify` of a big `code` kit takes half an hour with no progress | architecture | | the speed project; part a fixed (plan 41: pages at once, progress line), left: less work per page; the shared sheet is not done (2026-12-08): a page's sheets are compiled per example, the gain is not measured, first measure on a big `code` kit |

**Acceptance.** The judge passes what is right and names what is wrong.
- `KB-095`: a picture score that is the only finding of its example, and differs by less than the same page gives against itself in two shots, is not a finding. The line is set from that measured noise, not chosen.
- `C6`: a state in which the copy's own script changed the markup under the root (a class, an attribute, an inline style, a child element), while the original has no script, is named as advice ("the original has no script for this state"), never as a difference. A state the copy shows through CSS alone is still compared, so a wrong hover or focus rule is still found. The report lists the states not compared.
- `KB-096`: a root fixed to the window is compared inside its own box.
- `C9`: an original page loads the sheets its markup needs, the shell's own and a package's included, and the rules say which.
- `C3`: a translucent colour is compared on its declared channels.
- `KB-034`: a required render-prop, and a prop required in one branch of a union, pass `types`.
- `KB-041`: a console message is shown with its arguments filled in.
- `KB-085`: each tag a component can render is drawn at least once.
- `KB-097`: set by the speed project; until then, a progress line on stderr.

**Measure.** On `vuetify-verify-4.json`, run again after the fixes: picture-noise-only findings 134, then 0; state lines of script-set states named as advice; the 13 examples of `VAppBar`, `VBottomNavigation`, `VSystemBar` and `VNavigationDrawer` with no window-size line. The MUI divider and Primer's three translucent colours pass with the values their systems set. Mantine `Transition`, Primer `AnchoredOverlay`, `IconButton` (21 values) and `SelectPanel` (16) pass `types`.

**Regression.** A unit test for each step's rule with a fixture from the case it was seen in; the look-score test with two shots of one page; an original-page test with a shell sheet and a package sheet.

## 06. Validation accuracy

**Scope:** a rule of `check` that reports wrongly: a false finding, a missed one, the wrong owner, the wrong element or the wrong message.

| Id | Finding | Kind | Same cause | Family |
| --- | --- | --- | --- | --- |
| KB-026 | A scroll container reads as clipped text | bug · to confirm | | two rules; part b fixed; part a fixed in code (2026-12-08): only text that runs past the edge, where no scroller reaches it |
| KB-048 | A kit's own hover and focus colours are `fix` findings of the draft | bug · to confirm | | owner; fixed in code (2026-12-08, ADR 0148): only the control's own component counts as styled |
| KB-056 | `ux/protected` lets a one-word action name match any sentence | bug · to confirm | | protected; a missed finding; fixed in code, not seen in the lab |
| KB-057 | `ui/page-overflow` names only `<html>` | bug · to confirm | | names; fixed in code, its case not seen in the lab |
| KB-083 | `ds/unknown-token` reads an interpolated name as a token | bug · to confirm | | part b: the same in `kit verify` `tokens`; both parts fixed in code, no lab case |
| KB-112 | `ui/covered-popup` on menus that are on top in a fresh page | bug · to confirm | | fixed in code; gone on `enterprise-crm-antd`, `email-client-fluent` not checked |
| KB-250 | `ux/broken-anchor` reports a link whose target the page draws once the hash changes | bug · to confirm | | fixed in code, not seen in the lab |
| KB-327 | A loading state's skeleton is reported as a placeholder picture | bug · to confirm | | fixed in code (2026-12-14): both rules stay silent in a `loading` state; not seen in the lab |
| KB-339 | `ux/current-page` looks only at links, one navigation landmark at a time | bug · to confirm | | fixed in code (2026-12-14): any item marked current counts, and a marked nav silences the page; not seen in the lab |
| KB-340 | `ds/unknown-prop` flags real props of an npm kit that its catalog does not list | bug · to confirm | | fixed in code (2026-12-14): a prop the types check accepted is dropped; not seen in the lab |
| KB-341 | `a11y/graphic-contrast` on a picture that fills its box clears only with a hidden background colour | bug · to confirm | | fixed in code (2026-12-14): a picture that fills its box is out of the rule's scope; not seen in the lab |
| KB-358 | An element with `display: contents` hid everything in it | bug | | fixed in code (2026-12-21, plan 55); not committed |
| KB-359 | A logo drawn as an inline svg never matched the brand on the protected list | bug | | protected; fixed in code (2026-12-21, plan 55); not committed |
| KB-360 | A page that shows different things on a phone and on a laptop failed its own protected list | bug | | protected; fixed in code (2026-12-21, plan 55); not committed |
| KB-361 | A grey box with a small icon in it was no placeholder | bug | | fixed in code (2026-12-21, plan 58); not committed |
| KB-362 | The original's screenshot of a tall page was only its first screen | bug | | fixed in code (2026-12-21, plan 58); not committed |
| KB-363 | A rework's proposal took the theme switch for the main call to action, and the text beside a picture ran words together | bug · to confirm | | fixed in code (2026-12-21): the main action is the first filled control with words, the text beside a picture is read as drawn; not seen in the lab |
| KB-364 | A false note on the last panel of almost every page whose ground is not white | bug · to confirm | | fixed in code (2026-12-21): a node with no fill of its own is no ground; not seen in the lab |
| KB-368 | A shared value set through a small function of its section was reported as one no control sets | bug · to confirm | | fixed in code (2026-12-22): a file that hands `setShared` a value from elsewhere sets each shared value it names as a key; not seen in the lab |

**Acceptance.**
- Each rule change has a fixture built from the case it was seen in, and the paired test of "Narrowing a rule" above.
- **Owner** family: an element that a kit's component or runtime made is never a `fix` of the draft. It is at most one `review` naming the kit.
- **Names** family: every finding names the element a person can change, and the values it compared.
- **Label** family: one written rule for what counts as a visible label inside a system's own component, used by all four findings.
- The three investigations end with a cause written into the entry, then become a bug or are closed as "the rule is right".

**Measure.** `check` run again on the saved builds of the 12 drafts the findings name. Each false finding the entries list is gone, and every other finding is unchanged (a diff of `checks.json`, read through). The fix rounds spent on false findings are the cost this group removes: in `KB-010`, `KB-011`, `KB-012`, `KB-055`, `KB-067`, `KB-071` and `KB-072` a patcher round changed nothing or made the draft worse.

**Regression.** One unit test per rule with the facts builders, the fixtures above, and the saved `checks.json` diff as part of group 12.

## 07. Validation coverage

**Scope:** what `check` never sees.

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-015 | No check sees sections whose content starts at different left edges | limitation · to confirm | fixed in code, not seen in the lab |
| KB-016 | No check sees a word broken inside itself, or a squeezed table column | limitation · to confirm | two rules; fixed in code, not seen on its draft |
| KB-020 | No check sees content through a gap under a sticky bar | limitation · to confirm | needs one scroll; fixed in code, not seen in the lab |
| KB-059 | No rule notices sixty menu buttons all named "Options" | limitation · to confirm | all parts fixed; parts b, c have the eval case `learn/prop-notes`, the owner runs it |
| KB-061 | A form the browser refuses to send passes every check | limitation · to confirm | part b has the eval case `learn/prop-notes`, the owner runs it; part a fixed in code, not seen in the lab |
| KB-086 | A popup panel can paint under the fields after it | limitation · to confirm | part a fixed in code by plan 36; part b fixed in code (2026-12-08, rule text W11 allows `createPortal`); both wait for the lab |
| KB-365 | No check sees a hover fill that does not fit the lines beside it | limitation · to confirm | fixed in code (2026-12-21): the `states` pass also reads the fill under the pointer, `ui/hover-past-lines`; not seen in the lab |

**Acceptance.**
- `KB-061` and `KB-086a` are one design: what a "visit" is, which controls open one, and how many are followed. Each new pass has a cap, and the report says what the cap left out.
- Each new rule has a fixture built from the draft the defect was seen in, and fires on it.

**Measure.** Each of the nine defects is found by `check` on the draft it was seen in. The time of a normal check on the showcase drafts grows by no more than a fifth; anything heavier runs only with `--deep`.

**Regression.** Fixture pages under `test/fixtures/checks/` and the press pass tests; the check time recorded in group 12.

## 08. Visual editor and studio

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-014 | The start page says "5 to fix", the draft page opens with nothing to fix | bug · to confirm | fixed in code, the studio check by hand is missing |
| KB-028 | A fixed overlay example gets no preview | bug · to confirm | related to `KB-096`: a part fixed to the window; fixed in code, previews not made again in the lab |
| KB-047 | The editor cannot edit anything inside a section's part files | bug · to confirm | the owner's decision on R-COMPOSE-1 first; fixed in code, the editor by hand on a lab draft is missing |
| KB-249 | The Checks panel says "0 To fix" while the draft has 1 to fix in another state | bug · to confirm | like `KB-014`; fixed in code, the studio by hand at 390, 768 and 1280 px is missing |
| KB-326 | The editor had no way to another draft but back through the start page | bug · to confirm | fixed in code (2026-12-10): a Drafts pane in the left rail; the studio by hand at 768 and 1280 px is missing |

**Acceptance.**
- `KB-014`: the count on a card equals what the draft page shows or links to, by state and width.
- `KB-047`: an element in a part file has its style rows, props, moves and text edits, or the rules stop makers from writing part files. One of the two, decided first.
- `KB-036`: a `union` with values offers them, with a free field.
- `KB-028`: an example that draws outside its box has a picture.
- Each change holds at 390, 768 and 1280 px, with `npm run sweep:layout`.

**Measure.** Editable elements in the CRM draft's part files: 0 today. Props of the Mantine kit that the editor offers as choices: 176 are hidden today.

**Regression.** The editor's route and structure tests with a part file; the layout sweep; the previews test with a fixed overlay.

## 09. Agent orchestration and workflow

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-032 | Compose: one maker per section, with no rule for a big section | limitation · to confirm | fixed in code (2026-12-08, rule text); needs an eval case |
| KB-045 | R-SLOP-20 against a kit whose own component is uppercase | limitation · to confirm | a rule's wording; fixed in code (2026-12-08, rule text); needs an eval case |
| KB-080 | The skills stop after two fix rounds and never ask | limitation · to confirm | the owner's word of 2026-11-30; fixed in code (2026-12-08, rule text); needs an eval case |
| KB-337 | A component the layout's shared part names is missing from every section's context | bug · to confirm | | fixed in code (2026-12-14): a component named in backticks in the shared part reaches every section; not seen in the lab |
| KB-338 | R-COMPOSE-45 leaves a kit control with no way to carry its name outside kitvas UI | limitation · to confirm | | fixed in the rule text (2026-12-14): `id`, `aria-*` and `title` allowed on a kit component; not seen in the lab |

**Acceptance.**
- `KB-080`: after every capped loop (compose 8, rework 6.5, craft, learn 7b, 8 and 10), the skill says what is left and asks whether to go on.
- `KB-114`: the learner looks a library up with context7 installed either as the standalone MCP server or as the Claude Code plugin.
- `KB-032`: the compose skill says when a section gets more than one maker, and who writes the contract between them.
- `KB-045`: the rule says a kit component's own type style stays.
- Reassess after the compiler: the learn skill's steps 7b and 10 change with it.

**Measure.** Eval cases pass for each of the three.

**Regression.** `evals/` cases (run by the owner in WSL), and the skills guard test.

## 10. Built-in kitvas UI

| Id | Finding | Kind |
| --- | --- | --- |

**Acceptance.** Each part is in `kits/kitvas-ui/` with an example, listed in `kit.json`, written by `npm run kit-ui-tokens` where it touches tokens, and passes `kit verify kitvas-ui`. The kitvas.com drafts that worked around it use the kit's part instead.

**Measure.** Workarounds in the kitvas.com drafts (a plain `<a>` with the kit's button classes, `window.location.href` in a menu, a grid of the draft's own, a dialog width of the draft's own, a callout of the draft's own): each is gone after the draft is built again.

**Regression.** The kit's tests, `kit verify kitvas-ui`, and the layout sweep at 390, 768 and 1280 px.

## 11. Assets, embedding and sandbox

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-007 | Images in styles are always inlined, so a draft cannot lazy-load them | limitation · to confirm | R-COMPOSE-26; fixed in code (rule text), needs an eval case |

**Acceptance.** Each has the owner's decision written down first. `KB-018` only with an ADR that says what the frame may load, with the sandbox and the frame key. `KB-007` with one rule for a picture that comes from data.

**Measure.** The showcase gallery loads its pictures as the page scrolls; a draft shows another prototype live, if the ADR allows it.

**Regression.** The response-header tests of the studio's security checks; a build test with an `<img>` from `../img/`.

## 12. Full regression and release

**Holds:** one finding of the gate itself. It is the last gate.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-156 | The stage-one end-to-end test runs out of time inside the whole gate | investigation · to confirm | | fixed: tempDir removes its folders; gate 433 s |

**Acceptance.**
1. `npm run check` is green.
2. `npm run sweep` and `npm run sweep:layout` are green.
3. The eval suites pass (the owner runs them in WSL).
4. In kitvas-lab, `kit verify` runs on all 11 kits and `check` on all 20 drafts. Each result is compared with the baseline of group 00. Every finding that went away is tied to a closed `KB` id; one that went away with no id is looked at before the release.
5. The reassessment after the compiler is done, and its outcome is written into each entry.
6. `CHANGELOG.md` holds each fix under [Unreleased]; the version and the commit wait for the owner's word.

**Measure.** Open findings: 103 today. Findings closed by a test, kept, or recorded as "not now": all 103 have one of the three.

## Findings with one cause

| Cause | Findings | What they share |
| --- | --- | --- |
| C6 | KB-093, KB-069b | a static original cannot show a state that script sets |
| C9 | KB-077, KB-084, KB-068f | an original page loads the shared sheets and the sheets of its `data-kv-scope` names, and nothing else |

## Families: one symptom or one acceptance rule, different causes

- **Unknown prop** (`ds/unknown-prop` or `ds/bad-value` on valid code): `KB-037`, `KB-038`, `KB-044`, `KB-081`. Four causes: props a root passes on, a kit-wide style-prop set, props that arrive through a render prop's spread, and a written kit with no `styling`.
- **Owner** (a kit's own element blamed on the draft): `KB-048`, `KB-067`, and in part `KB-046`.
- **Names** (a finding a person cannot act on): `KB-011`, `KB-057`, `KB-071`, `KB-072`.
- **Label** (`ux/visible-label`): `KB-046`, `KB-055`.
- **Protected** (`ux/protected`): `KB-056`.
- **A part fixed to the window:** `KB-028` (no preview) and `KB-096` (no fair comparison).
- **One view per state:** `KB-020`, `KB-061`, `KB-086a`.
- **A learner's note is missing:** `KB-059b`, `KB-059c`, `KB-061b`.

## Findings with parts

| Finding | Parts |
| --- | --- |
| KB-016 | a: a word broken inside itself. b: a squeezed table column. |
| KB-026 | a: `ui/clipped-text`. b: `a11y/focus-hidden`. |
| KB-044 | a: HTML attributes and events of a component's root. b: `role` is not in `OPEN_PROP`. c: a kit with no event props passes `kit verify`. |
| KB-047 | a: part files. b: a frame at a desktop width opens with every prop locked, and only a tooltip says why. |
| KB-059 | a: a rule for many controls with one name. b: a note on a name prop that is not the obvious one. c: a note on a component that throws on an interactive child. |
| KB-061 | a: a pass that fills and sends each form. b: a note on a default that clashes with a sibling prop. |
| KB-068 | a: W20 against the schema and W55. b: W11 and a family across files. c: W54's `data-kv-slot` cases. d: a component built on another, a group that passes props down, W42 and nested components. e: a component with no single root. f: W46 against W54, and which sheets the original page loads. g: which name a shared root carries. h: a part that is a gap. |
| KB-069 | a: a state only a DOM property sets. b: the states a framework sets at run time. |
| KB-083 | a: `ds/unknown-token` cuts a name at `#{`. b: `kit verify` `tokens` cuts it at `${`. |
| KB-086 | a: the press pass does not look at what covers a popup. b: W11 forbids `react-dom`, which the portal needs. |
| KB-089 | a: rules for a Tailwind source. b: W22b against L35a, and a dark token file of one token. |

## Reassess after the compiler

These name rules or steps that the compiler takes over, changes or makes rarer. Each is run again after the compiler's decision, and closed only by a test.

- `KB-068` (all parts): most are choices an agent makes today (what a component may import, how a group passes props down, which name a shared root carries). The compiler makes each one once, the same way every time.
- `KB-075`, `KB-079`, `KB-081`: the compiler's own goals.
- `KB-085`: the compiler writes an example for each mode the template reads.
- `KB-086b`, `KB-088`, `KB-089`: rules for what is written by hand, fewer of them after.
- `KB-092`, `KB-099`: the base and the fragments of step 7b change shape.
- `KB-098`: fewer agents write, but each still can write anywhere.
- `KB-097`: fewer verify rounds; the time of one round is the speed project's.
- `KB-152`, `KB-153`: the package run's next rules (a state a parent's code sets on one list item; children a parent queries by type), each only with a universal rule.

## The direction the owner set (2026-12-01)

- **A compiler, not adapters.** A kit comes from a deterministic compile: the source, then a universal component IR, then React. Display, the studio, the editor and `check` stay React.
- **A proof of concept first**, on Angular, before the full build.
- **As little AI as the result allows.** An agent writes only what the compiler marks.
- **Lazy and incremental** are the speed project's two rules: build and draw only what was asked for (one component's pages, one section's context, one shared sheet instead of 768 KB inlined into each original), and keep what did not change (a key per component, so a second learn or verify touches only what moved).
- **No new features, no library-specific code, no weaker checks, no second copy** of something kitvas has.

## The owner's decisions (2026-12-02)

- Order: the live kit checks of plan 39, then plan 40 (the findings that do not depend on the compiler), then plan 38 (the compiler), then the rest after the compiler's decision.
- `KB-018`: a draft may frame files of its own prototype origin only; other sites stay blocked. Needs its ADR.
- `KB-007`: R-COMPOSE-26 allows `<img src="../img/…" loading="lazy">` for pictures that come from data (a gallery, avatars); backgrounds and decoration stay in styles.
- The main session's calls, said to the owner: `KB-063`, the option `theme` may hold every theme the kit lists; `KB-047`, checked against plan 36's part-file editing before any work.
