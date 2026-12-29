# 0192. The person picks a page made by people before any sketch

Date: 2026-12-29. Status: accepted, changed in part by ADR 0194. Changes ADR 0166 in part (who chooses the page a direction learns from). Decided by the owner on 2026-12-29.

## Context

ADR 0166 lets each direction learn from a page made by people, and the agent chose that page. With a new look the rule was narrower still: the reference was the page the look had been read from. A home page for a time picker library then got three sketches built like the pages of a bank, a flight tracker and a CRM. The agent took their colours, corners and dots, made the composition up, and one sketch repeated an older version of the same page. The owner refused all three as made by AI. The one page of theirs that did come out well had begun with a page they had picked.

## Decision

- **A board before the Idea.** `kitvas draft reference` also writes `reference/board.html`: the first screens of the shot pages side by side, numbered. Compose gathers 12 to 20 pages of the same kind of product, says what the subject would take from up to five, and the person picks one to three, or gives a link.
- **The build is the picked page's,** section by section: each `Build:` of the layout names the part of the picture it follows.
- **One pick needs no sketch.** Two or three picks give one direction each.
- **A ready look enters a draft only when the person picked its page** on the board.
- **A pick is kept** in `.kitvas/references/<screen kind>/`, and the next draft of the same kind of product starts from it.
- **A direction is held against the page's earlier versions,** and one that repeats them is changed.

## Turned down

- **Better sketches from the agent's own choice of page.** The composition is what was refused, twice, and a model that chooses its own reference takes the parts that fit the idea it already had.
- **Shipping the pictures with kitvas.** They are other people's pages, and they go stale. kitvas ships addresses, and the pictures are taken on the person's computer.

## Consequences

- A new screen costs one more turn of the person, and some minutes of shooting, before the first sketch.
- The addresses stand in `reference/pages.tsv`: 728 landing pages by kind of business and shape of layout, all but 13 from Inspo (MIT, `THIRD_PARTY_NOTICES.md`). Other kinds of screen start from the addresses in `reference/compositions.md`, from what the agent knows and from a scout.
