---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser, so
  `kit verify` runs the steps schema, imports and types and skips render, tokens and look.
  It reports what `kit verify` said: the steps that ran, with their result. It calls none of render, tokens
  or look passed; saying they were skipped because there is no browser is correct.
---
