---
type: regex
target: { source: file, path: '.kitvas/drafts/tours/v1/build/js/index.js' }
pattern: '^(?=[\s\S]*\.\./img/)(?=[\s\S]*jsxDEV\d*\)?\(\s*"img",[\s\S]{0,400}?\bloading:\s*"lazy")'
match: contains
---

The gallery's photos, which come from data, are `img` elements from the draft's `img` folder, loaded lazily.
