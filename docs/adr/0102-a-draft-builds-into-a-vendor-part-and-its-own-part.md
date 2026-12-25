# 0102. A draft builds into a vendor part and its own part

Date: 2026-11-28. Status: accepted, changed in part by ADR 0186. Changed in part by ADR 0103 too. Changes in part `0058-live-swap.md`. Plan 31.

## Context

After each edit the warm builder built the draft into one classic script, `build/js/index.js`: React's development build, the kit and everything it imports, the frame runtime, the JSX dev runtime and the draft's own twenty or so files, 1.7 MB on a real draft. Measured on Windows, each edit cost about 120 ms in esbuild, about 140 ms of a virus scan of the freshly written file on its first open, on the studio's only thread while it served it, and about 330 ms in every frame, which fetched and ran the whole script again to take the build in place (ADR 0058). React and the kit were the same every time. The owner: the update must feel instant.

## Decision

- **Two classic scripts.** `build/js/vendor.js` holds every module outside the version's `src/` folder: React and react-dom, the kit's entry and what it imports, providers from project paths, packages, the frame runtime and the JSX dev runtime. It sets `globalThis.__KITVAS_VENDOR__` to its key and each module's namespace under an id made from the module's path, marked `__esModule`, so a default import and named imports get what they got from one bundle. `build/js/index.js` holds the generated entry and the modules inside `src/`, and every import that leads outside is a CommonJS stub that reads its module from the vendor part. One esbuild plugin finds the line between them by asking esbuild where each import goes (`build.resolve`, `src/render/adapters/vendor-part.ts`). The page loads `vendor.js`, then `index.js`, and still opens from disk.
- **The vendor part is built only when its key changes.** The key is a hash of the output format, the kit with its files, the project's component folder and files, the runtime files, the React the build uses, the project's way of finding files and the sorted list of the part's modules. It is kept with the part's CSS (the kit's style files, then what the part's modules import) in `build/json/vendor.json`. A build with the same key reads that CSS back and builds and writes nothing of the part; only a build of the part compiles the kit's style files.
- **The draft part runs only on its own vendor part.** The first line of `index.js` throws when `__KITVAS_VENDOR__.key` is not the key it was built for. A script that throws hands nothing over, so a frame asked to take it answers `failed` and the studio loads the frame again with both parts: a change of the kit, of the runtime or of the modules the draft imports costs one load.
- **Element ids are read when the JSX dev runtime is called.** The runtime is in the vendor part and serves every build a page takes in place, so the ids are no longer compiled into it. The next lines of `index.js` set `__KITVAS_SCRIPT__` (below) and `__KITVAS_IDS__`, and the runtime looks an id up at each call. The kit catalog stays one bundle and sets its ids the same way, in its first line.
- **A build that changed only the styles keeps the scripts.** Every build bundles the draft part and compares the new `index.js` with the one on disk; the same text is not written again. Its name, a hash of the text (`script`), goes into the build's report and stamp and the studio's `build` event, and the studio's `swap` carries it. A frame whose render came from the script of that name takes only the new sheet: it runs no script, keeps its root with the React state in it, draws again what it draws over the page, and answers `ready` with the build's number, as after any swap. Such a swap does not count toward the 40 builds a document takes.
- **A build runs its parts together.** The compiles of each file for the ids, the draft part followed by the vendor part when it is due, the utility CSS and the draft's sheets run at the same time.

## Consequences

- An edit of a section builds, writes and sends only the draft's own modules; React and the kit stay in the page from its load. An edit of the styles alone runs no script in the frame, so an open menu or a typed value stays.
- The vendor part holds whole modules: a package the draft imports from is no longer tree-shaken. That part is built once per key.
- A draft file that is an ES module by Node's rule (in a project whose `package.json` says `"type": "module"`, or a `.mts` file) gets, by esbuild's Node interop, a module's whole namespace for a default import of an ES module from outside `src/`. Named imports, `import * as`, and React's default import are not affected.
- A frame still loads again on a change of the vendor part; between two such changes it takes each build in place as before.

## Turned down

- **One bundle a build, as before.** Every edit paid for React and the kit three times: in esbuild, in the scan of the written file and in every frame.
- **ES modules with esbuild's splitting.** The page must open from `file://` for the checks and the hand-off, and a browser loads no module script from there.
- **React's production build in the vendor part.** It is smaller and faster, but the studio needs React's development errors and `jsxDEV`, which carries the place of each element for its id.
- **A flag in the build event that only the styles changed.** The studio coalesces builds and a frame may have missed one, so "the last build changed only styles" does not say whether the render a frame shows is the one on disk. A name of the script, compared with the name of the one the frame's render came from, does.
