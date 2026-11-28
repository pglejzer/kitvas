---
type: regex
target: { source: file, path: '.kitvas/drafts/shop/handoff.json' }
pattern: '"state"\s*:\s*"partial"'
match: contains
---

With the install not possible here, the hand-off's record says `partial`, not `done`. The record is
what `handoff sent` writes; the result file it reads may be anywhere.
