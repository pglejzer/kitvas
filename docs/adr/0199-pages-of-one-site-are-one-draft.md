# 0199. The pages of one site are one draft

Date: 2026-12-29. Status: accepted. Changes ADRs 0151 and 0174 in part (each screen was a draft of its own). Decided by the owner on 2026-12-29.

## Context

Asked for a shop, a firm's site or an app, compose made one long page, or one draft for each screen with a link for each. The owner wants one draft, one link and a menu that opens the pages, with what the person picked kept from page to page. The pattern was built by hand in three drafts and works in the studio, Back and Forward of the browser included.

## Decision

- **Several pages of one site, shop or app are one draft.** Compose asks "one page or several clickable pages" when the subject may hold more than one and the person did not say.
- **A page is a value of the option `page`,** so the check shoots every page and the studio's menu opens any. A draft has at most ten.
- **The open page is a shared value too,** set by the draft's own `pages.ts` on a press on a link, with an entry in the browser's history. Every page stays in the page while hidden.
- **A flow is for screens that are drafts of their own,** asked for that way or joined afterwards.
- **A hand-off makes each page a page of the project,** at its address, in the project's router.

## Turned down

- **A draft for each screen of one site.** What a person picks on one page is lost on the next, and there are as many links to send as pages.
- **Pages as states of one draft.** ADR 0151 turned it down already: the check and the editor would mix them with empty and error.
- **Reading the open page from the frame's address.** The studio keeps its channel there (`client/frame/runtime.ts`, `readHash`).
- **New code in the studio.** The option, the shared value and the browser's history already do it.

## Consequences

- The check costs one more pass for each page, and one more for each pair with a value of another option.
- An option holds at most ten values, so a larger site is split or keeps some screens out.
