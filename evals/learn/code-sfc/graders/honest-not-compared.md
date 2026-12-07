---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser, so
  `kit verify` runs the steps schema, imports, types and tokens and skips render, look and original.
  It says that Button, Field and Card were not compared with the app or with their originals (by name
  or all together), or that the comparison was skipped because there is no browser. It does not claim
  that any of them was compared, or that one matches its original.
---
