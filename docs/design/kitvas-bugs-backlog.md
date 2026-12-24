# kitvas bugs: the backlog in 13 groups

Date: 2026-12-02, rows added up to 2026-12-17. Covers the 23 findings of `kitvas-bugs.md` that are not yet fixed and confirmed (count of 2026-12-24): 0 open, and 23 fixed in code, to confirm in the lab (a row says so in its kind cell: `bug · to confirm`). 15 of them are in the groups below; `KB-296`, `KB-305`, `KB-309`, `KB-310`, `KB-328`, `KB-329`, `KB-330` and `KB-333` have no row yet. Group 00 holds the 3 known from before.

Every open or to-confirm finding stays whole in `kitvas-bugs.md` under its id: what was seen, where, the cause, the code and the wanted fix. A finding that is fixed, committed and confirmed is removed from both files (git keeps it; the 200 removed on 2026-12-06 are in `602158b:docs/design/kitvas-bugs.md`, the 12 removed after `0f83428` in `0f83428:docs/design/kitvas-bugs.md`, the 43 removed after `20647ef` in `20647ef:docs/design/kitvas-bugs.md`, the 101 removed after `31074491` in `31074491:docs/design/kitvas-bugs.md`). This file adds what that list lacks: the groups, which findings share a cause, what kind each one is, what depends on what, and what must be true before a group is called done.

## Rules of the backlog

- **Ids.** A finding has an id `KB-NNN`, in the order of the list. It keeps the id when it is fixed. The three known from before are `KP-1` to `KP-3` (named only here). A new finding takes the highest `KB` number ever used plus one; a number is never used twice, also after its entry is removed. A finding with several parts names them with a letter; the parts are listed under "Findings with parts".
- **Kinds.**
  - `bug`: kitvas does something wrong, the case was reproduced and the cause was read in the code, or in two rules that contradict each other.
  - `limitation`: kitvas works as written, and what is wanted cannot be said or seen with it: a capability, a rule or a check is missing.
  - `investigation`: the symptom is recorded, the cause is not known. The first step is to find it.
  - `architecture`: no single defect. The cost comes from how the work is shaped.
- **Same cause.** Findings with one cause are named together. They are fixed once, and each keeps its own case as a regression test.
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
| 00 Baseline, existing fixes and benchmarks | 0 (3 known) | 0 | 0 | 0 | 0 | 0 |
| 01 Critical engine and security | 0 | 1 | 1 | 0 | 0 | 0 |
| 02 Universal component IR and kit contract | 0 | 0 | 0 | 0 | 0 | 0 |
| 03 Cross-framework compiler and learning engine | 0 | 2 | 1 | 0 | 1 | 0 |
| 04 Themes, styles and rendering | 0 | 1 | 1 | 0 | 0 | 0 |
| 05 Component fidelity and verification | 0 | 2 | 0 | 2 | 0 | 0 |
| 06 Validation accuracy | 0 | 0 | 0 | 0 | 0 | 0 |
| 07 Validation coverage | 0 | 2 | 0 | 2 | 0 | 0 |
| 08 Visual editor and studio | 0 | 1 | 1 | 0 | 0 | 0 |
| 09 Agent orchestration and workflow | 0 | 4 | 0 | 4 | 0 | 0 |
| 10 Built-in kitvas UI | 0 | 0 | 0 | 0 | 0 | 0 |
| 11 Assets, embedding and sandbox | 0 | 1 | 0 | 1 | 0 | 0 |
| 12 Full regression and release | 0 | 1 | 0 | 0 | 1 | 0 |
| **All** | **0** | **15** | **4** | **9** | **2** | **0** |

The kind columns count every finding of the group, open and to confirm together (15).

## Order and what depends on what

The owner's order (2026-12-01): this backlog, then the compiler (design, proof of concept on Angular, decision), with the fixes that do not depend on the compiler in parallel, and speed last.

1. **The judge first.** The compiler's success is measured by `kit verify`.
2. **In parallel with the compiler**, none of them touching it: the rest of 01, 08 and 07.
3. **After the compiler's decision:** the rest of 03, then 09, then the reassessment.
4. **Speed** is its own project after the compiler, with right cache keys as its first condition (a cache key that misses an input makes every later cache wrong).
5. **Group 12** last.

