# kitvas bugs found while using it

**Count (2026-12-29):** 0 open · 0 fixed in code, to confirm in the lab · 4 fixed, not committed · 386 fixed, confirmed and removed (in git).

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-384); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

## Fixed

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Another 101, confirmed in the lab or committed by 2026-12-24, were removed after commit `31074491`, so no entry waits here now. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.

### KB-384: a kit learned from a website cannot load its font, and the messages send the agent the wrong way

- **What happens:** the font check of `kitvas kit verify` says "add its package to the kit's style imports". The agent does that, and the next run fails at `schema`: "a written kit imports its own files, \"components/<Name>\"". Every later step is skipped, so the look scores are gone too. An `@import` of the same sheets at the top of `styles/page.css` passes the schema, and the font is still reported as missing.
- **Seen in:** the kit `allegro` (`web:`, fonts Inter, Open Sans and Roboto from `@fontsource`), kitvas-lab, 2026-12-29. The same rule holds for Figma, screenshot and `code` kits.
- **Cause:** `moduleKind` (`src/kit/domain/sources.ts`) lets a written kit import a package only when `runtime.packages` lists it, and nothing says so. `kitIssue.importNotKitPath` names only `components/<Name>`, `kitIssue.fontMissing` leaves `runtime.packages` out, and W3 of `reference/write-kit.md` tells the agent to keep `runtime.packages` as `kit new` wrote it. No rule there says how a written kit gets a font. Sass leaves an `@import` of a `.css` file as it is, so the built sheet asks the browser for a file that is not there.
- **State:** fixed, not committed. The code already took a listed package, so only the words changed: the three messages (`kitIssue.importNotKitPath`, `kitIssue.fontMissing`, `checkHint.uiFontMissing`) name `runtime.packages` and `runtime.styles.imports`, W9 of `reference/write-kit-base.md` says how a written kit gets a font and that an `@import` loads nothing, and W3 allows it. Test: `test/kit/written-kits.test.ts`. Confirmed in kitvas-lab, 2026-12-29, on a small trial kit with the same font: listed and imported, every step passes and no font is reported.

### KB-382: a learned kit misses the app's dark scheme and nobody says so

- **What happens:** `kitvas kit compile` reads the tokens of the scheme the app starts in. When nothing else is open, the learn skill starts no learner, so the dark theme is never written and the report does not name it. A draft with a look of its own then stays light while the app's dark switch darkens the app's frame alone.
- **Seen in:** the kit `rachmistrz` (an app on Mantine, `src/web`), rachmistrz-proba, 2026-12-28.
- **Cause:** the compile's answer has no word for a second scheme it saw (here `data-mantine-color-scheme` in the imported styles), and step 8 of `skills/learn/SKILL.md` asks for a learner only when `root.open`, `unstyled` or `missing` name something.
- **State:** fixed, not committed. The trial of `kit compile` names each other colour scheme the styles hold (`trial.schemes`, `readSchemes` in `src/checks/adapters/browser/playwright-vars.ts`), and the learn skill starts a learner for it. Tests: `test/checks/adapters/browser/inspect-root.test.ts`, `test/kit/compile/trial/compile-trial-tokens.test.ts`. Confirmed on a copy of the same app, 2026-12-29: 18 components of `src/web/ui` compiled, `trial.schemes` is `[data-mantine-color-scheme="dark"]`.

### KB-383: a rework with a theme of its own cannot be written as the skill says

- **What happens:** `kitvas layout` and `kitvas context` answer that `src/json/options.json` is not valid, so the makers cannot start.
- **Seen in:** the ten sketches of a rebuild of a shop's home page, kitvas-lab, 2026-12-29.
- **Cause:** `skills/compose/directions.md` (3) and `skills/rework/scope.md` ("The page's own look") give the option `theme` one value, `own`, when the page has no dark scheme. `OptionSchema` (`src/drafts/domain/options.ts`) asks for `MIN_VALUES` = 2 of every option.
- **State:** fixed, not committed. `theme` may hold one value, and the studio draws no switch for an option with one. Tests: `test/drafts/domain/options.test.ts`, `test/studio/pages/draft/options-menu.test.ts`. Confirmed in kitvas-lab, 2026-12-29: the same draft with `own` alone passes `kitvas layout` and builds.

### KB-381: two texts that overlap under wider text spacing stop the whole check

- **What happens:** `kitvas check` ends with `INTERNAL`, "Missing message: checkHint.a11yTextSpacingPair", and gives no findings and no `checks.json`.
- **Seen in:** a sketch of three looks with narrow columns in rachmistrz-proba, 2026-12-28. In the code since 1.3.0.
- **Cause:** `a11y/text-spacing` (`src/checks/domain/rules/a11y.ts`) built the hint's key from the pair's message, and only the rule's own hint has a text.
- **Fixed by:** the pair takes the rule's hint, as the other rules with two messages do. Test: "text-spacing names two texts that overlap, with a hint that has its text" in `test/checks/rules/a11y.test.ts`.
- **State:** fixed, not committed. The same sketch is checked again after the fix.
