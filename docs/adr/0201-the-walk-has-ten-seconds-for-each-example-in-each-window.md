# 0201. The walk has ten seconds for each example in each window

Date: 2026-12-31. Status: accepted. Changes ADR 0140 in part: 10 s instead of 5 s.

## Context

ADR 0140 gave the walk 5 s for each example in each window, before the walk also clicked each control. An example of a Vue package stands alone on its page, so no other example leaves it time. One with four controls took 6.5 of its 10 s on a fast computer, and on GitHub's macOS machine it ran out: the example lost every state it had kept, and the original was judged at rest alone (KB-405).

## Decision

`WALK_SHARE_MS` in `src/checks/app/reference-run.ts` is 10 s. The rest of ADR 0140 stands: the time grows with the examples and the windows.

## Turned down

- **A longer time for Vue alone.** An Angular page that holds one example has the same limit, and nothing to share it with.
- **Keep what the first window gave when the second is not reached.** It would stand for both windows, and a state the code sizes by the window would be compared with the wrong one.

## Consequences

- A walk that ends in time takes no longer than before.
- A page that hangs in its walk is given up later: after up to 9 min instead of 5 for a full Angular page of 24 examples, and after 50 s instead of 40 for a Vue example.
