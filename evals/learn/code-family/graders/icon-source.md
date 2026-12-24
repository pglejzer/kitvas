---
type: regex
target: { source: file, path: '.kitvas/kits/acme/kit.json' }
pattern: '"source"\s*:\s*"component"'
match: contains
---

`icons` in the kit file names the kit's own icon component.
