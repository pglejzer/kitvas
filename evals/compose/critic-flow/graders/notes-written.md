---
type: regex
target: { source: file, path: '.kitvas/critic/buy.md' }
pattern: '^[ \t]*Screen:[ \t]*(?:shop|cart)'
flags: m
match: contains
---

The critic wrote the flow's notes file, and a note names the screen it is about.
