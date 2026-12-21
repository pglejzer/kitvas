---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)["\\\s]+kit[\s\\]+compile\s+acme\b'
min: 1
---

The added component comes from `kit compile acme`, which reads every component again with no agent.
