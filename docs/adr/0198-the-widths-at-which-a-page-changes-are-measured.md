# 0198. The widths at which a page changes are measured

Date: 2026-12-29. Status: accepted. Changes ADR 0045 in part (the capture of an original keeps the widths at which its layout changes).

## Context

A person's page was captured at 390 and 1280 px only. A real page kept its phone layout up to 969 px (a fixed bar at the foot, one column) and brought its desktop bar in at 970. The kit learned from it and the reworked draft switched at 768, a number nobody had measured, so between 768 and 969 the draft showed a desktop bar that did not fit. `kit scan` reads the widths of the media queries, but that page keeps its style sheets on another host, and the list came out empty.

## Decision

- **One more visit walks the page through the widths**, for `rework new --url` and for the first page of `kit scan`. It opens as a phone, or in a desktop window when the page has no viewport meta, reads the layout at 13 widths from 360 to 1920 px, and halves each interval whose ends differ until the change stands between two neighbouring pixels.
- **Only values that jump make a change:** shown or not, `position`, `flex-direction`, the number of grid columns and the ground of the elements a person would name. A size that grows with the window never does; the size of type is told beside a change.
- **Each width found is read once more on both sides** before it is kept, so what moves by itself is no change. At most 6 widths are kept, with at most 12 changes each and a picture of the page one pixel under the width and at it.
- **The answer is `widths.json`** in `before/` of a rework and in `source/web/` of a kit. The layout of a refresh or a rebuild names these widths, and a website kit takes its breakpoints from them. A visit that fails leaves the file out and fails nothing.

## Turned down

- **Reading the media queries.** A sheet of another origin cannot be read, and a script may switch the layout.
- **A picture every N px.** Many pictures nobody reads, and the exact pixel is still unknown.
- **A rule in the check that compares the version's widths with the original's.** A new look may choose its own, and the shots at 600, 768 and 1024 px show a wrong one.

## Consequences

`rework new --url` and `kit scan` take up to 45 s longer, and up to 90 s for a page without a viewport meta. A layout that changes and changes back between two of the 13 widths is not seen. A page with very many changes may use up its reads, and the smallest ones are then left out.
