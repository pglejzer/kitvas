# kitvas bugs found while using it

**Count (2026-12-25):** 0 open · 0 fixed in code, to confirm in the lab · 0 fixed, not committed · 382 fixed, confirmed and removed (in git) · 3 known from before.

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-379); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

None is open.

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

## Fixed

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Another 101, confirmed in the lab or committed by 2026-12-24, were removed after commit `31074491`, so no entry waits here now. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.

## Known from before (in the memory file `kitvas-next-steps`)

- `nestInRoot` (review 2.7, second half).
- After the undo of a step that made the selected element, the props panel asks about the gone id: two 404 lines in the console.
- `playwright-press.test.ts` "the press pass tells what each kind of control did" went red 3 of 3 times beside a running carry sweep; green alone.
