---
type: regex
target: { source: file, path: '.kitvas/kits/acme/originals/Action.1.html' }
pattern: 'data-kv-slot'
match: not_contains
---

What an example passes into the action's slot has no component behind it, so it takes no `data-kv-slot`.
