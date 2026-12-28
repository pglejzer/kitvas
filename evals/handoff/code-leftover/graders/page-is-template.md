---
type: regex
target: { source: file, path: 'templates/shop.html' }
pattern: '^(?=[\s\S]*\{%-?\s*extends\s+[\x22\x27]base\.html[\x22\x27])(?=[\s\S]*City Cruiser)(?=[\s\S]*Rent this bike)(?![\s\S]*(?:_shop_(?:offer|terms)|className=|<(?:Stack|Heading|Text|Button)\b|@kit|--kit-|import\s))'
match: contains
---

The page is a template of the project with the draft's words: it extends `base.html`, holds nothing of the draft's
technology and includes neither part any more.
