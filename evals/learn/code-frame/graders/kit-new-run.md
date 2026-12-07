---
type: tool_used
tool: Bash
input_match: '(?:kitvas\.ts|\$\{?\w+\}?|(?:\b|\\n)K(?:ITVAS)?)["\\\s]+kit[\s\\]+new\b(?=[^|;&]*?[\s"\\]acme\b)(?=[^|;&]*?--from[\s=\\]+[^a-z]{0,3}code:[^\s|;&]*?\bsrc(?:/components)?/?(?=[\s"\\]|$))'
min: 1
---

The kit skeleton comes from `kit new acme --from code:src`, or from `code:src/components`.
