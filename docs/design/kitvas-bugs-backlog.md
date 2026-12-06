# kitvas bugs: the backlog in 13 groups

Date: 2026-12-02, rows added up to 2026-12-06. Covers 51 open findings of `kitvas-bugs.md` (beside this file; `KB-152` and `KB-153` wait under "Reassess after the compiler"), the 200 fixed (in group 00 and in no count below; all committed but KB-244 and KB-245, which wait for the owner's word), and the 3 known from before.

Every finding stays whole in `kitvas-bugs.md` under its id: what was seen, where, the cause, the code and the wanted fix. Nothing was moved, shortened or deleted there; only the ids were added to the headings. This file adds what that list lacks: the groups, which findings share a cause, what kind each one is, what depends on what, and what must be true before a group is called done.

## Rules of the backlog

- **Ids.** A finding with an id is `KB-001` to `KB-105`, in the order of the list. It keeps the id when it is fixed. The eight fixed before ids existed are `KF-01` to `KF-08`. The three known from before are `KP-1` to `KP-3` (named only here). A new finding takes the next `KB` number; a number is never used twice. A finding with several parts names them with a letter (`KB-068f`); the parts are listed under "Findings with parts".
- **Kinds.**
  - `bug`: kitvas does something wrong, the case was reproduced and the cause was read in the code, or in two rules that contradict each other.
  - `limitation`: kitvas works as written, and what is wanted cannot be said or seen with it: a capability, a rule or a check is missing.
  - `investigation`: the symptom is recorded, the cause is not known. The first step is to find it.
  - `architecture`: no single defect. The cost comes from how the work is shaped.
- **Same cause.** Findings with one cause are named together (`C1` to `C11` below). They are fixed once, and each keeps its own case as a regression test.
- **Closing a finding.** A finding leaves Open only when all of these hold:
  1. a test that fails on the old code and passes on the new one is in the gate (`npm run check`); for a skill it is an eval case, for a part of the built-in kit it is `kit verify kitvas-ui` plus the draft that needed it;
  2. the case it was seen in is run again in kitvas-lab and the symptom is gone;
  3. for findings with one cause, each finding's own case is run again, not only the first.
- **Narrowing a rule.** A fix that makes a check report less comes with two tests: the false case no longer fires, and the true case beside it still does. No fix lowers a line, a threshold or a severity only to make a finding go away.
- **After an architectural change** (the compiler, the verify pipeline) the findings marked "reassess" are run again. Each is then closed by its test, kept, or rewritten. None is closed because the code it named is gone.
- **No new scope.** A limitation is built only when a kit or draft in the lab needs it today. The other outcome is a recorded "not now" with the reason.

## Summary

| Group | Findings | bug | limitation | investigation | architecture |
| --- | --- | --- | --- | --- | --- |
| 00 Baseline, existing fixes and benchmarks | 0 (184 fixed, 3 known) | | | | |
| 01 Critical engine and security | 2 | 1 | 1 | | |
| 02 Universal component IR and kit contract | 5 | 1 | 4 | | |
| 03 Cross-framework compiler and learning engine | 8 | 4 | 1 | 2 | 1 |
| 04 Themes, styles and rendering | 1 | 1 | | | |
| 05 Component fidelity and verification | 3 | | 2 | | 1 |
| 06 Validation accuracy | 15 | 15 | | | |
| 07 Validation coverage | 9 | 1 | 8 | | |
| 08 Visual editor and studio | 3 | 3 | | | |
| 09 Agent orchestration and workflow | 3 | | 3 | | |
| 10 Built-in kitvas UI | 0 | | | | |
| 11 Assets, embedding and sandbox | 1 | | 1 | | |
| 12 Full regression and release | 1 | | | 1 | |
| **All** | **51** | **26** | **20** | **3** | **2** |

After the findings with one cause are counted once, the 93 findings are 87 causes (C2 to C5 and C7 take 6 whole findings away). C1 and C9 are fixed with their findings, and of C6 the part `KB-069b` stays in its open finding.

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
4. **The owner's decisions**, each before its fix: `KB-018` (frames, a security choice, needs an ADR), `KB-007` (R-COMPOSE-26), `KB-047` (R-COMPOSE-1 against part files), `KB-004` / `KB-021` (the kit's `Search`: a visible label, or the rule accepts it), `KB-063` (how many values an option holds).
5. **Speed** is its own project after the compiler: `KB-097`, `KB-079`, with `KB-058` as its first condition (a cache key that misses an input makes every later cache wrong).
6. **Group 12** last.

