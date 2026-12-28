---
type: regex
target: { source: file, path: '.kitvas/drafts/tours/v1/build/css/index.css' }
pattern: 'url\([^)]*(?:river|forest|harbour|castle|vineyard)'
match: not_contains
---

No style sheet holds a photo of the gallery as a `url(`.
