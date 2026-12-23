# 0107. The start page shows pictures in one grid

Date: 2026-12-01. Status: accepted, changed in part by ADR 0171. Spec: `docs/specs/2026-12-01-kitvas-start-page-drafts-design.md`. Plan 34.

## Context

The start page gave every kit a section of its own, with a heading and a grid folded to two rows, and every card held a live `<iframe>` of the draft's latest version, 1280 px wide and scaled down by a script. In the owner's lab project, about ten kits with one or two drafts each made ten sections with a nearly empty row each, and twenty cards were twenty running pages: each loaded the draft's bundle, fonts and images, and `loading="lazy"` only moved the cost to the scroll. The full check already took a screenshot of every state at 390 and 1280 px, but those are whole pages, too large to decode by the dozen.

Other tools: Vercel and Figma's Recents show one grid sorted by activity, with a filter for the repository or folder; Lovable keeps its filter in the address. CodePen moved its grid from iframes to screenshots made when a pen is saved, and Webflow makes the dashboard picture when a site is published, with a grey box before.

## Decision

- **One grid, newest change first, and a kit menu.** The page's length follows the drafts, not the kits. The menu (`pages/start/kit-menu.ts`) is a `details` of links in the head row, shown with two kits or more; `?kit=<id>` narrows the All and Needs attention views and their counts, and each card's kit name is a link to the same. An id no draft names shows every draft.
- **A card's picture is a small image the full check writes.** During the visit of the version's default state at 1280 px, the check takes the top 1280 × 1050 px of the page at half size, 640 × 525 px, as WebP (`CARD_PICTURE`, `build/shots/card.webp`). Only the latest version's picture is shown, read by the file's time so a new check's picture is never a cached one.
- **A card with no picture shows a placeholder** that says the next check brings it. No second mechanism makes pictures.

## Turned down

- **One group a kit**, as before, and **kits listed on the side**, as the kit page does: the first is the empty page above, the second takes width from the cards. **A row a kit that scrolls sideways** hides drafts and breaks the search.
- **Lazy iframes only**: each still runs a whole draft once scrolled to. **A picture, then an iframe on hover**: drafts hardly move. **The full-page shot the check already writes**: megabytes and tall images for every card.
- **A studio job that makes the missing pictures** in the background, as the Insert pane's previews do: a second mechanism to keep, for drafts that one `kitvas check` fixes.

## Consequences

- The start page runs no draft: its cost is one small image a card, loaded lazily.
- A picture shows the last checked page. Edits in the editor show in it after Save version, which runs the full check; a draft checked before this change shows the placeholder until its next check.
- The fluid script that kept each iframe's scale is gone: the columns are CSS only.
