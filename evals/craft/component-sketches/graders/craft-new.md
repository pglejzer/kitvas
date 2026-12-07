---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)\\?"?\s+craft\s+new\b[^|;&]*--subject[\s=]+[^a-z]{0,3}component'
min: 1
---

The draft is started with `craft new … --subject component`.
