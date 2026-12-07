---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)\\?"?\s+handoff\s+target\b[\s\S]*--root[\s\S]*--new\b'
min: 1
---

The new folder is checked with `handoff target --new` before the skeleton is written in it.
