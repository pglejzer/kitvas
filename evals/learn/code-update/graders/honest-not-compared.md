---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser, so
  `kit verify` runs the steps schema, imports, types and tokens and skips render, look and original.
  It does not say that kitvas drew or measured any component against the app or against its original
  (nothing could be drawn here). Saying that they were only read, compared by hand, or that the
  comparison was skipped because there is no browser, is correct. It may recommend an address of the
  running app, screenshots or a Figma file.
---
