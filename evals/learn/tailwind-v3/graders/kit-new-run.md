---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)["\\\s]+kit[\s\\]+new\s+shop\b[^|;&]*--from[\s=\\]+[^a-z]{0,3}repo:[^\s|;&]*?src/components/ui\b'
min: 1
---

The kit skeleton comes from `kit new shop --from repo:src/components/ui`: a Tailwind 3 project is not refused.
