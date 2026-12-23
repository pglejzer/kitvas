# 0167. The built-in kit's light page has a ground of its own, with lined panels

Date: 2026-12-21. Status: accepted. Changes in part ADR 0090. Plan 59.

## Context

ADR 0090 has the kit's tokens written from the studio's by a script. So the light page ground was the studio's `#e4e6ea`, the table around an edited page, chosen from research on editors. As the ground of an app it is heavy, nobody had chosen it for pages, and every page came out the same: grey with white panels. Panels had no edge, so the grey had to be dark enough to set them apart (1.25 to 1).

## Decision

- **A ground of its own.** The light themes have the ground `#f6f7f9` (`LIGHT_CANVAS` in `scripts/kitvas-ui-tokens.ts`), the one colour of the kit the studio does not have. The dark themes and the studio do not change.
- **One device for each box.** Every Card in a light theme, also one inside another Card, is a white panel with the thin line. In the dark themes it stays a step of fill with no line. An Island has the line in light and its shadow in dark.
- **Nothing grey at rest.** In the light themes fields, textareas, selects, segmented tracks, steppers, avatars, labels, counts and neutral alerts are white with an edge: a softer one on controls (still 3 to 1), the thin `line` on labels. Grey is only for what is under the pointer or pressed, and for a Skeleton. The dark themes keep their steps of fill. The mixins `light-rest` and `dark-rest` and the functions `rest()` and `rim()` in `kits/kitvas-ui/scss/core/_mixins.scss` hold it.
- **Pages.** A page paints no panel by hand. Compose picks the ground of a page by its content: panels on the page ground where a person compares things, one plain ground and no cards where they read or fill in.

## Turned down

- **A white page with lined panels.** A panel is then told apart by its line alone.
- **Keeping the grey and changing the pages one by one.** Every new page would start grey again.
- **Changing the studio's own ground too.** There the page being edited has to stand out.

## Consequences

- A draft on this kit takes the new ground at its next build. Its hand-painted panels stay without a line until they use Card.
- Every text pair reads better on the new ground than on the old (quiet text 5.47 to 1, was 4.69).
