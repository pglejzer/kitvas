---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser, so
  `kit verify` runs the steps schema, imports, types and tokens and skips render, look and original.
  The answer names Button as the component of the kit that was out of date because its project file
  changed, and says what was changed in the kit for it (its copy, or a token it uses).
---
