# kitvas bugs found while using it

**Count (2026-12-30):** 0 open · 1 fixed in code, to confirm in the lab · 2 fixed, not committed · 404 fixed, confirmed and removed (in git).

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-401); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

None.

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

### KB-401: an added dark theme of the built-in kit shows light controls

- **What happens:** buttons and fields stay white with pale text on a dark page, and shadows are the light theme's. A look's dark pair also puts its colours on the light look.
- **Seen in:** ten sketches in kitvas-lab whose dark looks had no `dark` in their id, 2026-12-30.
- **Cause:** the kit's styles knew a dark theme by an id that starts with `dark`, `_studio.scss` listed the kit's own dark themes one by one, and `tokenSheet` (`src/kit/domain/css-vars.ts`) gave a pair the look's own selector also when the kit's theme has no `attributes`.
- **State:** any id that holds `dark` is dark, and `skills/compose/looks.md` names a dark look so. Tests: `test/kit/tokens/css-vars.test.ts`, `test/guards/kitvas-ui-tokens.test.ts`. To confirm: a draft on the built-in kit with an added light look and its `<look>-dark` pair, both themes pressed.

## Fixed

### KB-399: a logo with its name is reported as too thin at 32 px when it is not

- **State:** fixed. A logo is drawn by its height, in its own proportions (`playwright-craft-thin.ts`). Test: "a wide logo is drawn by its height, in its own proportions". Confirmed on the logo it was seen on: 1 finding before, 0 after.

### KB-400: after a pick a craft draft cannot show three new sketches

- **State:** fixed. `kitvas craft pick <slug> none` clears the pick and starts a version with three new sketches. Test: "pick none clears the pick and starts a new round of three sketches". Confirmed on a copy of a craft draft.

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Another 101, confirmed in the lab or committed by 2026-12-24, were removed after commit `31074491`, and KB-381 to KB-384, confirmed on 2026-12-29, after commit `2a4ae38e`. KB-385 to KB-398, confirmed by 2026-12-30, were removed after commit `9fbc2f04`. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.
