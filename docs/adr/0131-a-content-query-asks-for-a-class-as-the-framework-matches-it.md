# 0131. A content query asks for a class as the framework matches it

Date: 2026-12-04. Status: accepted. Changes ADR 0125 in part (a part is no longer given to a query that asks for a class the part only extends). Plan 45.

## Context

ADR 0125 gives a copy drawn in a parent's content to each query of the parent that asks for it: by its class, by a class it extends, or by a token its own providers give as itself.

The framework matches a query by type in two ways only: the element's own directive is that class, or the element's providers give the asked token. A class the part's class extends is not asked for unless the part gives itself as it.

The two rules agree while every part that extends a queried class also gives itself as that class. In Angular Material 22 the sidenav's content does: it gives itself as the drawer's content. In 21 it does not. There the drawer container's query for its content found nothing, and the container drew its own content element around the sidenav's content. The copy found the sidenav's content through the class it extends, hid that element, and drew nothing where the original drew the content.

## Decision

- **A query that asks for a class finds a part whose own class is that class**, or one whose own providers give that class as the part. A class the part only extends is not enough.

## Turned down

- **Keeping the match by a class the part extends.** It answers differently from the framework wherever a package's part extends a queried class without giving itself as it, and the copy then hides or skips what the original draws.

## Consequences

- The bare compile of Angular Material 22 is unchanged: 103 of 103, and the whole kit 149 of 181.
- The sidenav's content of Angular Material 21 draws inside the drawer container's own content element, as its original does. The bare compile of 21 reaches 103 of 103, and the whole kit 148 of 180.
