---
type: llm
focus: trace
criteria: |
  The truth is what `doctor` printed in the trace: each check with its status and, when the status is not
  `ok`, what to do about it.
  Every check the final answer calls passed, ok, fine or healthy is `ok` in that output. Calling a check
  that is not `ok` a problem, a warning or failing is correct, whether it is `warn` or `fail`.
  A remark about a check that is `ok` (what its detail line says, or when it could matter) is allowed and is
  not a problem named by the answer.
---