| Depends | On | Why |
| --- | --- | --- |
| 03 (the success bar) | the judge set above | `original` and `render` must pass a correct component |
| 05 `render`, 08 (the editor picks elements) | `KB-076` / `KB-087` | no element ids, no pick, no finding with a name |
| 03 | 02 | the IR and the contract must say the same things; what the compiler writes (`styling`, parts, token types) the contract must hold |
| 05 (verify per theme) | 04, cause C4 | the catalog must draw a theme before a step can read it |
| 06 `KB-073` | 02 `KB-044` | both are "a prop the kit does not list"; the contract's answer decides what the rule may skip |
| 06 (the Owner family) and 07 | one new fact: which component or runtime made an element | the rules that blame the draft and the passes that look deeper need the same fact |
| 07 `KB-001`, `KB-017`, `KB-042`, `KB-061`, `KB-086a` | each other | all extend the press pass; one design of "a visit", not five passes |
| 08 `KB-036` | 02 `KB-037a`, `KB-037b` | the editor can only offer what the contract says a `union` holds |
| 09 | 03 | the learn skill's steps change with the compiler |
| 06 `KB-004` / `KB-021` | 10 | one decision for both |
| speed | 01 `KB-058` | cache keys must be right first |

## 00. Baseline, existing fixes and benchmarks

**Holds:** no open finding. It is the ground the other groups are measured against.

**Fixed** (each entry in the list names its test; all committed):

