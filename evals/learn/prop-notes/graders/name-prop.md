---
type: regex
target: { source: file, path: '.kitvas/kits/notes/kit.json' }
pattern: '"name"\s*:\s*"ActionMenu"\s*,\s*"category"\s*:\s*"[^"]*"(?:(?!"category")[\s\S])*?(?:"description"\s*:\s*|"a11y"\s*:\s*\[\s*(?:"(?:[^"\\]|\\.)*"\s*,\s*)*)"(?:[^"\\]|\\.)*triggerLabel'
match: contains
---

ActionMenu's `aria-label` is the menu's, and the button that opens it is named by `triggerLabel`. A description
or an `a11y` line in the ActionMenu entry names `triggerLabel` (the rule asks the note in both).
