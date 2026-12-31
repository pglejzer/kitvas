# 0140. The run's walk has time for each example in each window

Date: 2026-12-07. Status: accepted, changed in part by ADR 0201. Changes ADR 0129 in part: the walk's time is no longer a fixed five minutes. Plan 45.

## Context

ADR 0129 gave the package run's walk its own time, five minutes, beside the run's minute for the start and for the openings. Measured on 2026-12-06: a package of 431 examples needs about 302 s for its two at-rest windows (1280 and 390 px) alone. So the opened examples were never walked, and part of the 390 px window was not either. That went unseen for many rounds, because an example the walk does not reach is simply not walked.

## Decision

The walk has 5 s for each example in each window the judge reads: `WALK_SHARE_MS` (5000) × examples × windows, in `src/checks/app/reference-run.ts`. The time grows with the package, and a page that hangs still cannot hold the compile forever.

## Turned down

- **A bigger fixed total.** Any fixed total cuts a bigger package again, and it does so silently.

## Consequences

- A whole compile of a big package takes longer: about 8 min 20 s for 431 examples, where it took about 7 min.
- Once the walk reached them, three opened examples whose own code closes them (on a resize, a timer, a scroll) surfaced. They are left unwalked and compared on what opening drew: `movedFrom` in `client/starters/angular.ts` never takes the root itself. That carries out ADR 0129's own rule that an example whose opened part is gone is not walked.
