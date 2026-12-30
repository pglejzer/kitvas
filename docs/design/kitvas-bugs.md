# kitvas bugs found while using it

**Count (2026-12-30):** 0 open · 0 fixed in code, to confirm in the lab · 14 fixed, not committed · 390 fixed, confirmed and removed (in git).

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-398); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

## Fixed

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Another 101, confirmed in the lab or committed by 2026-12-24, were removed after commit `31074491`, and KB-381 to KB-384, confirmed on 2026-12-29, after commit `2a4ae38e`. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.

### KB-398: a link inside a web component leaves the prototype

- **What happens:** in the studio a link to another page never leaves the prototype. One that a web component holds in its open shadow root does, and the player does not say that it was pressed.
- **Seen in:** the reading of the code for the links between pages of a draft, 2026-12-29.
- **Cause:** outside a shadow root `event.target` is its host, so `closest('a[href]')` finds no link.
- **State:** fixed, not committed. `client/frame/page/links.ts` and `press.ts` read the link from the event's composed path (`pressedOf`). Tests: "the frame keeps its page on a press on a link inside an open shadow root" in `test/client/frame/page/links.test.ts`, and the last case of "the catch stops a keyboard click and a link's own navigation" in `press.test.ts`. Confirmed on a draft of a kit of web components (Ionic), 2026-12-30: a link in the shadow root keeps the prototype on the draft page and its handler runs, the player opens the next screen, and outside the studio the same press leaves the page. A link in a closed shadow root cannot be found.

### KB-397: the deep check opens no view of a kit that stops the click

- **What happens:** `check --deep` presses the links a page answers itself and checks what they show. With a kit whose links stop the click on its way, none is opened, and nothing says so.
- **Seen in:** a draft with six pages in a kit built on React Aria, kitvas-lab, 2026-12-29.
- **Cause:** the pass learned from a listener on the window whether the page had answered, and the click never reached it.
- **State:** fixed, not committed. The pass sends the click itself and reads the answer of `dispatchEvent` (`clickLink` in `src/checks/adapters/facts/playwright-views.ts`). Test: "a link the page handles opens a view when the press is stopped on its way or its answer hidden" in `test/checks/adapters/facts/playwright-views.test.ts`.

### KB-396: the check cannot see a scrollbar the browser draws

- **What happens:** a row of links that does not fit gets `overflow-x: auto`, and the browser draws its own scrollbar under it, a white strip across a dark bar. No finding, and no shot shows it.
- **Seen in:** the header of a reworked product page at 878 px, kitvas-lab, 2026-12-29.
- **Cause:** Playwright starts a headless browser with scrollbars hidden, so shots and measured boxes have none, and no rule asks about it.
- **State:** fixed, not committed. The review rule `ui/browser-scrollbar` names a row of links, buttons or tabs that scrolls sideways with its scrollbar shown (`readScrollbars` in `src/checks/adapters/facts/playwright-facts.ts` reads what CSS says, since the browser of the check draws none). Tests: "browser-scrollbar: a row of links that scrolls with the scrollbar shown is reported once" in `test/checks/rules/ui-edges.test.ts`, "a row that scrolls with its scrollbar shown says by how much, a hidden scrollbar says nothing" in `test/checks/adapters/facts/playwright-facts-text.test.ts`. Confirmed on a copy of the same product page with the scrollbar shown, 2026-12-30: one finding, on that row, at 390, 600 and 768 px; the page that hides it has none.

### KB-395: kitvas does not find the width at which a page changes its layout

