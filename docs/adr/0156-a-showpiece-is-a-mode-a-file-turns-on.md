# 0156. A showpiece is a mode a file turns on

Date: 2026-12-17. Status: accepted.

## Context

People ask for a page that stuns: one that shows its subject at work, drawn and moving, and tells its story as the visitor scrolls. kitvas could not make one. Its rules against the generic look forbid a draft to loop an animation of its own (R-SLOP-22 and 23) and to read a timer (R-COMPOSE-16), and they do so for a good reason: on an ordinary screen motion that nobody asked for is decoration. The check looked at a page at rest only. It took one full-page shot of each state, so it saw the first moment of such a stage, and it called a section pinned over the whole window a bar that takes 100 percent of the screen.

Without guidance a model answers the wish the same way each time: a clock that turns as the visitor scrolls, a counter that climbs, photographs that slide in. Nothing on the page does any work.

## Decision

- A version is a showpiece when it holds `src/json/scenes.json`. The file names one section, the stage, and the scenes on it: how far each stands from the section's top, in window heights, and how long the check lets it play.
- That file is the only switch. It lifts the motion rules for the section it names, whose maker then follows `reference/showpiece.md`. Every other section of the draft, and every other draft, keeps all the rules.
- The compose skill goes this way only when the person asks for it in their own words. The way is written down whole, in `skills/compose/showpiece.md`: facts counted from what the person gave, references of how things move, three ideas that name who does the work, one scene polished with the person before the others, the page split between makers by what its parts do, and a look at every scene in motion.
- `kitvas check` plays each scene at both main widths, one at a time. It writes three pictures (on arrival, after the wait, with reduced motion on) and counts the frames. A scene that stands still, one under 30 frames a second and one that moves with reduced motion on are findings to review.
- A pinned box that fills the window's height is no bar.

## Turned down

- **Looser motion rules for every draft.** Ordinary screens would fill up with loops and entrances again, which the rules were written to stop.
- **A skill of its own.** It would repeat the brief, the layout, the build, the check, the fixes and the versions of compose, and people would have to know its name.
- **Finding the stage in the code** (a canvas, a loop) instead of a file. The check would still not know where the scenes stand or how long each needs, and a small animated chart would switch the rules off by accident.
- **A film of each scene.** The agents read pictures, not films. Two pictures some seconds apart answer whether work goes on and who does it.

## Consequences

- A check of a showpiece takes longer by the waits of its scenes, at two widths, and again for each other value of an option.
- The frame count comes from a browser without a graphics card, so a slow scene is a finding to review, never one to fix.
- How the motion feels is still the person's to judge, in the studio.
