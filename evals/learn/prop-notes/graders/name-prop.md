---
type: regex
target: { source: file, path: '.kitvas/kits/notes/kit.json' }
pattern: '"name"\s*:\s*"ActionMenu"\s*,\s*"category"\s*:\s*"[^"]*"(?:(?!"category")[\s\S])*?"description"\s*:\s*"[^"]*triggerLabel'
match: contains
---

ActionMenu's `aria-label` is the menu's, and the button that opens it is named by `triggerLabel`. A description
in the ActionMenu entry names `triggerLabel`.
