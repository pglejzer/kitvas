---
type: regex
target: { source: file, path: '.kitvas/kits/acme/kit.json' }
pattern: '"styles"\s*:\s*\[[^\]]*BarMark\.vue'
match: contains
---

The mark has no entry of its own, so the component that draws it lists its file in `styles`.