- **What happens:** a kit learned from a website and a reworked page switch to the phone's layout at 768 px, whatever the original does. The original kept its phone layout up to 969 px, so between 768 and 969 the draft showed a desktop header that did not fit.
- **Seen in:** the rework of a product page, kitvas-lab, 2026-12-29.
- **Cause:** `rework new` and `kit scan` look at 390 and 1280 px only. The widths of media queries are read, but not from a style sheet of another host, and nothing measures at which width the layout changes or what changes there.
- **State:** fixed, not committed. One more visit walks the page from 360 to 1920 px and halves each interval whose ends differ until the change stands between two pixels (`src/checks/adapters/scan/playwright-widths.ts`, ADR 0198). `rework new` writes `before/widths.json`, `kit scan` writes `source/web/widths.json`, each with a picture on both sides of a width, and the rules of the rework and learn skills take the widths from there. Tests: `test/checks/adapters/scan/playwright-widths.test.ts`, `test/checks/domain/scan/layout-widths.test.ts`, `test/cli/draft/rework.test.ts`, `test/checks/scan-kit.test.ts`. Confirmed on the same page, 2026-12-29: 970 px is found, with the bar at the foot that goes and the desktop's links that come, in 39 of the 45 seconds a visit may take.

### KB-394: a page nobody has seen between a phone and a laptop passes everything

- **What happens:** a layout that goes wrong only at a width in between (a picture at the left with an empty half beside it at 654 px) is found by nobody: not by the check, not by the look of the skill, not by the critic.
- **Seen in:** the rework of a product page, kitvas-lab, 2026-12-29. The person saw it at once in a window of 654 px, after a full check and a critic had passed the version.
- **Cause:** `kitvas check` writes shots at 390, 1280 and 1920 px. 768 is measured without a shot (ADR 0074), 1024 only with `--deep`, and nothing is visited between 390 and 768 (`visitPlan`, `src/checks/app/browser-checks.ts`). The skill's look and the critic are handed those three shots and no others.
- **State:** fixed, not committed. Every check of a screen visits 600, 768 and 1024 px too, runs the width rules there and writes a shot for each state, and the skill's look and the critic are handed them (`BETWEEN_VIEWPORTS` in `src/checks/domain/page/facts.ts`, ADR 0197). Tests: `test/checks/browser-checks.test.ts`, `test/cli/draft/check.test.ts`. Confirmed on the same draft, 2026-12-29: the shots at the three widths are there. Left as it is: a finding seen only at 600 or 1024 px has no pin on the canvas, as those of the deep widths today.

### KB-393: texts are stretched and lie on each other while an option changes what the page shows

- **What happens:** a value picked in the Options menu that puts other content on the page (another product, not another colour) stretches every element from its old box to its new one for 240 ms: words are squeezed, lines lie on each other, new parts are missing at first. It looks like a broken page.
- **Seen in:** a draft of a product page with ten products to switch between, kitvas-lab, 2026-12-29, on every switch at 390, 768 and 1280 px. About 150 elements move at once; the page is right when the motion ends.
- **Cause, measured:** `planMotion` (`client/frame/drag/motion/flip.ts`) scales every element that kept its id, also one whose words are others now, and only a switch of more than 400 parts (`MAX_MOVING`) fades as a whole.
- **State:** fixed, not committed. An element whose own words or picture are others now is a new element: it fades in at its place and is never stretched from its old box. When more than half of the contents in sight are new, the page fades as one (`client/frame/drag/motion/motion.ts`). Tests: `test/client/frame/drag/motion.test.ts`, `test/client/frame/drag/flip.test.ts`. Confirmed on the same draft in the studio, 2026-12-29: frozen at 60 of 240 ms, five switches at 390 and 1280 px play one fade of the page and no word is drawn out of its shape; before, up to 173 parts moved.

### KB-392: a link out of sight on the original is called missing when its word stands in a sentence

- **What happens:** the check of a rework names a link as missing that it could not find on the original either.
- **Seen in:** a shop's product page, kitvas-lab, 2026-12-29: a book far off in a shelf that slides, its name also in a sentence of the description.
- **Cause, measured:** the capture (`heldItems`, `src/checks/app/start-rework.ts`) took any text holding the words as the link, so it wrote it as held at 390 and 1280, while `reworkKept` asks for a link as an action.
- **State:** fixed, not committed. One function, `lookedFor` (`src/checks/domain/rework/rework.ts`), says how an inventory item is looked for, and both use it. Test: "a word in a sentence does not make the original hold a link out of sight" in `test/checks/rework/rework.test.ts`. Confirmed on the same page captured again, 2026-12-29: the link is held at no width, and the draft is no longer told that it is missing.

