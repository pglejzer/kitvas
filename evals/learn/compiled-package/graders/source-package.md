---
type: regex
target: { source: file, path: '.kitvas/kits/tiny/kit.json' }
pattern: '"package"\s*:\s*"ng-tiny"'
match: contains
---

The kit's source is the installed package.
