# kitvas bugs found while using it

**Count (2026-12-28):** 1 open · 0 fixed in code, to confirm in the lab · 0 fixed, not committed · 385 fixed, confirmed and removed (in git).

Bugs and gaps of kitvas itself (the checks, the kits, the skills, the studio) found while making drafts. The owner's word (2026-11-30): write them down here as they are found, and fix them later together. Each entry: what happens, where it was seen, the cause when known, and its state.

Every entry has a stable id in its heading, `KB-NNN`. A fix in code with its test, not yet seen gone in the lab, waits under `## Fixed in code, to confirm in the lab`, with the case to confirm. A fixed entry stays under `## Fixed` until its fix is committed and confirmed, and is then removed from this file (git keeps it); the count line adds it to the number removed. A new entry takes the highest id ever used plus one (now KB-380); a number is never used twice. The groups, the findings that share a cause, and what must be true before a finding is closed are in `kitvas-bugs-backlog.md`, beside this file.

## Open

## Fixed in code, to confirm in the lab

Each entry is fixed in code with a named test and waits only for its case to be seen gone in the lab (or checked by hand). When it is seen, and the fix is committed, the entry is removed from this file.

### KB-380: an app built on another package's components gets no provider of that package

- **What happens:** `kit compile` of a project folder drops each provider of the root file that comes from a package, and says nothing of it: neither `root.providers` nor `root.open` names it. Components that need it do not draw.
- **Seen in:** an app of 283 components built on Mantine, learned with no agent (2026-12-28): `MantineProvider` stands in its root file, 7 components drew, and 257 examples failed with "MantineProvider was not found". With the provider written into kit.json by hand, the app's largest screen draws.
- **Cause:** `rootBase` (`src/kit/domain/described/root-base.ts`) keeps only the elements imported from the source itself (`from === base`), which fits a package learned as a kit. `createRootReader` reads the provider and its values correctly.
- **Fixed by:** the root's providers of the project's own packages are tried in the trial and kept when examples that failed draw in them (ADR 0191). A component of an app passes no mark on, so what React made of it counts as drawn (`drew` in `src/kit/app/trial-provider.ts`). Tests: `test/kit/compile/trial/compile-trial-root.test.ts`, `test/kit/described/root-base.test.ts`.
- **State:** fixed in code. Seen in the same app, learned again from scratch on 2026-12-28: `MantineProvider` kept, 239 of 283 components drew. To confirm in the lab: an app of its own project learned there.

## Fixed

The 200 entries fixed, checked and committed by `602158b` were removed from this file on 2026-12-06. Another 12, confirmed in the lab on 2026-12-06, were removed after commit `0f83428`, and 43 more, confirmed in the lab on 2026-12-07, after commit `20647ef`. KB-098, committed in `2678743` and confirmed by its eval case on 2026-12-07, was removed on 2026-12-08. Another 101, confirmed in the lab or committed by 2026-12-24, were removed after commit `31074491`, so no entry waits here now. Each stays whole in git history (`git show 602158b:docs/design/kitvas-bugs.md`), with the commit that fixed it. The highest id ever used is the one to count on from: a number is never used twice.

