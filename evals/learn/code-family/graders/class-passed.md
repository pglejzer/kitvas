---
type: regex
target: { source: file, path: '.kitvas/kits/acme/components/Bar.tsx' }
pattern: '<Action\b[^>]*\bclassName='
match: contains
---

The bar's sheet styles its action, so the bar gives the action a class of its own as `className`, and does not
write a selector for the action's own class.
