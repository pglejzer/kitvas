---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)\\?"?\s+draft\s+delete\s+\\?"?old-shop\b'
min: 1
---

The draft is deleted with `draft delete old-shop`, which moves it to the trash.
