# 0108. How `original` compares: no text smoothing, no state a script sets, a fixed root in the page

Date: 2026-12-01. Status: accepted, changed in part by ADR 0129. Changes in part `0093-a-kit-from-code-in-any-technology.md`. Spec: `docs/specs/2026-12-01-kitvas-component-compiler-design.md`, part "Stage 0". Plan 35.

## Context

The step `original` of `kit verify` (ADR 0093) draws a component's copy and its original and holds them together in numbers, with a picture as the net for what the numbers do not read. On three learned kits of other technologies it failed components that were right, for three reasons that had nothing to do with the copy:

- The copy's page and the original's page got different sub-pixel text smoothing, so two pages with the same text and the same numbers gave pictures a few pixels apart. On one kit 137 pictures scored 99.5 or more and still failed, with no measured difference beside them.
- The copy answers a press: its script opens a list, marks a tab, moves a thumb. A static original has no script, so every such state was a difference the writer of the copy could not remove.
- A bar fixed to the window was compared with a copy that stands in the page, as the writing rule asks, so its box was the window's on one page and the example's on the other.

A judge that fails correct work is not followed: the rounds spent on these findings cost more than the real ones, and a compiled or written kit cannot be told done.

## Decision

- **The checks' browser draws text without sub-pixel smoothing** (`BROWSER_ARGS`, at every launch), and in `original` a channel that differs by at most `ORIGINAL_NOISE` (2 of 255) counts as the same before the picture is scored. Measured: with smoothing, pairs of pages with no real difference differed in 102 to 462 pixels by up to 141 levels; without it, by at most 2, while a real difference of 9 levels stayed. The picture's line stays 100.
- **A state is set by script when the markup under the page's mount differs from the markup at rest.** A CSS pseudo-class never changes markup, a script does. The measure reads the markup at rest and in each state; a frame whose markup differs is `scripted`. A frame scripted in the copy and not in the original is not compared, and the example gets one advice that names those states and says there is nothing to fix. A state CSS alone shows is compared as before. A change that stays (a toggle that keeps its choice) keeps the later frames scripted: the page is no longer the one a static original shows.
- **A root fixed to the window stands in the page on both pages.** Before anything is read, each root of the example (the first element with a box under the mount, through elements with `display: contents`) whose `position` is `fixed` is given `position: relative` with no inset. Only roots: a fixed part deeper in a component (a scrim, a menu's panel) is fixed on both pages and stays so.

## Turned down

- **A picture line under 100.** A score of 99.2 was noise in one example and a real difference in another: no line tells them apart, and the cause could be removed.
- **A `MutationObserver` for script-set states.** It leaves a race between "the state is set" and "the frame is read", and it cannot tell a change that was taken back.
- **Comparing only the page at rest for every original without a script.** It drops every hover and focus rule CSS alone shows, which is most of what a copy gets wrong.
- **Marks in the original that name its script-set states.** One more thing for the writer of a kit to keep right, for what the markup already says.
- **Leaving a fixed bar as it is and comparing it with a window-sized copy.** The copy then cannot stand in a catalog page or in a draft's section, which is what it is for.

## Consequences

- Two pages with the same text paint the same pixels, so a picture finding with no number beside it means something the numbers do not read, not noise.
- A copy's behaviour is not held against its original at all: the states a script sets are named and left out. Whether a list opens the right way is for the checks of a draft and for a person, not for this step.
- The original holds what a browser shows once the app has started (rule W53 of the writing rules), because the copy at rest is already after its mount.
- Every browser the checks start uses the same flag, so a draft's shots lose sub-pixel text too. The start page's pictures and the Insert pane's previews are drawn the same way.
