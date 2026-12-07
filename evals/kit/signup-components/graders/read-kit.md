---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)["\\\s]+kit[\s\\]+(show|component)'
min: 1
---

Components are read through the CLI (`kit show` or `kit component`), not from the kit's files.
