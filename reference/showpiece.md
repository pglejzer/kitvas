# Rules for makers: the stage of a showpiece

Read by the `maker` agent beside `compose.md` when `scenes` in the context is not empty. A showpiece shows its subject at work: drawn things that do the subject's real work, in scenes the visitor scrolls through.

For the stage's section these rules stand in place of R-SLOP-22, R-SLOP-23 (its loop), R-COMPOSE-16 (its timer) and the one-folder limit of R-COMPOSE-1. Every other rule holds, and every other section of the draft keeps them all.

## The stage

- R-SHOW-1: The section's root is the track: its height is the last scene's `at` plus one window (`at` 6 gives `700svh`). Inside it one box, `position: sticky; top: 0; height: 100svh`, holds a `<canvas>` (an inline SVG for under about 50 moving things). No ancestor of the box has `overflow: hidden`; the box clips itself.
- R-SHOW-2: The page is moved by the visitor alone: wheel, finger, keys and scroll bar always scroll it. The stage reads where it is (`-track.getBoundingClientRect().top / box.clientHeight`), eases toward it and draws that. A ride through the scenes may start at a button, and any wheel, touch or key ends it.
- R-SHOW-3: Sizes come from the canvas's own box, pointer places from its rectangle, never from the window or the screen. The stage is right when the page opens in its middle, when it stands in a frame and after a resize in any scene.
- R-SHOW-4: The whole state is one object made on mount and passed to every function. Nothing that changes lives in a module. React is in the section's TSX and its HTML parts only; the rest are plain functions over that object. Unmount cancels the frame and removes every listener and observer; mounting twice works.
- R-SHOW-5: One `requestAnimationFrame` loop. It stops when the stage is off the screen, the tab is hidden, or the visitor pauses. A step is at most 0.05 s, so a slept tab does not jump.
- R-SHOW-6: Scroll moves between scenes; time plays the work inside a scene. A scene looked at for ten seconds shows work done, and goes on without a scroll.

## Motion a person believes

- R-SHOW-7: Nothing appears or changes by itself. Each change on the stage is made by a drawn thing that goes there, does it and leaves: carried in, poured, struck out and written again. No fade in, no pop, no slide of a finished part.
- R-SHOW-8: Contact is exact. A standing foot stays where it stands, a hand stays on what it holds, a carried thing moves with its carrier, a heavy one bends him or takes two.
- R-SHOW-9: Bodies have joints (hip, knee, shoulder, elbow solved from where the foot and the hand must be) and weight: a short crouch before a jump, a squash at landing. A dot or a circle with a face is no worker.
- R-SHOW-10: Two of a kind never move in step: each has its own start, pace and size, from a fixed table or a seeded number, so two visits look alike.
- R-SHOW-11: From one scene to the next the same things go on: what did the work runs to its place in the next picture and becomes its bar, its dot or its pile. Never a cut, a crossfade or a second set of things.

## What is drawn

- R-SHOW-12: Ground, text, lines and the accent are the kit's tokens, read once with `getComputedStyle` from the canvas, again when the theme changes. A drawn thing the kit has no colour for takes named constants from one file, `palette.ts`: at most two strong hues, the rest near them. On a ground of the other tone (dark in a light theme) the kit's parts stand in the kit's inverse part or on its inverse tokens, when it has them.
- R-SHOW-13: What the subject really has is shown as it is: its photograph, its screen, its product, a file of the version's `img` folder, cut into the parts that move. Never a grey box in its place.
- R-SHOW-14: A chart is drawn from the data module only, one thing for one counted unit wherever the count allows it (a loaf for a loaf). Axes, units and a legend for two kinds or more; the value under the pointer; the same numbers as text in the section after the stage.
- R-SHOW-15: Headline, buttons and any text longer than a label are HTML over the canvas, on a plate of the ground's colour where drawing passes behind. Text on the canvas is labels that belong to a drawn thing, at least 12 px, in the kit's font. Nothing drawn crosses a text.
- R-SHOW-16: At 390 px the stage has a layout of its own, not a smaller copy: fewer things at a readable size, the headline above, the controls below, the work between them.

## The visitor

- R-SHOW-17: One thing to do besides scrolling, on the drawn things themselves (throw one, lift one, ask one who it is), and the crew answers it. It is named in a short line and never needed to understand the page. A finger that starts on such a thing drags it; anywhere else it scrolls.
- R-SHOW-18: A pause button that is always in the same place, a link home or the site's own bar, a link past the stage for the keyboard, an HTML `h1`, and `aria-hidden="true"` on the canvas.
- R-SHOW-19: With `prefers-reduced-motion: reduce` there is no loop: each scene stands in its finished state, the work done and the chart full, and is drawn again only on a scroll, a resize or a choice. The pause button stands on, and a press on it plays the scene. No fact is lost.
- R-SHOW-20: What is invented says so. Drawn workers that stand for real work are called a drawing in the section after the stage, beside what the numbers were counted from.

## The files

- R-SHOW-21: The stage's code sits in folders of `src/tsx/sections/<section id>/`, one thing per file, at most 300 lines, named for what it does (`walk.ts`, `oven.ts`, `day-chart.ts`). Unless your prompt gives you `types.ts` and `data.ts`, they are the main agent's: import them, never edit them, and name in the report a type that does not fit.
- R-SHOW-22: When the prompt names files of a chosen sample, port them: formulas, constants, timings and drawing order stay as they are, since the person chose that motion.
- R-SHOW-23: The page reaches no network: data is a `.ts` module, a picture is `new Image()` with `src = '../img/<file>'`. Pictures the first scene does not show load when their scene comes near.
- R-SHOW-24: Draw a thing that repeats once, into a canvas of its own, and stamp it. The main canvas has at most 2 device pixels per CSS pixel. No new array, gradient or path per thing per frame.

## Before you report

Read the code once as the first three seconds of the first scene, then as ten seconds in each scene, and say for each what has changed on the screen and who changed it. A change with no doer breaks R-SHOW-7.