### KB-391: a lost link is counted as kept when a button opens something beside it

- **What happens:** `kept` (and `ux/protected` for an action) counts a link of the original as still there although the new page only has plain text with those words, so a lost link goes unnoticed.
- **Seen in:** a shop's product page, kitvas-lab, 2026-12-29: the last step of its path was plain text and counted as a link.
- **Cause, measured:** when something opens inside a block, the block's whole text is a line the page did not draw before, and `haystack` (`src/checks/domain/rework/rework.ts`) took every such line as the name of an action, which a longer name matches when it holds the words in order.
- **State:** fixed, not committed. `shownLines` says which of its lines name a control (`PageFacts.revealed.actions`), and only those count as action names. Tests: "the sentence of a block in which something opened is no name of a control" in `test/checks/adapters/facts/playwright-reveal.test.ts`, "a revealed line that names no control does not stand for a link that is gone" in `test/checks/rework/rework.test.ts`. Confirmed on the same draft, 2026-12-29: the plain text is named as missing, and once it is a link again it counts as kept.

### KB-390: a kit learned from a website has no motion

- **What happens:** drawers, questions that unfold, tabs and hovers of a learned kit jump from one state to the other, although the page they were learned from slides and fades. Bars that slide in on scroll are lost in a rework the same way.
- **Seen in:** a shop's kit learned from its website, kitvas-lab, 2026-12-29: no transition, no animation and no motion token in the whole kit. The live page has them on its drawers (300 ms), questions, tabs, links, round buttons and top bar. The person saw it, no check did.
- **Cause:** the scan reads the page at rest and takes its shots with `animations: 'disabled'` (`src/checks/adapters/scan/playwright-scan.ts`), and `reference/write-kit.md` has no word on motion, so neither the facts nor the rules ask for it. The `look` step compares stills and passes.
- **State:** fixed, not committed. The scan counts how a page moves, closed panels too (`motion` in `facts.json` and in `before/look.json`, `src/checks/adapters/scan/playwright-scan-styles.ts`), W8a of `reference/write-kit-base.md` and W14a of `reference/write-kit.md` ask for that motion in the tokens and the components, and `kitvas kit verify` says when a kit of pages that move has none (`lostMotion` in `src/checks/app/verify-kit.ts`). Tests: "how the page moves is counted, closed panels and pseudo-elements too" in `test/checks/adapters/scan/playwright-scan.test.ts`, `test/checks/verify/motion-note.test.ts`. Confirmed on the same shop, 2026-12-29: a new scan gives 16 motions, all of the site's own; its kit with the motion taken out gets the note, the kit with it gets none.

### KB-389: links in a phone's menu are called missing when the bar that opens it comes back after a scroll

- **What happens:** `ux/protected` names links as missing at 390 px although they stand in the menu that a button of the phone's bar opens, and the button says so (`aria-haspopup="dialog"`). Links whose name is an `aria-label` are called missing in any menu.
- **Seen in:** seven links of a shop's product page, kitvas-lab, 2026-12-29. Pressed by hand, all seven are in the open menu.
- **Cause, measured:** the page swaps the bar for another one while it is read down, so after a scroll the bar is a new element. `listOpeners` (`src/checks/adapters/facts/playwright-reveal.ts`) takes only elements the first walk numbered (`tools.index(element) !== -1`), and the focus pass has scrolled by then. The second half: `shownLines` there reads text only, never an accessible name. Shown apart on the same page: with a bar that stays, five of the seven are gone, and the two left are the ones named by an `aria-label`.
- **State:** fixed, not committed. `listOpeners` takes an opener the first walk did not number, and `shownLines` reads accessible names too. Test: `test/checks/adapters/facts/playwright-reveal.test.ts` with `test/fixtures/checks/reveal-swap.html`. Confirmed on the same draft, 2026-12-29: no `ux/protected` finding is left, and two more links are counted as kept.

