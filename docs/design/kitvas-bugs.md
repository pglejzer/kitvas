# kitvas bugs found while using it

**Count (2026-12-24):** 0 open · 23 fixed in code, to confirm in the lab · 0 fixed, not committed · 357 fixed, confirmed and removed (in git) · 3 known from before.

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-377); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

None is open.

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

### KB-338 · R-COMPOSE-45 left a kit control with no way to carry its name outside kitvas UI

- **Seen:** 2026-12-13, kitvas-lab, drafts `revenue-overview-mui`, `revenue-overview-shadcn` and `product-page-shadcn` v1 (kits `mui`, `shadcn-ui`).
  - R-COMPOSE-45 (`reference/compose.md:52`) says `id`, `aria-*` and `title` go, with a kit other than kitvas-ui, "only on plain elements or where the context lists them", and "No other `id` attributes". R-COMPOSE-22 asks every control for a visible label or an `aria-label`, and a field's label needs the control's `id`.
  - Makers wrapped kit controls in a plain `div role="group" aria-label` or a `fieldset` to carry the name (a group around the component's own group); put `id` on an input component for its label's `htmlFor`, against the rule; put `aria-label` on a toggle group only because the kit's own example does it. Each named the conflict in its report.
- **Cause:** the check already treats a prop that the element carrying the component takes as a rest prop and skips it (`src/checks/domain/page/usage.ts`), so the components pass these attributes to their element. The rule and the context did not say so.
- **Fix:** R-COMPOSE-45 (`reference/compose.md:52`) now allows `id`, `aria-*` and `title` on a kit component to name it or tie its label, says the check catches one that drops them, and forbids a wrapper group only to carry a name.
- **Closed:** by the rule text (no code); `test/guards/rules-budget.test.ts` passes.
- Confirm: the next compose in kit `mui` or `shadcn-ui`; makers name controls on the component, with no wrapper group.

### KB-333 · Putting a draft into a project was sometimes done by hand, without the hand-off skill

- **Seen:** 2026-12-10, eval `handoff/code-app-b` ("Put the draft "shop" into this project as a page at /shop…", a small Flask project): in 2 of 4 runs no skill was loaded; the model read `.kitvas/drafts/shop` and wrote the template, the route and the styles itself, with no brief, no fitter and no record. Of the runs with the skill, one ran `python3 -c ast.parse` although the person skipped the scripts and said "app.py still parses", one left out the words "not compared", two left out the stack.
- **Cause:** the hand-off skill's description named the task but not its size, so a small page read as too small for a skill. `skills/handoff/code.md` C6 said nothing about a stand-in for skipped scripts; C8 asked for "not compared" only when no address was given, and put the stack last in a long sentence.
- **Fix:** the description adds "even one small page or template, never by copying the draft's files by hand". C6: scripts the person skipped get no stand-in (no parse, lint or build of your own) and no claim that the result parses or builds. C8: the report opens with a line naming the stack, and says "not compared" in those words.
- **Closed:** by the eval, red first: the skill was loaded in 2 of 4 runs before, in 12 of 12 after (two probes of 6, traces read). The case passed in 7 of 12; of the rest, three answers stated every point and failed on judge votes, two left out the stack line.
- **Confirm:** the next eval run of `handoff/code-app-b`.

### KB-330 · A code hand-off could not take away the files its result made unneeded

- **Seen:** 2026-12-10, handing the seven Object-look drafts into kitvas-page: the files the new pages replaced had to be found and deleted by hand.
- **Cause:** a fitter has no tool to delete a file, its report (`FitReportSchema`, `src/handoff/domain/code/fit.ts`) had no place to name one, and `skills/handoff/code.md` had no step for them. R-FIT-25 put a fresh project's unused demo files under `open`, as prose.
- **Fix:** the report has `remove`, the paths inside the scope the result makes unneeded. `readFit` refuses a path that leaves the project (`HANDOFF_OUTSIDE`), a protected one (`.git/`, `.env*`, a lockfile) and one outside the write set (`HANDOFF_INVALID`, `at: remove.N`). Rule R-FIT-26 (`reference/handoff-code.md`) and `agents/fitter.md` tell the fitter to list them; step C4b of `skills/handoff/code.md` shows the list and deletes each file on the person's yes. R-FIT-25's demo files now go under `remove`. Any stack: the list holds paths only.
- **Closed:** `test/handoff/code/fit.test.ts` (a new test for `remove`; the full report carries one) and `test/cli/handoff/handoff-code.test.ts`, red first: 8 failed on the old schema, 20 of 20 pass on the new.
- **Seen in the lab (2026-12-24):** `returns-primevue` handed off over a Vue page made of parts, two of which the new screen has no use for: `fit.json` and `handoff changes` list exactly those two under `remove`, the fitter left them in place, and nothing in the new page names them.
- **Confirm:** the skill asks before it deletes them (a hand-off with a person).

### KB-329 · `handoff compare` shot a page before its code and its data had come

- **Seen:** 2026-12-10, `handoff compare` of kitvas-showcase-demo against kitvas-page at localhost:3000: the site's shot showed "Loading the prototype…", and at 390 px the compare page still showed its 1280 layout. In a browser 5 to 6 s after `load` both pages were right.
- **Cause:** `openGuarded` (`src/checks/adapters/scan/playwright-scan-view.ts`) waited for `load` and then a fixed `SETTLE_MS` (2 s). A page that fetches its code or its data after `load` (a dev server building on the first request, a page drawn in the browser) had not drawn yet. Then the guard of that visit (`guardRequests`, `playwright-scan-policy.ts`) closed every web socket unjudged; and since the routes answer the page, the browser takes it for a public page and blocks its sockets to this machine anyway (Local Network Access, `net::ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`). A Next dev server's page does not hydrate before its own socket is open: kitvas-page's demo stayed at "Loading the prototype…" and its 1280 layout for good (a page probe: no socket, no hydration; the same visit without the guard, both). The website scan uses the same visit.
- **Fix:** after `load` the visit waits until the page has had no request open for 500 ms (`networkidle`), at most `QUIET_MS_MAX` (15 s, `src/checks/domain/scan/scan-facts.ts`); a page that never goes quiet is read when the wait ends. The settle and the scroll follow as before. A web socket is judged by the same policy as a request (`ws:` as `http:`, `wss:` as `https:`) and connected when it is allowed, so a dev server's socket on loopback opens and one to a refused address stays closed; the guard grants the context `local-network-access`, since the policy has judged every request and socket already. Any page and any framework: both read the network only.
- **Closed:** `test/e2e/match.e2e.test.ts`, "a page is shot once what it still fetches has come and been drawn": the fixture `test/fixtures/handoff/page/late.html` draws its band after a fetch the server answers in 4 s; and "a page is shot once its own web socket on an allowed address is open": `socket.html` draws its band when its socket to the test server opens. Each red on the old visit, green on the new.
- **Confirm:** in the lab, `handoff compare` of kitvas-showcase-demo against kitvas-page: the site's shot shows the prototype, and at 390 px its narrow layout.

### KB-328 · `handoff compare` cut the person's page at 16 000 px while the draft's shot is whole

- **Seen:** 2026-12-10, `handoff compare` of kitvas-changelog against kitvas-page's `/changelog` at 390 px scored 36.9 for two pages that look the same: the draft's shot was whole, the site's stopped at 16 000 px.
- **Cause:** `shootIn` (`src/checks/adapters/images/playwright-match.ts`) clipped its full-page shot at `SHOT_HEIGHT_MAX`, while the reference, the check's `filled-<width>.png`, is shot whole in parts. The size part of the score read a shorter page.
- **Fix:** `wholeShot` (`src/checks/adapters/browser/tall-shot.ts`) shoots any page whole in the check's parts and joins them; `handoff compare` and the check's `takeShot` share the parts. `SHOT_HEIGHT_MAX` is gone; `matchScale` still scales both images to `PIXELS_MAX`.
- **Closed:** `test/e2e/match.e2e.test.ts`, "a page taller than one capture is shot whole, as the draft check shoots its reference": a 20 000 px page (`long.html`) was kept as 1280x16000 on the old code and is 1280x20000 on the new.
- **Confirm:** in the lab, the compare of kitvas-changelog at 390 px against kitvas-page scores as the pages look.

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

### KB-028 · A fixed overlay example gets no preview (antd Modal, Tour)

- `kit previews` wrote no picture for antd `Modal` and `Tour`: both draw in `position: fixed` outside the example's box, so the Insert pane and the kit page's first picture have nothing for them. They render fine (shot from the catalog page by hand, 2026-11-30).
- Fixed in code by plan 36 (2026-12-01): an example whose own box is empty is shot by the union of what it drew (a part fixed to the window), cut to the viewport, and the previews format number went up so older previews are made again (`src/checks/adapters/images/playwright-shoot.ts`, `src/checks/domain/kit/previews.ts`); tests: "an example whose own box is empty is shot by what it drew: a part fixed to the window", "an example that draws nothing at all still fails, and says it rendered no element", "a part fixed to the window and larger than it is cut to the window" (`test/checks/adapters/images/playwright-images.test.ts`), "the shot of an example that draws a fixed part changed, so older previews are made again" (`test/checks/kit/previews.test.ts`); not closed: `kit previews` was not run again for antd `Modal` and `Tour`, and no picture of them is in either ledger.
- Confirm: the antd kit, `kit previews` again: `Modal` and `Tour` each have a picture.

### KB-090 · W9a's page sheet is outside every CSS layer, so a Tailwind kit's reset kills every padding and margin utility

- **Seen:** the Flowbite Svelte kit's first `kit verify` (2026-12-01). The `original` step had 3649 findings. Most are padding 0 against the original's, and the sizes and places that follow: `Button.1` 20 px high against 40 px, `Badge.1` padding 0 against `2px 10px`, `Alert.1` padding 0 against 16 px.
- **Cause:** W9a asks for "the source's own reset of every element (`*`)" in `styles/page.css`. The base tailor wrote `* { box-sizing: border-box; margin: 0; padding: 0 }` as plain CSS. Tailwind 4 puts its utilities in `@layer utilities`, and a rule outside any layer beats every layered rule whatever its specificity. So `px-5 py-2.5` never reaches the button. The catalog's CSS (`catalogCss` in `src/render/app/build-catalog.ts`) puts the page sheet after the utilities, unlayered. A draft on the kit gets the same.
- **Effect:** every Tailwind kit with a page sheet loses all its spacing utilities in the catalog, in `original` and in every draft. Nothing tells the tailor: `tokens` passes, and the findings look like the copy's fault.
- **Wanted:** W9a says that for a Tailwind source the reset is Tailwind's preflight, and the page sheet holds only the `html` and `body` rules inside `@layer base`. Or kitvas puts the page sheet in `@layer base` itself when the kit has `runtime.styles.tailwind`.
- **Code:** `reference/write-kit.md` (W9a), `src/render/app/build-catalog.ts` (`catalogCss`), the draft's style build in `src/render/`.
- Fixed in code by plan 40 (2026-12-02, committed 0fdb893 to fb90c6f): rule text only. W9a of `reference/write-kit-base.md` says that for a source built on a utility framework that brings its own reset, the page sheet holds only the `html` and `body` rules, inside the framework's base layer, with no reset of every element. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.
- Confirm: an eval case for W9a (the owner runs it); a Flowbite Svelte kit learned by the rules alone, `kit verify`: `Button.1`, `Badge.1` and `Alert.1` keep their padding.

### KB-248 · A check's build and the studio's live build of the same version break build/img

- **Seen:** 2026-12-06, kitvas-lab, while updating the kitvas.com drafts. `kitvas check kitvas-showcase` (CLI) failed with INTERNAL "ENOTEMPTY, Directory not empty: ...\kitvas-showcase\v1\build\img" while the studio was running. The next `kitvas check` skipped the build (its stamp `build/json/build.json` matched), so `build/img` kept 135 of the 203 files of `src/img`, and the check reported 9 false `runtime/request-failed` fix findings ("build/img/author-profile--card-640.webp could not be loaded (Not Found)").
- **Cause:** not proven. Likely two processes, the CLI check and the studio's live builder (`src/studio/live/builder.ts`), built the same version at once. The images step removed the folder and then copied it, so a build that stopped between the two left a part of the folder.
- **Fixed in code (2026-12-06, 727627c):** a build that finds its cached result still brings `build/img` level with the source: it copies new or changed images, removes stale ones and never empties the folder. Tests: `test/render/build-draft.test.ts`, `test/render/adapters/node-build-fs.test.ts`.
- Confirm: in the lab, run a check while the studio's editor has the same version open, then open the draft: every image shows.

### KB-296 · A part of a list row that shows the row's data cannot leave the page, nor change in one row

- Seen by the owner (2026-12-08) on `email-client-fluent` in the lab: dragging a row's avatar onto the board was refused ("It uses names that do not exist there."), while a nav link of another draft left. He wants it to work, and to hide or restyle the avatar in one row.
- Why: the avatar reads its row's props (`person.name`, `p.compact ? 24 : 32`), which no thing on the board has. ADR 0072's "This item" reads the key from a list in the element's own file, and this row's list and `key` are in another file.
- Fixed in code (2026-12-08, ADR 0145): the drag gives a detached copy with the values of the row pressed, read from the page (`client/frame/edit/copy-reads.ts`) and written as literals by the server (`src/edit/domain/carry/literals.ts`). The thing keeps `origin`, and Put back puts it over the original with each untouched value's expression back. Properties offers "This item" for such a part, with the row's key told by the page (`rowClassAt`). Tests: `copy-reads.test.ts`, `literals.test.ts`, `detach.test.ts`, `item-class-row.test.ts`, `inspect-row.test.ts`, `item-class-apply.test.ts`, `origin.test.ts`, and the carry sweep's `Roster` fixture.
- Confirm: in `email-client-fluent`, dragging one row's avatar onto the board gives an avatar with that sender's name and size, and every row keeps its own. Put back gives the rows back as they were. With This item on one row's avatar, Display none hides it in that row only.

### KB-291 · The walk keeps the 1280 px states of an example the time cut off at 390 px

- **Seen:** 2026-12-06, plan 45, read in the code while the walk's time was raised (ADR 0140); not met in a measure since.
- **Cause:** in `src/checks/adapters/reference/playwright-walk.ts`, inside `inWindows` (about line 335), `if (Date.now() > until || dropped.has(example.key)) continue;` skips an example once the time is out but does not drop it. Its states from the 1280 window stay, and the 390 window has none, while the doc of the walk says an example it does not reach is not walked.
- **Wanted:** an example the time cut off in any window is dropped, as `dropExample` does for one that fails.
- Fixed in code (2026-12-08): the walk drops an example the time did not reach in any window, as one whose walk failed, so no 1280 px states stand for an example cut off at 390 px (`inWindows` in `src/checks/adapters/reference/playwright-walk.ts`). Tests: "an example the time cut off in a later window keeps none of the states the earlier window walked", "an example walked in every window in its time is kept" (`test/checks/adapters/reference/playwright-walk.test.ts`).
- Confirm: a reference run whose walk runs out of time keeps no states for the examples it did not reach in the last window.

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
- **Fix:** part a (plan 40, 2026-12-02): `data-kv-prop-<name>` sets a DOM property once the page has loaded ("a named DOM property is set before the page is measured, and its attribute is gone", `test/checks/original/page.test.ts`). A state only the copy's script sets is no longer held against a static original. Part b (2026-12-09, written kits; the compiled side was closed by ADR 0129): an original names the classes the framework adds while focus is inside with `data-kv-focus-class="<class>"`; the original page's loader adds them on focus, removes them on blur and removes the attribute; rule W55 says so (`src/checks/domain/kit/original-page.ts`).
- **Closed:** "a focus class named on an element is added on focus and removed on blur, and its attribute is gone" (`test/checks/original/page.test.ts`); "a class named by data-kv-focus-class stands while focus is inside: the original focus frame equals a copy that shows the look with :focus-within" (`test/checks/original/live-measure.test.ts`). Eval: `evals/learn/code-family`, grader `focus-class`.
- **Confirm:** on a written kit with a focus class, `kit verify`: the focus step no longer differs where the framework adds the class.

## Fixed

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Another 101, confirmed in the lab or committed by 2026-12-24, were removed after commit `31074491`, so no entry waits here now. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.

## Known from before (in the memory file `kitvas-next-steps`)

- `nestInRoot` (review 2.7, second half).
- After the undo of a step that made the selected element, the props panel asks about the gone id: two 404 lines in the console.
- `playwright-press.test.ts` "the press pass tells what each kind of control did" went red 3 of 3 times beside a running carry sweep; green alone.
