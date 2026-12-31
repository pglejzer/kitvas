# 0174. A flow has a table of addresses

Date: 2026-12-22. Status: accepted, changed in part by ADR 0199. Owner decision. Changes ADR 0151 in part (a flow was only a named first screen, and only an element's link led to another draft).

## Context

One element could lead to one draft, so a menu, breadcrumbs or a list could not send each item to its own screen. Links such as `/reports`, which many drafts have in their code, did nothing when pressed.

## Decision

- A flow keeps `routes`, at most 100: an address (`/`, `/orders`, `/orders/:id`) and the draft it opens, perhaps with a state.
- In the player a link whose `href` starts with `/` opens the screen of its address. A fixed part wins over a `:name`, and an element's own link wins over an address. An address with no screen says so.
- Which addresses a page links to is read from the latest version's code on each read, as broken links are, and never stored. The addresses with no screen and the screens nothing leads to are shown.
- A new flow gives its first screen `/`.
- The hand-off to code tells the addresses, so the screens go into the project's own router.

## Turned down

- **Draft names in a page's code.** As in ADR 0151, makers would have to know other drafts.
- **A map with arrows between screens on the canvas.** A list says the same and can be edited.
- **A link on each item of a list by its element.** Items of a `.map` share one id.

## Consequences

- Flows written before read with no addresses and play as before.
- A page's code holds the addresses a real app would have, so nothing has to change at hand-off.
- Moving a screen to another address does not change the pages that link to the old one; the pane lists it as an address with no screen.