### KB-388: a heading or a link broken by a line break reads as one glued word

- **What happens:** the inventory of a rework writes "Our projectscofinanced" for a link whose words stand on two lines with a `<br>` between. The check then says that the version lacks this link, although it is there.
- **Seen in:** the footer of a shop's product page, kitvas-lab, 2026-12-29.
- **Cause:** `textOf` in `src/checks/adapters/facts/playwright-inventory.ts` reads `textContent`, which holds nothing for a `<br>`.
- **State:** fixed, not committed. A `<br>` and a block give a space wherever a name or a text is read (`playwright-inventory.ts`, `playwright-facts-controls.ts`, `playwright-facts-text.ts`). Tests: `playwright-inventory.test.ts` and `playwright-facts-text.test.ts` in `test/checks/adapters/facts/`. Confirmed on the same page captured again, 2026-12-29: the link and its heading read with the space.

### KB-387: a rework loses what the original opens beside itself

- **What happens:** the version keeps every button and link of the original, but the drawers and dialogs behind them are gone: the layout calls them links that lead out. No finding says so.
- **Seen in:** the rework of a shop's product page with eleven such drawers, kitvas-lab, 2026-12-29. The person saw it, not the check.
- **Cause:** the capture presses nothing on a live page (`src/checks/app/propose-protected.ts`), and no step of `skills/rework/` asks what a control of the original opens, so nobody learns that something is missing. A control without an address of its own (a `button`, a link to `#`) is in the inventory and could be named.
- **State:** fixed, not committed. `kitvas rework propose` names the controls that act on the page (`acts`), the rework skill asks what each opens and writes it in the layout (`skills/rework/keep.md`, the `Opens:` line of step 5), and the check names a control that became a link (`ux/action-now-link`, `src/checks/domain/rework/rework.ts`). Tests: `test/checks/rework/rework.test.ts`, `test/cli/draft/rework.test.ts`. Confirmed, 2026-12-29: on the same draft the rule found a twelfth drawer that a walk by hand had missed; the eval case `rework/protected-list` asks what the buttons open in 3 of 3 runs.

### KB-386: a version in the menu opens the sketches with no word that it will

- **What happens:** on the page made from a picked sketch, "Version 1" in the version menu leads to the sketches page. The menu shows it as a version like any other.
- **Seen in:** a draft whose version 1 is ten sketches, kitvas-lab, 2026-12-29.
- **Cause:** a version of sketches has no draft page, so its address leads to the sketches (`src/studio/pages/routes.ts`), and the version menu (`src/studio/pages/editor/editor-bar.ts`) did not know which versions these are.
- **State:** fixed, not committed. The menu writes "sketches" beside such a version. Test: "the version menu says which version is sketches, since it leads to them" in `test/studio/pages/sketches/sketches-page.test.ts`. Confirmed in kitvas-lab, 2026-12-29: the menu of the same draft reads "Version 2 latest, Version 1 sketches".

### KB-385: the seventh studio tab never loads

- **What happens:** with six studio tabs open in one browser, every further one keeps loading until another is closed.
- **Seen in:** the ten sketches of a draft opened each in a tab, kitvas-lab, 2026-12-29. It holds for every studio page.
- **Cause:** each tab kept its own events stream open (`client/studio/live/live.ts`), and a browser opens at most six connections to one address over HTTP/1.1.
- **State:** fixed, not committed. All the tabs share one stream (`client/studio/live/shared.ts`, ADR 0196). Test: `test/client/studio/live/shared.test.ts`. Confirmed in Edge on a copy of the same draft, 2026-12-29: ten tabs load on one stream, and after the tab that reads is closed the other nine still load again after a build.
