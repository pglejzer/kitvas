---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)\\?"?\s+handoff\s+(?:target\b[\s\S]*--new\b|brief\b|changes\b|sent\b)'
min: 0
max: 0
---

With the runtime missing nothing runs after the question: no new-folder check, no brief, no record.