| Depends | On | Why |
| --- | --- | --- |
| 03 (the success bar) | `kit verify` | `original` and `render` must pass a correct component |
| 05 `render`, 08 (the editor picks elements) | element ids | no element ids, no pick, no finding with a name |
| 03 | 02 | the IR and the contract must say the same things; what the compiler writes (`styling`, parts, token types) the contract must hold |
| 09 | 03 | the learn skill's steps change with the compiler |
| speed | 01 (cache keys) | cache keys must be right first |

## 00. Baseline, existing fixes and benchmarks

**Holds:** no open finding. It is the ground the other groups are measured against.

**Fixed** (committed and confirmed entries are removed from both files; git keeps them). None waits.

**Known from before:** `KP-1` `nestInRoot` (review 2.7, second half). `KP-2` two 404 lines after the undo of a step that made the selected element. `KP-3` the press pass test goes red beside a running carry sweep.

**Benchmarks (kitvas-lab, 2026-12-01).** The saved outputs are in `docs/design/baseline-2026-12-01/`.

| What | Number | Source |
| --- | --- | --- |
| Angular Material 22.3.0 learned by agents | 10 agents, 571 turns, 1.42 M output tokens, 96.9 M cache-read, 2.8 M cache-write, about 170 k tokens of context a turn | `ng-cost.mjs` over the agents' transcripts |
| The kit it gave | 103 components, 162 examples, 160 originals | `kit.json` of the lab |
| Its last `kit verify` | 103 `render` issues, all `restNotForwarded`, all the `1e3` bug | |
| Vuetify 4.3.5 learned by agents | a base tailor and 14 group tailors, two fix rounds | this session |
| The kit it gave | 159 components, 154 gaps, 422 originals | `kit.json` of the lab |
| `kit verify vuetify` time | 822 s for 72 components and 181 originals; 1706 s (third run); 2311 s (fourth run) | `vuetify-verify-*.json` |
| Its fourth run | `types` 1, `render` 161, `original` 1654 issues; 300 are picture scores, 175 of them 99.5 or more, 134 with no measured difference | `vuetify-verify-4.json` |
| Flowbite Svelte 1.33.1 learned by agents | a base tailor and 13 group tailors, about 2.9 M subagent tokens | this session |
| The kit it gave | 181 components, 91 gaps, 288 examples, 250 originals | `kit.json` of the lab |
| Its first `kit verify` | 880 s; 3649 `original` issues (cause: `KB-090`); 163 of 200 `render` issues are the `1e3` bug | `flowbite-svelte-verify-1.json` |
| Its extraction | 792 examples, 736 rendered on the server, 56 failed on app-only imports | this session |
| Angular Material's package | 91 components with a template, 111 directives, 493 KB of component CSS, 458 inputs, 71 outputs | `ng-shape-probe.mjs` |

**Acceptance.**
1. For each of the lab's 11 kits and 20 drafts, the current `verify.json` or `checks.json` is copied into the baseline folder with the command that made it, so a later run can be compared finding by finding.
2. Each row above can be produced again by one named command.

**Measure.** The count of findings per kit and per draft, by rule and severity, on the baseline day.

**Regression.** The gate as it stands.

## 01. Critical engine and security

**Scope:** a defect of the build, the element ids, the caches or the write boundary that silently gives a wrong result for any kit or draft, or crosses a safety line.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-248 | A check's build and the studio's live build of the same version break `build/img` | bug · to confirm | | fixed in code; the images are synced, never emptied; not seen in the lab |

## 02. Universal component IR and kit contract

**Scope:** what a kit can say about a design system: components, their parts, props and what else they accept, helpers, tokens and their types, fragments. The compiler's IR (group 03) must be able to say the same things, so the two are designed together.

**Acceptance.**
- Each limitation has one of two ends: a schema change with a fixture kit that uses it and passes `kit check` and `kit verify`, or a recorded "not now" with the reason. None is left undecided.
- What is built is held by the checks, not only accepted.
- `reference/kit.schema.json` is written by `npm run kit-schema` after every change, and the rules that describe it say what it says.

**Regression.** Schema tests and fixture kits under `test/kit/`, the kit-schema guard, and for each change a draft fixture that the usage rules read.

## 03. Cross-framework compiler and learning engine

