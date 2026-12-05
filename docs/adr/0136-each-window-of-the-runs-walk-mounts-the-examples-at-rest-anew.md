# 0136. Each window of the run's walk mounts the examples at rest anew

Date: 2026-12-05. Status: accepted. Changes ADR 0129 in part (each window after the first no longer walks on what the window before left). Plan 45.

## Context

ADR 0129 walks each example in each window the judge reads an original in. The narrow window began from what the presses of the wide window had left: a range slider's thumb stayed where the wide window moved it. The judge's page of each window begins anew, so the narrow original was not what the judge sees.

## Decision

- **Each window after the first mounts the examples that stand at rest anew,** then walks them. The starter mounts one example at a time (`client/starters/angular-mount.ts`).
- **An opened example stays open.** It is walked in each window as it stands.

## Turned down

- **A fresh page and a fresh start of the whole run for each window.** The start would run twice over, and the kept states would be carried across pages.
- **Mounting an opened example anew too.** It takes off what it opened: the menu, the pickers and the autocomplete lost their panel at 390 px in the measure.

## Consequences

- An opened example's trigger takes its panel off the page as it ends in the test fixture, as the real ones do, so the walk in the next window meets the same page.
- What a press left in an opened example is still what its next window starts from.
