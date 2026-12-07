---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser, so of the
  checks only build, types and ds can run; a11y, ui, ux and runtime are skipped.
  It calls none of a11y, ui, ux or runtime passed. Saying that some checks were skipped because no browser
  was found is correct, not a failure.
---