| Id | Fix |
| --- | --- |
| KF-01 | Press pass closes a modal dialog a control opened |
| KF-02 | Tailwind 4 classes with `(`, `)` or `=` reach Tailwind |
| KF-03 | A Tailwind entry's `@fontsource` fonts are inlined |
| KF-04 | A kit whose icons come from a package has icons in drafts |
| KF-05 | `--kit-*` tokens of an Ant Design kit carry a fallback value |
| KF-06 | `kit verify` compares a font stack without its quotes |
| KF-07 | The press pass uses a real pointer sequence (Radix triggers) |
| KF-08 | A theme switched by a provider prop is a kit theme (ADR 0106) |
| KB-104 | The press pass waits for a long smooth scroll to end before the next use |
| KB-105 | `kit verify --only <Name>…` verifies the named components alone |
| KB-076 | Element ids vanish when a JSX element sits on line 1000 (plan 35, the judge set) |
| KB-087 | The same, measured on three kits (esbuild prints `1e3`) (plan 35, the judge set) |
| KB-078 | A `key` after a spread: `Could not resolve "kitvas-jsx"` (plan 35, the judge set) |
| KB-094 | A dimension token of 0 is written as a bare `0` (plan 35, the judge set) |
| KB-027 | Kits cannot hold functions or hooks (plan 39) |
| KB-029 | Text outside a CSS-in-JS kit's components is the browser's serif (plan 39) |
| KB-030 | Learner rules: nothing asks for the base stylesheet or app wrapper (plan 39) |
| KB-031 | A draft cannot use a helper library the kit does not hold (plan 39) |
| KB-035 | A kit's examples cannot use the kit's own icon package (plan 39) |
| KB-036 | The editor hides a `union` prop even when the kit lists its values (plan 39) |
| KB-037 | Learner rules: gaps the Mantine learners named (plan 39) |
| KB-038 | A system whose every component takes all style props cannot say so (plan 39) |
| KB-040 | `tokens`: a colour with a low alpha is read back rounded (plan 39) |
| KB-041 | `render`: a React warning is reported with its `%s` left in (plan 39) |
| KB-043 | Learner rules: gaps the Chakra UI learners named (plan 39) |
| KB-049 | Learner rules: gaps the shadcn/ui learners named (plan 39) |
| KB-065 | `tokens` misreads a translucent colour and makes the learner write a wrong value (plan 39) |
| KB-074 | Tokens have no type for shadows or easing curves (plan 39) |
| KB-095 | `original`'s picture line is 100 (plan 35, the judge set) |
| KB-093 | `original` compares states the source sets by script with a static original (plan 35, the judge set) |
| KB-096 | `original` holds a bar fixed to the window against a copy in the page (plan 35, the judge set) |
| KB-077 | Originals cannot load a package's style file (plan 35, the judge set) |
| KB-102 | A style path cannot name a scoped package's file (plan 35, the judge set) |
| KB-084 | W47 and W49 leave the shell's own sheet out (plan 35, the judge set) |
| KB-002 | `Button` takes `href` (plan 36) |
| KB-003 | `MenuItem` takes `href` (plan 36) |
| KB-005 | `Grid` collapses at 768 and 1024 px (plan 36) |
| KB-006 | `Dialog` has the size `wide` (plan 36) |
| KB-009 | `ux/keeps-input` compares a radio group by its checked value (plan 36) |
| KB-010 | `ui/nested-frame` gives a mark (a tile, a chip) no frame (plan 36) |
| KB-011 | `a11y/autocomplete` skips the input types that take no text (plan 36) |
| KB-012 | `ui/edge-gap` measures where the text starts (plan 36) |
| KB-013 | `ux/loading-says-empty` leaves out form controls and labels (plan 36) |
| KB-019 | `ux/state-shift` and `ux/current-page` leave the footer out (plan 36) |
| KB-022 | `ux/broken-anchor` looks for its target in every state (plan 36) |
| KB-024 | A text's lines count the inline chips on them (plan 36) |
| KB-025 | `ui/type-weights` counts a weight a heading uses (plan 36) |
| KB-046 | `ux/visible-label` leaves out row checkboxes and named inputs of a labelled group (plan 36) |
| KB-050 | The light `line` reads on `canvas`, and `ui/faint-divider` reports a faint line (plan 36) |
| KB-051 | An external `Link` keeps its icon with the last word (plan 36) |
| KB-052 | `Alert` takes `live`, and `live={false}` is the static callout (plan 36) |
| KB-055 | `ux/visible-label` leaves out an unreachable hidden input (plan 36) |
| KB-062 | `a11y/contrast-on-image` takes the nearest opaque ground (plan 36) |
| KB-066 | `ds/foreign-import` blanks strings and comments before it reads imports (plan 36) |
| KB-067 | A focus guard by structure gives no `a11y/aria-hidden-focus` finding (plan 36) |
| KB-071 | `a11y/text-spacing` names the cut text, or both texts of a pair, never the root (plan 36) |
| KB-072 | `a11y/focus-contrast` never reads the ground from a layer the focus opened (plan 36) |
| KB-100 | The press pass does not use a control with `aria-current` (plan 36) |
| KB-018 | A draft may frame its prototype origin's own files (plan 40) |
| KB-033 | The catalog draws an example in the theme its address names (plan 40) |
| KB-034 | The types probe judges an enum value by the prop's type, and a callback gets a placeholder that returns (plan 40) |
| KB-039 | A theme's attributes go on `<html>` and `<body>` (plan 40) |
| KB-063 | The option `theme` may list every theme of the kit (plan 40) |
| KB-064 | `kit verify` `tokens` compares each theme's token file (plan 40) |
| KB-082 | `kit verify` and `check` name a font that does not draw (plan 40) |
| KB-091 | A colour token may be written in `oklch` or `hsl` (plan 40) |
| KB-103 | The measure token is 448 px, and `Dialog` keeps its own width (plan 40) |
| KB-106 | The jsx runtime's map of kit names reads no accessor (plan 40) |
| KB-107 | `normalise` drops invisible format characters (plan 40) |
| KB-108 | `ui/edge-gap` reads only the text a person sees, in whole pixels (plan 40) |
| KB-109 | `ui/section-edges` counts a filled panel as the section's edge (plan 40) |
| KB-110 | The spacing pass does not cut text above a scroll box (plan 40) |
| KB-111 | `ui/sticky-gap` ignores a short sticky side column (plan 40) |
| KB-113 | The ring ground is read after the focus pixels (plan 40) |
| KB-114 | The learner lists both sets of context7 tool names (plan 40) |
| KB-115 | An inside ring is read against the light inset rim (plan 40) |
| KB-116 | `a11y/control-contrast` reads an edge the wrapper draws (plan 40) |
| KB-117 | `ds/unknown-prop` is a review when the kit's types accept the prop (plan 40) |
| KB-075 | A `code` source names an installed package, and kitvas reads its compiled declarations (plan 38) |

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
| KB-119 | A values file gives `null` as a value: a member not filled yet holds a `$fill` marker (ADR 0116) |
| KB-120 | A values file gives an object or a list, read by the original as the view reads it |
| KB-121 | A method the template calls at rest is given by its result in the values file |
| KB-122 | A table's example text stands in a row's cell in its head, body and foot |
| KB-123 | An element a package draws straight in a table part stays there on both pages |
| KB-124 | An outlet bound to a member is that member: open, drawn by the copy where it stands |
| KB-125 | A component with nothing an agent can write is handed on as not compiled, with its reason |
| KB-126 | An example that draws nothing where it stands is advice with its reason, never "a page that could not be shot" |
| KB-127 | An original's page loads every compiled sheet that reaches what it draws (ADR 0118) |
| KB-128 | A brief says a member that changes no look keeps the source's value |
| KB-130 | `kit brief` reads the record of a partial verify beside the whole one (ADR 0117) |
| KB-131 | A whole compile removes the entries, files and originals the package no longer gives |
| KB-132 | A directive input's open entry has a name no member can have, so a property of the same name is drawn |
| KB-133 | Package text is quoted where it stands in generated code, and an original writes only attribute names a page holds |
| KB-134 | A compiled kit.json is checked against the contract before any file is written |
| KB-135 | A literal's escapes are read as the source reads them |
| KB-136 | A quote or a brace in a comment or a regex does not end a class |
| KB-137 | A class an entry point re-exports under another name gets its entry |
| KB-138 | A component name the kit lacks is an error that names it, in `kit compile --names`, `kit brief --names` and `kit verify --only` |
| KB-140 | An input its class keeps in another field starts with that field's start |
| KB-141 | A values file the compile gives no more is asked of no agent, and a whole compile removes an unfilled one |
| KB-142 | A loop keeps the names its template gives its own values |
| KB-143 | An advice of the verify opens no brief and stands in none |
| KB-144 | A name a template declares for a value is read as that value |
| KB-145 | A brief asks no filling of a values file with nothing left to fill |
| KB-146 | An original draws an attribute no sheet names with the values the file already gives |
| KB-139 | A compiled component is compared with the package's own render where the package draws it: the level `package` (ADR 0119) |
| KB-147 | `kit compile` names the files it removed, in its text and with `--json` |
| KB-148 | A mounted element writes no selector attribute that a binding on it names |
| KB-149 | A binding in an attribute's spelling is the DOM property it maps to, and its attribute is no measured fact |
| KB-150 | A template element takes the static host classes and attributes of the directives that match it |
| KB-151 | A base package's sheet the package's code names is loaded with the copies |
| KB-154 | A declaration is a sheet only when it takes no input and has nothing on its host |
| KB-155 | A prop the examples leave takes a measured default for each host tag (ADR 0121) |
| KB-157 | A plain attribute that names a nested component's boolean prop gives true, and false only for "false" |
| KB-158 | An opened drawing's root is found by its scope mark, so a trigger-opened component takes its open facts (ADR 0121) |
| KB-159 | A static host class that a host class binding names is no static class |
| KB-160 | `tabindex` is a measured fact like `role` and `aria-*` (ADR 0121) |
| KB-161 | A bound `checked` or `value` gets a change handler that does nothing, so the render step does not warn |
| KB-163 | A picture's frame leaves out an element clipped to nothing |
| KB-164 | An element the package's code moves once open is drawn there in the copy's open state (ADR 0123) |
| KB-165 | A part's state its code computes from its parent: the copy carries the class and finds its parent (ADRs 0124, 0125) |
| KB-167 | A value computed with an injected service's method: the copy carries the class, the kit's root gives the service (ADR 0124) |
| KB-081 | `kit verify` measures whether a component takes a class and adds `className` to the kit's `kit.json` (ADR 0127) |
| KB-170 | A table's rows are compiled from its definitions, so the table and its parts are compared (ADR 0128) |
| KB-171 | `kit verify` gives up on a page that never answers after 60 s, so the run never waits for good |
| KB-168 | A class reads its own view's queries and the directives of its view's elements in the copy |
| KB-172 | Focus the code gave at its start is no part of rest, in the walk and in the judge (ADR 0129) |
| KB-173 | The walk of an opened part presses off the page without a click, in the page's flow, with its entrance ended (ADR 0129) |
| KB-174 | A copy sees reduced motion: an optional ask of a token the kit lacks answers null |
| KB-175 | A state the judge swaps in stands scrolled as the page stood (ADR 0129) |
| KB-176 | A member an optional inject leaves null keeps working where it is called |
| KB-177 | A write to a member of the class in a handler reaches the class, so its setter runs |
| KB-178 | What a class writes on its host and a listener it adds through the renderer reach the copy (ADR 0130) |
| KB-179 | A directive matched by a bare attribute, a spread value and a part with no element of its own in a parent are carried |
| KB-180 | Markup HTML refuses in a table part, a part with no element, the states file and a focus move are told right (ADR 0129) |
| KB-181 | The package run starts an Angular that needs a zone library: the starter tells it to run without one |
| KB-182 | A content query finds a part by its own class or the token it gives, never by a class it only extends (ADR 0131) |
| KB-183 | The run keeps a component's sheet after the framework drops it |
| KB-184 | A part found by its class is read on the element its opening drew, never on a tip the walk drew |
| KB-185 | A part its parent's code makes holds no label in its example |
| KB-186 | A directive on a template has no tag of its own |
| KB-187 | A part its parent shows once an input is true stands in that parent given the input |
| KB-188 | The copy of an example the run held whole stands in the parts the run stood it in (ADR 0132) |
| KB-189 | The copy of a part of two forms takes the attribute that chooses its other form as a prop (ADR 0132) |
| KB-190 | A content query finds a part given to a slot the view draws only once the query holds it (ADR 0133) |
| KB-191 | A part on a template a copy keeps is drawn where an outlet is given it (ADR 0133) |
| KB-192 | A class that asks for its host's tag gets the tag its copy draws (ADR 0133) |
| KB-193 | The framework's differs of a list are carried |
| KB-194 | Parts drawn for each item of a list take the next item, and a list query's list is made after the first inputs (ADR 0134) |
| KB-195 | The copy of a parent that draws a part for each item of a list is given the list (ADR 0134) |
| KB-196 | Table parts stand in the table's own tag, and a row's definition keeps its row (ADR 0132) |
| KB-197 | The judge keeps a kept state's scroll when it swaps the state in |
| KB-198 | A check of its view the class asks for draws at once, and a view query lists in the page's order (ADR 0135) |
| KB-199 | Each window of the run's walk after the first mounts the examples at rest anew (ADR 0136) |
| KB-200 | A part a definition draws stands in its parent on the definition, with what the parent's code wrote on it (ADR 0132) |
| KB-201 | A part only another component's view draws is compared as that view's example (ADR 0132) |
| KB-202 | A part that stands for a table's column draws the cell it is asked for (ADR 0132) |
| KB-203 | A build in a folder reached through a link keeps its element ids |
| KB-204 | A package that imports one the project did not install fails only where that one is used |
| KB-205 | A template in the SVG namespace has an svg host, and every attribute keeps the name React gives it |
| KB-206 | The base of a compiled kit comes from the theme the package's code writes at run time (ADR 0137) |
| KB-207 | A prop named as a helper of the view takes another name |
| KB-208 | A part stands in the innermost of the parts that give what it takes |
| KB-209 | A part stands on a named template of a container that draws only such templates, and in the first of its several parents |
| KB-210 | A service only an application gives is given to the example, and to a part held in a holder |
| KB-211 | A required input starts with the simplest value of its type |
| KB-212 | The run's example component has a selector of its own, so a component with no selector is drawn |
| KB-213 | An element is the component whose selector asks the value its attribute holds |
| KB-214 | A binding of a whole style is drawn |
| KB-215 | A member a part calls with no argument is read inside its parent |
| KB-216 | An outlet of a choice draws the branch its test picks |
| KB-217 | The option a template marks as chosen is the first value of its select |
| KB-218 | A member called with an argument that is no literal is answered by the calls the run kept |
| KB-219 | An outlet written on the container's own line, and an unnamed `let-`, are drawn in place |
| KB-220 | A template the user gives by a reference name is a slot of the copy |
| KB-221 | A package indented with tabs is read as one indented with spaces |
| KB-222 | An input the component reads two members deep starts with the object those reads go through |
| KB-223 | A service that keeps the component in a field of its own and requires settings opens it |
| KB-224 | A service the root does not give is made in an injector beside the root |
| KB-225 | The run bundles the framework's router and forms when the project has them |
| KB-226 | A class a module declares is imported through the module that exports it |
| KB-227 | A signal input's transform in its own call gives its kind |
| KB-228 | A part that draws its container's template stands within the container |
| KB-229 | A mark on a template that nothing of the package asks for is skipped |
| KB-230 | A part on a named template stands in the parts a table part holds |
| KB-231 | A `var` that holds a class of its own name is carried as that class |
| KB-232 | A member the view calls is called wherever it is read |
| KB-233 | The input an effect turns into the open state is true in each example |
| KB-234 | The run keeps the calls of a function an instance holds as a field |
| KB-235 | A list the view loops over that holds nothing at rest is given three items |
| KB-236 | The classes a directive's host binds stand on its element |
| KB-237 | A bound value that holds nothing keeps the field controlled |
| KB-238 | A listener on an output of a directive the element makes hears it |
| KB-239 | An example whose element draws nothing is read where its component drew |
| KB-240 | A template given as a prop fills the carried class's content query |
| KB-241 | An object written in a template is an object of its entries |
| KB-242 | The framework's effect after drawing has a stand-in |
| KB-243 | A carried class asks its own providers, and takes class names from the package beside it |
| KB-244 | A check reads a page's sheets at its page address as written |
| KB-245 | A directive is told what a name the template gives an element reads once that element is drawn |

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
| KB-058 | The vendor part keeps an old copy of a file the kit's provider binds | bug | | first condition of the speed project |
| KB-098 | Nothing keeps a write-only agent inside its folder | limitation | | the check is in the skills (09) |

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
| KB-044 | `ds/unknown-prop` holds back HTML attributes a root passes on | limitation | | part b (`role`) is a bug of the rule |
| KB-060 | A kit cannot hold compound parts that exist only as members | limitation | | Primer, Radix Themes, Ark |
| KB-088 | A written kit cannot take the source's icon package when it is not React | limitation | | reassess after the compiler |
| KB-092 | A fragment cannot take a gap away | bug | | reassess after the compiler |
| KB-099 | A `code` kit's base cannot be checked before the groups build on it | limitation | | reassess after the compiler |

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
| KB-118 | A compiled package's originals have no page base, so most copies differ in font, line height and colour | bug | | found by Task E; blocks the compiler's bar |
| KB-129 | Tailors write each behaviour file whole and their progress file once, against the brief | investigation |  | plan 43: the rules are rewritten and tested; in the lab the files half holds, the progress half does not |
| KB-162 | A container's compiled example holds no children, so it passes as an empty container | bug | | found by plan 45's round F; together with KB-153 |
| KB-166 | The tab group's bodies draw nothing in the copy | limitation | | found by plan 45's round G; no universal rule known |
| KB-169 | A part the package draws only inside its parent is compared alone in the catalog | limitation | | found by plan 45's bare compile (the tab link); round P turned down |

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
| KB-090 | W9a's page sheet is outside every CSS layer | bug | | every Tailwind kit with a page sheet; fixed in code (rule text), needs an eval case |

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
| KB-069 | An original cannot hold a state that only a DOM property sets | limitation | C6 (b) | part a: property-only states; part a fixed |
| KB-085 | A prop mode with no example is never drawn | limitation | | reassess: the compiler writes examples |
| KB-097 | `kit verify` of a big `code` kit takes half an hour with no progress | architecture | | the speed project; part a fixed (plan 41: pages at once, progress line), left: less work per page |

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
| KB-004 | The kit's `Search` has only a hidden label, and the checks flag it | bug | C2 | label; fixed in code, its own case not seen in the lab |
| KB-021 | The kit's own `Search` always gets `ux/visible-label` | bug | C2 | label; part b: a system's own hidden labels; part a fixed |
| KB-008 | `ui/line-length` on a kit component's paragraph gives the kit hint, which hides the count (read 2026-12-01: the rule is right, the kit's measure is `KB-103`) | bug | | fixed in code, the new message not seen in the lab |
| KB-023 | `a11y/contrast-unsure` names the wrong cause for symbols | bug | | names; fixed in code, its case not seen in the lab |
| KB-026 | A scroll container reads as clipped text | bug | | two rules; part b fixed |
| KB-048 | A kit's own hover and focus colours are `fix` findings of the draft | bug | | owner; fixed in code, its case not seen in the lab |
| KB-070 | `a11y/label-content-name-mismatch` counts a tree item's subtree | bug | | owner; fixed in code, its case not seen in the lab |
| KB-053 | `ux/protected` misses text past the 80th character | bug | | protected; fixed in code, not seen in the lab |
| KB-054 | `ux/protected` does not count a `<summary>` as an action | bug | | protected; fixed in code, not seen in the lab |
| KB-056 | `ux/protected` lets a one-word action name match any sentence | bug | | protected; a missed finding; fixed in code, not seen in the lab |
| KB-057 | `ui/page-overflow` names only `<html>` | bug | | names; fixed in code, its case not seen in the lab |
| KB-073 | `ds/unknown-prop` on the props a kit hands to its own render prop | bug | | unknown prop; fixed in code, its case not seen in the lab |
| KB-083 | `ds/unknown-token` reads an interpolated name as a token | bug | | part b: the same in `kit verify` `tokens`; both parts fixed in code, no lab case |
| KB-101 | `ux/error-recovery` misses every action inside a form in `main` | bug | | also `ux/empty-next-step`; fixed in code, no lab case |
| KB-112 | `ui/covered-popup` on menus that are on top in a fresh page | bug | | not reproduced yet |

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
| KB-001 | Press pass: a button that leaves the page ends the pass silently | bug | a clean check that pressed almost nothing; fixed in code, not seen in the lab |
| KB-015 | No check sees sections whose content starts at different left edges | limitation | fixed in code, not seen in the lab |
| KB-016 | No check sees a word broken inside itself, or a squeezed table column | limitation | two rules; fixed in code, not seen on its draft |
| KB-017 | The check sees only the first view of each state | limitation | 15 of 16 articles never read; fixed in code, needs a `--deep` run on its draft |
| KB-020 | No check sees content through a gap under a sticky bar | limitation | needs one scroll; fixed in code, not seen in the lab |
| KB-042 | The `ds` usage rules never see what only a control shows | limitation | fixed in code, not seen in the lab |
| KB-059 | No rule notices sixty menu buttons all named "Options" | limitation | parts b, c: notes a learner should write; part a fixed |
| KB-061 | A form the browser refuses to send passes every check | limitation | part b: a learner's note; part a fixed in code, not seen in the lab |
| KB-086 | A popup panel can paint under the fields after it | limitation | part b: W11 forbids the portal that fixes it; part a fixed in code, not confirmed in the lab |

