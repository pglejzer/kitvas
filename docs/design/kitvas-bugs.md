# kitvas bugs found while using it

**Count (2026-12-25):** 0 open · 2 fixed in code, to confirm in the lab · 0 fixed, not committed · 380 fixed, confirmed and removed (in git) · 3 known from before.

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-379); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

None is open.

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

### KB-310 · Some elements could not be carried out to the board

- **Seen:** the owner's rule (2026-12-08): every element can be carried out, always, whatever the kit; one that cannot is a kitvas bug. The carry sweep on the fixture found refused a section's root (7), a branch of `&&` or a ternary (3) and JSX in a prop (1), and never sent the parts of a table (12) and the shapes of a drawing (3). Found by reading: an expression over 2000 characters, a spread `{...p}`, and a component type with no name written as `null`.
- **Fix (2026-12-09, plan 47):** a section's root, a branch of `&&` or a ternary, JSX in a prop, every part of a table and shape of a drawing carry out; a component type with no name is read as the tags it drew; an expression over 2000 characters is bounded only by the source an op carries; a spread `{...p}` is written as the props the page drew, given back by Put back.
- **Closed:** "a part of a table goes out as a thing like any other" (`test/client/studio/edit/board/across.test.ts`); "a part of a table, drawn once, moves out as any element and no note shows" (`test/client/studio/board/carry/carry-copy.test.ts`); "sections/Ledger:table/tbody/tr goes out inside its table or drawing by the same rule, with the rules of their classes, and back" and the `svg/g/circle` one, "a copy of an element that cannot move keeps its origin with no literal, stands in its parent, and Put back by origin gives the files back" (`test/edit/structure/stand.test.ts`); "the element a section returns, selected and pressed on its own area, is a rectangle that carries it out" (`test/client/frame/drag/press.test.ts`); "readCopy: an element with no name reads as the tags it drew, a wrapper as the name inside" (`test/client/frame/edit/copy-reads.test.ts`); "an expression of 3000 characters is written as its value and given back by Put back", "a spread that reads a prop is written as the props the page drew, and Put back gives it back" (`test/edit/carry/literals.test.ts`); "a part whose place reads a prop in an expression of 3000 characters carries out and comes back", "a part whose badge spreads its props carries out as the props drawn and comes back" (`test/edit/structure/detach.test.ts`).
- **Measured (2026-12-09):** the carry sweep in a browser on the fixture: 82 elements, 82 out, 0 refused, 0 failed.
- **Confirm:** `npm run sweep -- <lab project> <slug>` on a copy of a lab draft refuses nothing.

### KB-032 · Compose: one maker per section, with no rule for a big section

- Seen 2026-11-30 (`project-management-mantine`): step 4 of `skills/compose/SKILL.md` says "one `kitvas:maker` agent per section" and nothing else, so a whole app drawn as one section (shared state, about 11 part files under `sections/<id>/`) went to one maker, 14 steps in a row. Earlier the main agent split such sections by hand (the kitvas.com compare, demo and docs pages: two or three makers on one section) while the CRM went to one maker: the choice depends on the run, not on a rule. The learn skill has the shape that works ("everything": groups, fragment paths, `kit merge`). Compose could say: when a section lists more than a few part files, the main agent decides how many makers; the first writes `data.ts` and the section file with each part's props (the contract), then two or three write the parts in parallel, each owning its files.
- Fixed in code (2026-12-08), rule text: `skills/compose/SKILL.md` step 4 says a section of more than a few part files may be split: the first maker writes the two files named in `files` with each part's props, then two or three makers write the parts in parallel, each owning its files. No test in the gate covers the rule text; not closed: needs an eval case, which the owner runs.
- Confirm: an eval case for a section of many part files (the owner runs it).

## Fixed

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Another 101, confirmed in the lab or committed by 2026-12-24, were removed after commit `31074491`, so no entry waits here now. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.

## Known from before (in the memory file `kitvas-next-steps`)

- `nestInRoot` (review 2.7, second half).
- After the undo of a step that made the selected element, the props panel asks about the gone id: two 404 lines in the console.
- `playwright-press.test.ts` "the press pass tells what each kind of control did" went red 3 of 3 times beside a running carry sweep; green alone.
