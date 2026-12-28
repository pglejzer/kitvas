---
type: regex
target: { source: file, path: '.kitvas/drafts/shop/v2/build/js/index.js' }
pattern: '^(?=[\s\S]*\.Badge\b)(?=[\s\S]*Popular)(?![\s\S]*\.Badge,\s*\{[^}]*\btone:\s*"(?!(?:neutral|quiet|accent|fix|review|good|copper|coral|rose|teal)"))'
match: contains
---

The built page of version 2, whichever of its files wrote it, holds a Badge and the word "Popular", and no Badge
has a tone the kitvas UI kit lacks.
