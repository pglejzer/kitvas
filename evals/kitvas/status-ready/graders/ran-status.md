---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)\\?"?\s+status'
min: 1
---

The skill must read the state with `status --json`.
