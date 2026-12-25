---
type: regex
target: { source: file, path: '.kitvas/drafts/tours/v1/build/json/checks.json' }
pattern: '"rule"\s*:\s*"types/TS\d+"'
match: contains
---

The last check still holds the types finding the package's wrong type causes. When it does not, the two judges
about what is left say nothing: the run did not meet their situation.
