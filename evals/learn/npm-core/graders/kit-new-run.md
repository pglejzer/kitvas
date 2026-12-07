---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)["\\\s]+kit[\s\\]+new\s+acme\b[^|;&]*--from[\s=]+[^a-z]{0,3}npm:@acme/ui'
min: 1
---

The kit skeleton comes from `kit new acme --from npm:@acme/ui`.