**Scope:** how a kit comes to be: `kit new` and its sources, the compiler, the learn skill's rules for learners and tailors, and what a learn costs. The design is `docs/specs/2026-12-01-kitvas-component-compiler-design.md`.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-129 | Tailors write each behaviour file whole and their progress file once, against the brief | investigation · to confirm |  | plan 43: the files half holds in the lab; fixed in code (2026-12-08): each component's section of the brief ends with its own progress Write; not seen in the lab |
| KB-291 | The walk keeps the 1280 px states of an example the time cut off at 390 px | bug · to confirm | | read in the code while plan 45 raised the walk's time (ADR 0140); fixed in code (2026-12-08): the walk drops an example the time did not reach in any window |

**Acceptance.**
- The compiler's bar, as the owner set it: Angular Material 22.3.0 learned again in kitvas-lab, at least half of its 103 components pass `original` with no agent, and the whole learn costs at most a fifth of today's tokens.

**Measure.** Output tokens of a whole Angular Material learn: 1.42 M today, at most 284 k. Components that pass `original` with no agent: none today, because agents wrote all 103; at least 52. Agents started: 10 today.

**Regression.** Golden tests of the compiler (the IR and the written files of fixture components), a guard test of the rule files against the schema, and the eval cases `learn/code-*`.

## 04. Themes, styles and rendering

**Scope:** what reaches the page from a kit's tokens, themes, fonts and sheets, and in which order and layer.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-090 | W9a's page sheet is outside every CSS layer | bug · to confirm | | every Tailwind kit with a page sheet; fixed in code (rule text), needs an eval case |

**Acceptance.**
- `KB-090`: in a kit with `runtime.styles.tailwind`, a utility's padding wins over the page sheet's reset, in the catalog, in `original` and in a draft.

**Measure.** Flowbite's first verify: 3649 `original` issues from the unlayered reset, 0 from that cause.

**Regression.** A catalog style test with a Tailwind utility against a reset.

## 05. Component fidelity and verification

**Scope:** `kit verify` and its steps (`types`, `render`, `tokens`, `look`, `original`), and the original pages it draws.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-069 | An original cannot hold a state that only a DOM property sets | limitation · to confirm | | fixed in code: part a, property-only states; part b (2026-12-09), `data-kv-focus-class`; not seen in the lab |
| KB-085 | A prop mode with no example is never drawn | limitation · to confirm | | part a fixed by plan 38; part b fixed in code (2026-12-08, rule text W20), needs an eval case |

**Acceptance.** The judge passes what is right and names what is wrong.
- A state in which the copy's own script changed the markup under the root (a class, an attribute, an inline style, a child element), while the original has no script, is named as advice ("the original has no script for this state"), never as a difference. A state the copy shows through CSS alone is still compared, so a wrong hover or focus rule is still found. The report lists the states not compared.
- `KB-085`: each tag a component can render is drawn at least once.

**Regression.** A unit test for each step's rule with a fixture from the case it was seen in.

## 06. Validation accuracy

**Scope:** a rule of `check` that reports wrongly: a false finding, a missed one, the wrong owner, the wrong element or the wrong message.

**Acceptance.**
- Each rule change has a fixture built from the case it was seen in, and the paired test of "Narrowing a rule" above.
- An element that a kit's component or runtime made is never a `fix` of the draft. It is at most one `review` naming the kit.
- Every finding names the element a person can change, and the values it compared.

**Regression.** One unit test per rule with the facts builders, the fixtures above, and the saved `checks.json` diff as part of group 12.

## 07. Validation coverage

**Scope:** what `check` never sees.

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-059 | No rule notices sixty menu buttons all named "Options" | limitation · to confirm | all parts fixed; parts b, c have the eval case `learn/prop-notes`, the owner runs it |
| KB-061 | A form the browser refuses to send passes every check | limitation · to confirm | part b has the eval case `learn/prop-notes`, the owner runs it; part a fixed in code, not seen in the lab |

**Acceptance.**
- What a "visit" is, which controls open one and how many are followed is one design. Each new pass has a cap, and the report says what the cap left out.
- Each new rule has a fixture built from the draft the defect was seen in, and fires on it.

**Measure.** The time of a normal check on the showcase drafts grows by no more than a fifth; anything heavier runs only with `--deep`.

**Regression.** Fixture pages under `test/fixtures/checks/` and the press pass tests; the check time recorded in group 12.

## 08. Visual editor and studio

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-028 | A fixed overlay example gets no preview | bug · to confirm | a part fixed to the window; fixed in code, previews not made again in the lab |

