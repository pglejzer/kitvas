# 0158. A browser kitvas launches gets its pages from a local server

Date: 2026-12-20. Status: accepted, changed in part by ADR 0160. Changes ADR 0138 in part: the pages stay at the page address and are answered from disk, but by a server. Builds on ADR 0157. Plan 54. Decided by the owner on 2026-12-19.

## Context

`kit compile` of a React kit draws thousands of pages of one large bundle. ADR 0138 answers each page's files through the browser context's routing. On Chakra's catalog, a 4.6 MB bundle, measured per page with 8 at once, `route.fulfill` took 162 ms, `route.continue` to a local server 101 ms and plain HTTP 78 ms. Routing also turns off the browser's HTTP cache. Chakra took 953 s to compile, and the rule is at most 5 minutes a kit.

## Decision

- **A browser kitvas launches resolves `kitvas.localhost` to a local HTTP server on 127.0.0.1**, through a host rule at launch (`src/checks/adapters/browser/page-server.ts`). The page address does not change.
- **A page still reads only its build folder.** Each context sends only its build folder's token in a header, so the server answers a page from its own build folder, as `buildOf` did.
- **Files go with `no-cache` and an ETag**, so a kept page revalidates them and the browser's HTTP cache works.
- **The browser's own `/favicon.ico` request gets 204.** Its 404 is a console error that comes late and landed in a kept page's next use.
- **The studio's shared browser and the offline pages keep the routing.** The shared browser takes no launch flags, and the offline pages cannot reach the server.

## Turned down

- **Keeping `route.fulfill`.** It is the slowest of the three, 162 ms a page.
- **`route.continue` to a local server.** 101 ms a page, and the cache stays off.
- **Swapping examples inside one page.** React's dev warnings are deduplicated per realm, so what a page reports as `clean` would change.

## Consequences

- With the other speed changes (KB-353), Chakra compiles in 221 s where it took 953 s, and the kit.json of all eight lab kits is byte-identical to before.
- A check that launches its own browser now also has a server on 127.0.0.1 for it.
- ADR 0138's other rules hold: a page that can reach the network is answered only from its build folder, and a missing file is a 404 and a failed request.
