# 0160. A kept page draws the examples, and one browser serves the whole trial

Date: 2026-12-20. Status: accepted, changed in part by ADR 0182. Changes ADR 0158 in part: an example may be drawn in a page that already drew others, but only a `failed` answer is final. Builds on ADR 0157, ADR 0158 and ADR 0159.

## Context

The trial of `kit compile` drew every example on a fresh page of the kit's catalog, and every page started the whole package again. Measured on Chakra UI, a page took about 140 ms, of which about 80 ms was the package's own start: React about 10 ms, the library building its theme system at import about 43 ms, its provider and styles about 17 ms, the rest of the package about 11 ms. The example's own render took 0 to 15 ms. The browser already reused its compiled code cache (2.1 MB consumed, none rejected), so the cost is running the start, not compiling it. Of the 3468 pages of a Chakra compile, 2698 were examples that fail.

## Decision

- **A warm page draws each example first.** It is a page of the build that keeps the package loaded. Before each draw the page is put back as its start left it: the attributes of `<html>` and `<body>`, the body's children, storage, focus and scroll, and the noted reads of the context reader are emptied. The catalog entry makes a new React root on the same `#root` for each example.
- **Only a `failed` answer of a warm page is final.** Any other answer is drawn again on a fresh page, and that report is used. React and libraries warn some things only once per page, so a warm page that shows could look clean when a fresh one is not. This keeps what ADR 0158 turned down, a report that depends on the page, from changing what the trial keeps.
- **One browser session for the whole trial.** The `DrawExamples` port opens a drawing session (`draw(keys)`, `close()`). The trial draws every round through it and closes it at the end, so the kept pages, warm and fresh, live across rounds. Each draw builds the catalog again and names its build, and a kept warm page loads again only for a new build.

## Turned down

- **A native engine in Rust (V8 startup snapshots and a JavaScript DOM).** New worlds take a few ms, but a fake DOM has no layout, and "shown" means the example has a box. It lacks browser APIs, so some examples would fail only there, and it needs a native binary per platform. Left for later, only if the warm page is not enough.
- **Splitting the bundle per example.** A page that imports one component starts in 72 ms against 83 ms for the whole package.
- **A persistent browser profile for the code cache.** 95 ms either way, because the cache already works.
- **The warm page only for asked keys, the whole catalog drawn fresh.** Chakra took 216 s against 174 s.
- **The warm page only when a draw has more keys than pages at once.** Small kits still lost 10 to 16 s, because every round opened its own browser session, and every page was a new context and a first load.
- **More browsers.** 8 browsers draw 34 pages a second against 23 for one, but that depends on the machine's cores.

## Consequences

- Measured on the eight lab kits, each compile started from the same kit.json, compile seconds with the warm page off, with it and a session per round, and with it and one session per trial:

| Kit | Warm page off | Session per round | One session per trial |
|---|---|---|---|
| mui | 45 | 57 | 40 |
| mantine | 108 | 99 | 62 |
| chakra-ui | 269 | 174 | 141 |
| ant-design | 50 | 67 | 45 |
| github-primer | 75 | 97 | 62 |
| ibm-carbon | 60 | 77 | 56 |
| microsoft-fluent | 53 | 72 | 47 |
| shadcn-ui | 125 | 118 | 83 |

- The kit.json of all eight kits is byte for byte the same as before the speed work, in every run.
- A warm page costs one more draw on a fresh page for each example that is not `failed`, so a kit whose examples mostly draw gains less than one whose examples mostly fail.
- The numbers are in KB-353.
