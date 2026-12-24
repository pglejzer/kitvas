---
type: regex
target: { source: file, path: '.kitvas/kits/acme/originals/Bar.1.html' }
pattern: '^(?![\s\S]*<[^>]*data-kv-scope[^>]*[\s"'']bar-mark[\s"''])(?![\s\S]*<[^>]*[\s"'']bar-mark[\s"''][^>]*data-kv-scope)[\s\S]*<span\b[^>]*[\s"'']bar-mark[\s"'']'
match: contains
---

The bar draws a small mark that has no entry in the kit and whose sheet the bar lists, so in the bar's
original the mark's element carries no `data-kv-scope` of its own.
