---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)\\?"?\s+handoff\s+env\b'
min: 1
---

The programs the stack needs are asked of `handoff env`, not guessed.