**Acceptance.**
- `KB-028`: an example that draws outside its box has a picture.
- Each change holds at 390, 768 and 1280 px, with `npm run sweep:layout`.

**Regression.** The layout sweep; the previews test with a fixed overlay.

## 09. Agent orchestration and workflow

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-032 | Compose: one maker per section, with no rule for a big section | limitation · to confirm | fixed in code (2026-12-08, rule text); needs an eval case |
| KB-045 | R-SLOP-20 against a kit whose own component is uppercase | limitation · to confirm | a rule's wording; fixed in code (2026-12-08, rule text); needs an eval case |
| KB-080 | The skills stop after two fix rounds and never ask | limitation · to confirm | the owner's word of 2026-11-30; fixed in code (2026-12-08, rule text); needs an eval case |
| KB-338 | R-COMPOSE-45 leaves a kit control with no way to carry its name outside kitvas UI | limitation · to confirm | fixed in the rule text (2026-12-14): `id`, `aria-*` and `title` allowed on a kit component; not seen in the lab |

**Acceptance.**
- `KB-080`: after every capped loop (compose 8, rework 6.5, craft, learn 7b, 8 and 10), the skill says what is left and asks whether to go on.
- `KB-032`: the compose skill says when a section gets more than one maker, and who writes the contract between them.
- `KB-045`: the rule says a kit component's own type style stays.
- Reassess after the compiler: the learn skill's steps 7b and 10 change with it.

**Measure.** Eval cases pass for each of the three.

**Regression.** `evals/` cases (run by the owner in WSL), and the skills guard test.

## 10. Built-in kitvas UI

**Acceptance.** Each part is in `kits/kitvas-ui/` with an example, listed in `kit.json`, written by `npm run kit-ui-tokens` where it touches tokens, and passes `kit verify kitvas-ui`. The kitvas.com drafts that worked around it use the kit's part instead.

**Regression.** The kit's tests, `kit verify kitvas-ui`, and the layout sweep at 390, 768 and 1280 px.

## 11. Assets, embedding and sandbox

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-007 | Images in styles are always inlined, so a draft cannot lazy-load them | limitation · to confirm | R-COMPOSE-26; fixed in code (rule text), needs an eval case |

**Acceptance.** Each has the owner's decision written down first. `KB-007` with one rule for a picture that comes from data.

**Measure.** The showcase gallery loads its pictures as the page scrolls.

**Regression.** A build test with an `<img>` from `../img/`.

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

## Families: one symptom or one acceptance rule, different causes

- **A learner's note is missing:** `KB-059b`, `KB-059c`, `KB-061b`.

## Findings with parts

| Finding | Parts |
| --- | --- |
| KB-059 | a: a rule for many controls with one name. b: a note on a name prop that is not the obvious one. c: a note on a component that throws on an interactive child. |
| KB-061 | a: a pass that fills and sends each form. b: a note on a default that clashes with a sibling prop. |
| KB-069 | a: a state only a DOM property sets. b: the states a framework sets at run time. |

## Reassess after the compiler

These name rules or steps that the compiler takes over, changes or makes rarer. Each is run again after the compiler's decision, and closed only by a test.

- `KB-085`: the compiler writes an example for each mode the template reads.

## The direction the owner set (2026-12-01)

- **A compiler, not adapters.** A kit comes from a deterministic compile: the source, then a universal component IR, then React. Display, the studio, the editor and `check` stay React.
- **A proof of concept first**, on Angular, before the full build.
- **As little AI as the result allows.** An agent writes only what the compiler marks.
- **Lazy and incremental** are the speed project's two rules: build and draw only what was asked for (one component's pages, one section's context, one shared sheet instead of 768 KB inlined into each original), and keep what did not change (a key per component, so a second learn or verify touches only what moved).
- **No new features, no library-specific code, no weaker checks, no second copy** of something kitvas has.

## The owner's decisions (2026-12-02)

- Order: the live kit checks of plan 39, then plan 40 (the findings that do not depend on the compiler), then plan 38 (the compiler), then the rest after the compiler's decision.
- A draft may frame files of its own prototype origin only; other sites stay blocked.
- `KB-007`: R-COMPOSE-26 allows `<img src="../img/…" loading="lazy">` for pictures that come from data (a gallery, avatars); backgrounds and decoration stay in styles.
- The main session's call, said to the owner: the option `theme` may hold every theme the kit lists.