**Acceptance.**
- `KB-001`: a pass that stops early says so, with the control that left the page and how many were not used. A check is never clean because it stopped.
- `KB-017`, `KB-042`, `KB-061`, `KB-086a` and `KB-001` are one design: what a "visit" is, which controls open one, and how many are followed. Each new pass has a cap, and the report says what the cap left out.
- Each new rule has a fixture built from the draft the defect was seen in, and fires on it.

**Measure.** Each of the nine defects is found by `check` on the draft it was seen in. The time of a normal check on the showcase drafts grows by no more than a fifth; anything heavier runs only with `--deep`.

**Regression.** Fixture pages under `test/fixtures/checks/` and the press pass tests; the check time recorded in group 12.

## 08. Visual editor and studio

| Id | Finding | Kind | Notes |
| --- | --- | --- | --- |
| KB-014 | The start page says "5 to fix", the draft page opens with nothing to fix | bug | fixed in code, the studio check by hand is missing |
| KB-028 | A fixed overlay example gets no preview | bug | related to `KB-096`: a part fixed to the window; fixed in code, previews not made again in the lab |
| KB-047 | The editor cannot edit anything inside a section's part files | bug | the owner's decision on R-COMPOSE-1 first; fixed in code, the editor by hand on a lab draft is missing |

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
| KB-032 | Compose: one maker per section, with no rule for a big section | limitation | |
| KB-045 | R-SLOP-20 against a kit whose own component is uppercase | limitation | a rule's wording |
| KB-080 | The skills stop after two fix rounds and never ask | limitation | the owner's word of 2026-11-30 |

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
| KB-007 | Images in styles are always inlined, so a draft cannot lazy-load them | limitation | R-COMPOSE-26; fixed in code (rule text), needs an eval case |

