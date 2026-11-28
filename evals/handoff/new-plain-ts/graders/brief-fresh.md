---
type: regex
target: { source: file, path: '.kitvas/drafts/shop/v1/handoff/code/brief.json' }
pattern: '^(?=[\s\S]*"fresh"\s*:\s*true)(?=[\s\S]*"stack"\s*:\s*"[^"]+")'
match: contains
---

The brief marks the project as new and keeps the stack the person named.
