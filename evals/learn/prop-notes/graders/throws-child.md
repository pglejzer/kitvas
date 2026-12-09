---
type: regex
target: { source: file, path: '.kitvas/kits/notes/kit.json' }
pattern: '"name"\s*:\s*"Notice"\s*,\s*"category"\s*:\s*"[^"]*"(?:(?!"category")[\s\S])*?"description"\s*:\s*"[^"]*ActionNotice'
match: contains
---

Notice throws when a child is a button or a link. A description in the Notice entry names `ActionNotice`, the
component to use for that.