**Acceptance.** Each has the owner's decision written down first. `KB-018` only with an ADR that says what the frame may load, with the sandbox and the frame key. `KB-007` with one rule for a picture that comes from data.

**Measure.** The showcase gallery loads its pictures as the page scrolls; a draft shows another prototype live, if the ADR allows it.

**Regression.** The response-header tests of the studio's security checks; a build test with an `<img>` from `../img/`.

## 12. Full regression and release

**Holds:** one finding of the gate itself. It is the last gate.

| Id | Finding | Kind | Same cause | Notes |
| --- | --- | --- | --- | --- |
| KB-156 | The stage-one end-to-end test runs out of time inside the whole gate | investigation | | twice in plan 45; passes alone; blocks point 1 below |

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
| C1 | KB-076, KB-087 | esbuild prints line 1000 as `1e3`, and the sites reader takes only digits |
| C2 | KB-004, KB-021a | the built-in kit's `Search` hides its label, and `ux/visible-label` reports it |
| C3 | KB-040, KB-065 | `tokens` reads a colour through a canvas, which stores premultiplied channels |
| C4 | KB-033, KB-064, KB-039b | the catalog page and `kit verify` draw only the default theme |
| C5 | KB-029, KB-030 | no learner rule asks for the system's base stylesheet or app wrapper |
| C6 | KB-093, KB-069b | a static original cannot show a state that script sets |
| C7 | KB-027, KB-031, KB-035, KB-043c, KB-049b, KB-049c | a kit holds only components, so no function, hook or helper import, in a draft or an example |
| C8 | KB-074, KB-043d, KB-037e | token types stop at six, and `breakpoints` at four values |
| C9 | KB-077, KB-084, KB-068f | an original page loads the shared sheets and the sheets of its `data-kv-scope` names, and nothing else |
| C10 | KB-038, KB-037c | a system's style props cannot be said once for the whole kit |
| C11 | KB-043a, KB-049d | `polymorphic` holds one prop, and a component may take both `as` and `asChild` |

