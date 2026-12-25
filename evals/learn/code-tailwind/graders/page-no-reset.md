---
type: regex
target: { source: file, path: '.kitvas/kits/acme/styles/page.css' }
pattern: '(?<!/)\*\s*(?:[,{]|::?[a-z])'
match: not_contains
---

The page sheet has no rule for every element (`*`): Tailwind brings its own reset.
