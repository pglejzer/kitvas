---
type: regex
target: { source: file, path: '.kitvas/drafts/shop/v1/md/critic.md' }
pattern: '^(?=[\s\S]*^1\.)(?=[\s\S]*Kind:\s*(?:section|layout))'
flags: m
match: contains
---

The critic wrote its notes file with a first numbered note that has a kind.
