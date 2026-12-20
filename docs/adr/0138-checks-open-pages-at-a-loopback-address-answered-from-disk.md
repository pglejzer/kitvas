# 0138. Checks open pages at a loopback address answered from disk

Date: 2026-12-05. Status: accepted, changed in part by ADR 0158. Plan 45.

## Context

Every page a check opens is a file of the disk: a draft's build, the catalog's pages, the originals of a compiled kit and the page of the package's own run. The checks opened them at file addresses (`file:///…`). At a file address the browser gives each file an origin of its own, so a page may not read the rules of the sheets it links, and code that does (a package that reads its own sheets, the measure) acts otherwise than in the studio, which serves the same files over http. What a check measured was then not what a person sees.

## Decision

- **Each page a check opens stands at its page address**, `http://kitvas.localhost` followed by the file's absolute path (`pageAddress` in `src/shared/env/page-address.ts`). The name is a loopback name, so the page stays a secure context, as a file address and the studio are.
- **The browser context answers that address from disk itself**, through its routing (`answerFromDisk` in `src/checks/adapters/browser/disk-pages.ts`). Nothing of it goes over the network and no server is started. Every other request goes as before.
- **A page that can reach the network is answered only from its build folder** (`buildOf`: the folder holding its `html`, `css`, `js` and `img`), so its code cannot read the rest of the disk and send it out. The offline pages, the measure and the package's run, are answered from the whole disk.
- **A missing file answers 404 with a body.** It is a failed request of the page (`onMissing`), as a missing file was at a file address, and a page whose own document is not answered OK did not load (`openPage`). A sheet's files are named by page address too (`rebaseUrls` in `src/render/domain/style-blocks.ts`).

## Turned down

- **Keeping file addresses.** A page may not read its own sheets' rules there, so a check measures a page that differs from the studio's.
- **Starting the browser with `--allow-file-access-from-files`.** It lifts the rule for every page at a file address, so a draft's code could read any file of the disk and, in a check that allows the network, send it out. The owner chose the page address.

## Consequences

- A draft page that names a file outside its build folder gets a 404 in a check, reported as a failed request.
- A check needs no port and no process of its own; the address works only inside the check's browser context.
- The hand-off's assets turn a page address back into a file with `pageFile`.
