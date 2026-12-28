---
type: regex
target: { source: file, path: '.kitvas/kits/acme/kit.json' }
pattern: '^(?=[\s\S]*<Action\b[^<>]*\bhref=)(?=[\s\S]*<Action\b(?![^<>]*\bhref=)[^<>]*>)'
match: contains
---

The action renders an `a` with an address and a `button` without one, and the kit has an example of each.
