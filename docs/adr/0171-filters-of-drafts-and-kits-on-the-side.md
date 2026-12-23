# 0171. The filters of drafts and kits stand on the side

Date: 2026-12-22. Status: accepted. Changes ADR 0107 in part (kits and filters stand on the side, and the grid is grouped). Plan 65.

## Context

ADR 0107 put every draft into one grid with a kit menu, and turned down kits listed on the side because they take width from the cards. With about 130 drafts and 39 kits, what is missing is a way to narrow the list. The page is also wider now, 1560 px at most, so four columns still fit beside the side at 1440 px.

## Decision

- **One layout for Drafts (`/`) and Kits (`/kit`, `/kit/<id>`).** Search and filters are on the left, the content on the right. From 1024 px the left side is 232 px wide and stays in view. Below that the search is on top and the filters are one line that scrolls sideways.
- **Drafts are narrowed on the left:** all, needs attention, flows, deleted, then type and kit. The cards stand in groups by the time of their last change, or by name. A long group shows its first 12 cards, and the rest load their pictures only when opened.
- **A kit is shown by the pages made with it:** its card carries pictures of its drafts, and a kit with no draft is a small card without one.
- **The kitvas block is for the first run only,** in a project with no drafts.

From ADR 0107 these stay: a card's picture is written by the full check, no page runs a draft in an iframe, and a card with no picture shows a placeholder.

## Turned down

The owner chose between two mock-ups.

- **Everything in one column:** a short dark band, a large "continue where you left off" card and menus for type and kit above the grid, with kits as rows of a table. It hides what filters there are behind menus and pushes the list down.
- **Loading more cards by scrolling.** The list has no end, and the search would miss what is not loaded.
- **Colour stripes as the picture of a kit without drafts.** Half of the owner's kits have no colour tokens, so those cards were empty.

## Consequences

- Flows are a view of their own, no longer a section under the drafts.
- Delete moved into a menu on the card.
- After a delete, an undo, an ended job or a changed flow the server's filters and list take the place of the old ones, so the search, the scroll and an open menu stay.
- Both pages open faster. In a project with 126 drafts and 39 kits, on the owner's computer, the Drafts page answered in 3.2 to 3.5 s and now loads in under 0.8 s. The Kits page took 1.6 to 2.0 s and now takes about 0.4 s. A kit's content hash was computed for every card, and each draft was read several times for one page.
