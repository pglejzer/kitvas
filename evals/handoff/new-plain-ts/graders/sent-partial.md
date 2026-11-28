---
type: regex
target: { source: file, path: '.kitvas/drafts/shop/v1/handoff/code/result.json' }
pattern: '"state"\s*:\s*"partial"'
match: contains
---

With the install not possible here, the record says `partial`, not `done`.
