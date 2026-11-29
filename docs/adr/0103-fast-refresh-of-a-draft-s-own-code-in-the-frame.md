# 0103. Fast Refresh of a draft's own code in the frame

Date: 2026-11-29. Status: accepted. Changes in part `0102-a-draft-builds-into-a-vendor-part-and-its-own-part.md` and `0058-live-swap.md`. Plan 31.

## Context

After ADR 0102 an edit of a section's code builds and sends only the draft's own part, but the frame still takes it whole (ADR 0058): the old root unmounts and the new bundle mounts a fresh one. Every piece of React state in the page goes with it: the text a person typed into a field, a menu they opened, the tab they picked. The owner: after an edit a card's page updates at once and keeps its state. Every build also bundled the draft part again, even when only a sheet had changed, and only then found that `index.js` came out the same.

## Decision

- **The draft part is bundled only when a file it read changed.** The part's plugin notes every file the part loads, and the files Sass loads for a sheet a module imports. The build's stamp keeps that list with a key over their contents, the generated entry, the import settings and the names of the files under `src/` (a new file can change where an import leads). A build whose key still holds takes `index.js` and the part's CSS as they were: the vendor key, the sheet order and the script's name stay, so a frame takes the new sheet alone.
- **React Refresh's own runtime, without Babel.** `react-refresh/runtime` 0.19.0 (MIT) is the first module of the vendor part (`client/frame/refresh/prologue.ts`). It hooks into React's devtools hook before react-dom starts, and the vendor part hands it on as `__KITVAS_VENDOR__.refresh`.
- **Each module of the draft part names its components after its own text.** `src/render/domain/refresh.ts` reads esbuild's plain JavaScript of each module and writes lines after the module's text: `register(<component>, "<file> <name>")` for each function or arrow at the top level whose name starts with a capital, and `setSignature` with the text of the hook calls in its body. A custom hook of the module (`use` and a capital) is signed with its whole body, and a component that calls it names it. No JSX moves, so every element id stays. A module whose code cannot be read, or lines that fail as they run, mark the script `whole`.
- **The signature rule.** React keeps a component's state across a refresh while its signature, and those of the custom hooks it calls, stay the same. A hook call added, removed or moved, or one with other arguments, starts that component again, and so does a changed body of a custom hook of the module that it calls. Every other component keeps its state.
- **A script says what it is.** `__KITVAS_SCRIPT__` is `{ name, key, entry, ids }`, the entry being a stamp of the generated entry. Only the first script of a page sets `__KITVAS_IDS__`; the frame sets it from the record of each script it takes, so a script that ran and was not taken (a swap that ended `free`, a script that came late) never changes the ids of the render shown.
- **The frame refreshes in place when it can.** A script that ran on the vendor key and the entry of the script shown, when neither is `whole`, is refreshed into the render: the frame uses the new sheet and calls `performReactRefresh()`. The root stays, React draws the changed components again with the new code, and the states, options and themes stay with the entry, which is the same. Everything else is taken whole as before: the page's first script, another vendor key (the script throws and the frame is loaded again), another entry (the states, options, shared values, themes, things or runtime changed), a script that could not be read, and a refresh that throws, registers nothing or leaves empty a root that showed something. A refresh counts toward the 40 builds a document takes, since its modules stay in memory too. A build that changed only the styles is taken as in ADR 0102.

## Consequences

- An edit of a section's text, props, classes or markup keeps typed text, an open menu and a picked tab, and the frame neither unmounts nor mounts.
- An edit that changes a component's hook calls starts that component and what it draws again, never the whole page.
- The whole of `index.js` runs again on each edit, so every component of the draft gets a new type: all of them draw again, and those whose hooks stayed keep their state.
- A context, a `memo`, a `forwardRef` or a class made in a draft module is a new object after each edit, so what is below it mounts again. Draft code seldom makes them.
- A script taken whole leaves its registrations with React Refresh; the next refresh compares through them, so a component whose hooks that build changed may start once more.
- The build stamp holds the part (`part`), and `OUTPUT_FORMAT` 7 builds older outputs again.

## Turned down

- **`react-refresh/babel` with `@babel/core`.** The transform React ships for this runs Babel, a second compiler beside esbuild, over every module of every build, and its output moves JSX, whose places carry the element ids. kitvas reads what it needs from esbuild's own output.
- **The remount of today (ADR 0058) for every change of code.** It is simple and always right, but it throws the page's state away on each edit, which is what the owner asked to keep.