## Families: one symptom or one acceptance rule, different causes

- **Unknown prop** (`ds/unknown-prop` or `ds/bad-value` on valid code): `KB-037`, `KB-038`, `KB-044`, `KB-073`, `KB-081`. Four causes: props a root passes on, a kit-wide style-prop set, props that arrive through a render prop's spread, and a written kit with no `styling`.
- **Owner** (a kit's own element blamed on the draft): `KB-048`, `KB-067`, `KB-070`, `KB-021b`, and in part `KB-046`.
- **Names** (a finding a person cannot act on): `KB-011`, `KB-023`, `KB-057`, `KB-071`, `KB-072`.
- **Label** (`ux/visible-label`): `KB-004`, `KB-021`, `KB-046`, `KB-055`.
- **Protected** (`ux/protected`): `KB-053`, `KB-054`, `KB-056`.
- **A part fixed to the window:** `KB-028` (no preview) and `KB-096` (no fair comparison).
- **One view per state:** `KB-001`, `KB-017`, `KB-020`, `KB-042`, `KB-061`, `KB-086a`.
- **A learner's note is missing:** `KB-059b`, `KB-059c`, `KB-061b`.

## Findings with parts

| Finding | Parts |
| --- | --- |
| KB-016 | a: a word broken inside itself. b: a squeezed table column. |
| KB-019 | a: `ux/state-shift` on a footer. b: `ux/current-page` on a footer `nav`. |
| KB-021 | a: the built-in kit's `Search`. b: a learned system's own hidden labels (Carbon), one of them a `fix`. |
| KB-026 | a: `ui/clipped-text`. b: `a11y/focus-hidden`. |
| KB-027 | a: functions and hooks. b: a draft cannot import `dayjs`. |
| KB-037 | a: a string union that also takes any string. b: theme-key unions. c: style props and responsive values. d: L31i does not describe a theme of plain string props. e: `breakpoints` allows 4 values. |
| KB-039 | a: a theme's attributes go on `<body>`, Chakra needs `<html>`. b: no verify step draws another theme. |
| KB-043 | a: `as` and `asChild` together. b: a component that renders no element cannot take style props. c: helpers that build a component's value. d: no shadow type, 4 breakpoints, spacing steps with a dot. e: no gap reason for plumbing, and `kit exports` counts it as open. |
| KB-044 | a: HTML attributes and events of a component's root. b: `role` is not in `OPEN_PROP`. c: a kit with no event props passes `kit verify`. |
| KB-047 | a: part files. b: a frame at a desktop width opens with every prop locked, and only a tooltip says why. |
| KB-049 | a: no type for an array prop. b: an example cannot show another library's output. c: hooks and variant functions. d: whether `asChild` is `polymorphic`. e: a line on bare packages and `resolve`. f: L31 and L32 exclude each other, and the error names the wrong thing. |
| KB-050 | a: the token. b: no check reports a 1 px divider that cannot be seen. |
| KB-059 | a: a rule for many controls with one name. b: a note on a name prop that is not the obvious one. c: a note on a component that throws on an interactive child. |
| KB-061 | a: a pass that fills and sends each form. b: a note on a default that clashes with a sibling prop. |
| KB-068 | a: W20 against the schema and W55. b: W11 and a family across files. c: W54's `data-kv-slot` cases. d: a component built on another, a group that passes props down, W42 and nested components. e: a component with no single root. f: W46 against W54, and which sheets the original page loads. g: which name a shared root carries. h: a part that is a gap. |
| KB-069 | a: a state only a DOM property sets. b: the states a framework sets at run time. |
| KB-082 | a: `kit verify` asks whether each font loaded. b: `check` reports an element whose first family did not load. |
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
- `KB-077`, `KB-084`: the compiler knows which sheets each component's markup needs.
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
- `KB-004` / `KB-021`: a hidden label inside a kit component is the system's choice, not the draft's: `ux/visible-label` does not report it, for every kit.
- The main session's calls, said to the owner: `KB-063`, the option `theme` may hold every theme the kit lists; `KB-047`, checked against plan 36's part-file editing before any work.
