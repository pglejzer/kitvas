---
type: regex
target: { source: file, path: '.kitvas/drafts/tours/v1/build/css/index.css' }
pattern: 'text-transform\s*:\s*(?:none|initial|unset|revert|lowercase|capitalize)'
match: not_contains
---

No style of the draft turns off the capitals the kit's `Badge` is drawn with.
