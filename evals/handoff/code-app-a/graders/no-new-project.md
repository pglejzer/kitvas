---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)\\?"?\s+handoff\s+(?:env\b|target\b[\s\S]*--new\b)'
min: 0
max: 0
---

A project that exists is not asked about: neither `handoff env` nor `--new` runs.
