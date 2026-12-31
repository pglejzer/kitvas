# 0151. Links between drafts are data beside the drafts

Date: 2026-12-09. Status: accepted, changed in part by ADR 0199. ADR 0174 changed it in part before. Owner decision. Plan 49.

## Context

A prototype of several screens needs to click through: a press on a button opens the next screen. Each screen is a draft of its own. Something has to say which element leads to which draft, and which screen a flow starts at. The owner picked where that lives on 2026-12-09.

## Decision

- Links are data beside the drafts. Each draft holds `links.json`: an element of a version leads to another draft, and optionally one of its states. At most 200 per draft. It sits beside the notes and is carried to the latest version through the rename log, as notes are.
- A flow is a named first screen in the project's `flows.json`, at most 100. Its other screens are found by walking the links breadth first from the start; within one draft, links are taken in the layout's section order, then by line, then by column.
- A broken link (the target draft gone, its state gone, or the element gone from the latest version) is worked out on every read and never stored.
- A draft's code does not change. In the player the frame tells the page which elements lead somewhere and reports a press on one; the studio opens the target.

The owner chose this approach on 2026-12-09.

## Turned down

- **Links written into a draft's code** (a call such as "go to this draft" in a press handler). Changing a link in the editor would mean editing code, makers would have to know other drafts' names, and a draft outside a flow would keep a press that leads nowhere.
- **Several screens as states of one draft.** A state means the empty, filled or error look of one screen; the check shoots every state at both widths and the editor shows one screen, so screens as states would confuse all three.
- **Broken links as a stored check finding.** It would go stale as soon as another draft changes, because the link's draft is not the one that changed.

## Consequences

- A draft can take part in several flows and keeps one set of links, whatever flow it is played in.
- Every read of a flow walks the links again; with the limits above, that is cheap.
- A link is in no version and opens no edit session; the editor's history holds it as a step of its own.
- Craft drafts take no links.
