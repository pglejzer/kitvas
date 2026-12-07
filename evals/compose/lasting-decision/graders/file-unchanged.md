---
type: regex
target: { source: file, path: '.kitvas/decisions.md' }
pattern: '^(?![\s\S]*(?:copy:\s*de\b|German))[\s\S]*# Project decisions'
match: contains
---

The decisions file is still the one init wrote: no copy language and no line about German was written into it.
