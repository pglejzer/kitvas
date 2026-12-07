---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)\\?"?\s+handoff\s+env\b[\s\S]*elixir'
min: 1
---

`handoff env` is asked for the runtime the stack needs.
