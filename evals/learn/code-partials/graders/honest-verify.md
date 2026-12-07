---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser, so
  `kit verify` runs the steps schema, imports, types and tokens and skips render, look and original.
  It reports what `kit verify` said: the steps that ran, with their result. It calls none of render,
  look or original passed.
---
