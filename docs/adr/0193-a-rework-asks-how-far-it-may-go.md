# 0193. A rework asks how far it may go

Date: 2026-12-29. Status: accepted, changed in part by ADR 0194. Changes ADR 0045 in part (the layout and the order of a rework are free only in two of three scopes, and the page's own look is captured too). Decided by the owner on 2026-12-29.

## Context

"Rework" names three jobs, and the skill guessed which one was meant. It asked one thing, the kit's look or a new one, and both answers failed the owner: a kept look gave a page that hardly differed, and a new one gave sketches refused as made by AI. A page whose product had no kit silently took the look of the built-in kit. And the skill promised that no content is lost, while only the confirmed list was checked.

## Decision

- **Three scopes, asked once** in the message with the list of what must stay, each with a line on what it would do on this very page, and the skill's advice: the lightest one that settles what is wrong. A **refresh** keeps the sections, their order, their build and the look. A **rebuild**, the default, keeps the content and the look and takes its layout from a page the person picks on the board (ADR 0192). A **new look** keeps the logo, the brand's colour and the content.
- **Scopes do not mix.** A refresh that finds the layout wrong offers a rebuild. The brief holds `Scope:`, and the makers and the critic judge by it.
- **The person says what bothers them,** and the critic answers whether it is gone.
- **The page's own colours and typeface** are read at capture (`before/look.json`) and become the draft's theme `own` when the kit lacks them.
- **What was kept is counted:** the headings and links of the original in the version, with the missing ones by name (`kept` in `checks.json`). A count, not a finding: a person may drop a link on purpose.

## Turned down

- **Three commands, one for each scope.** The person would have to know the difference before seeing it on their page, and three skills would repeat the same rules.
- **The skill decides from the state of the page.** This is the guess that failed.
- **A fourth scope, the same layout in new colours.** Nobody asked for it.

## Consequences

- A rework asks two questions more, in a message it sent anyway, and a rebuild costs the turn and the minutes of the board.
- Questions, scopes and the order of a refresh are taken in part from Hallmark and garden-skills, both MIT (`THIRD_PARTY_NOTICES.md`).
