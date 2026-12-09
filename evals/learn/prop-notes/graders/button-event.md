---
type: regex
target: { source: file, path: '.kitvas/kits/notes/kit.json' }
pattern: '"name"\s*:\s*"PressButton"\s*,\s*"category"\s*:\s*"[^"]*"(?:(?!"category")[\s\S])*?\{\s*"name"\s*:\s*"onClick"'
match: contains
---

PressButton passes every prop on to its button, so the kit lists the event prop `onClick` on it, though the
types spell it out nowhere in the component's own props.
