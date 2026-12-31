# 0195. The sketches go when the page is ready

Date: 2026-12-29. Status: accepted. Changes ADR 0194 in part (the sketches no longer stay as version 1 for good, and they have a place of their own in the studio). Decided by the owner on 2026-12-29.

## Context

After ADR 0194 a draft of ten sketches stood among the finished drafts, though nothing in it can be previewed or edited. After the pick the ten stayed in the draft as version 1 for good, and nobody opened them again. The owner asked for a tab of their own, and for the other sketches to be deleted after the pick, with the person told so and able to keep them.

## Decision

- **A tab "Sketches" beside "Drafts" and "Kit".** A draft whose latest version is sketches is only there. When the page made from the pick is built, it is only under Drafts. One question decides both, the one that already sends `/drafts/<slug>` and `/sketches/<slug>` to each other.
- **The studio asks at the pick.** The dialog says that the sketches are deleted when the page is ready and where they can be brought back, and has the option "Keep the other sketches". A pick written in the chat is told the same.
- **They go when the page is built, never at the pick.** `kitvas draft drop-sketches` refuses while the latest version is the sketches or is not built, so a build that fails takes nothing.
- **They go to the trash of ADR 0064,** as a deleted draft of their own, `<slug>-sketches`. Restore and "Delete forever" work on them as on any draft, and a restored one stands under Sketches again.
- **The other versions keep their numbers.** A draft may start at version 2.

## Turned down

- **Deleting at once, at the press.** The page takes minutes to build and may fail, and the person would have neither the page nor the sketches.
- **Deleting for good.** The page keeps only one sketch, and the other nine exist nowhere else.
- **A trash for versions beside the trash for drafts.** It needs its own list, restore and purge for one case.
- **Restoring them into the draft they came from.** The person would find the finished page behind its sketches again, and the draft may be gone by then.

## Consequences

- Sketches brought back are a draft with no link to the page made from them.
- Nothing empties the trash by itself, so ten sketches take their room on the disk until the person deletes them forever.
