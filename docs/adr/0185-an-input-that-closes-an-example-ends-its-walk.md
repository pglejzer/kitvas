# 0185. An input that closes an example ends its walk

Date: 2026-12-25. Status: accepted. Changes ADR 0129 in part. Plan 73.

## Context

The run of a package's own code walks each example and keeps the markup of the states its code sets (ADR 0129). An example that drew nothing after an input counted as one whose walk failed, and everything the walk had kept of it was dropped, in both windows. A dialog that a press on its backdrop closes lost its states that way, and so did a popup that is a menu in a wide window and a dialog in a narrow one: with its rest at 390 px gone too, the judge held the dialog of the copy to the menu of the original.

## Decision

- **What an input takes off the page is a state like any other, with no markup.** The walk of the example ends there in that window, and what was kept before it stays. The next window mounts the example anew and walks it.
- **The judge's read of the original ends at that state,** as the copy's does: the copy's later controls are gone.
- **An empty state has no frame around it** and is the one state `originalIssue` is not asked about.
- An opened example that is gone when a window's walk begins is still left unwalked.

## Turned down

- **A fresh page for each control of the judge's read.** It costs a page load for each control, and the states of the run would still be lost.
- **Leaving out the later states of an original where nothing was kept.** It hides the difference and compares nothing.

## Consequences

- A kit compiled before this has no states for such an example, and its judge advises as before; compile it again.
- Not covered: an example that closes under the pointer alone, and one that closes when focus leaves it with more controls after it.
