---
type: regex
target: { source: file, path: '.kitvas/kits/acme/originals/Pair.1.html' }
pattern: '^\s*<div\b[^>]*data-kv-scope="Pair"[\s\S]*<h3\b[\s\S]*<p\b'
match: contains
---

The original of Pair, which has two root elements in the source, is one `div` carrying the scope mark around
the heading and the note.
