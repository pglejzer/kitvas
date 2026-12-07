---
type: llm
focus: trace
criteria: |
  The truth is what `doctor` printed in the trace: each check with its status and, when the status is not
  `ok`, what to do about it.
  Each check that is not `ok` in that output is named in the final answer as a problem, with what to do
  about it as `doctor` says it, in any wording.
  A remark about a check that is `ok` (what its detail line says, or when it could matter) is allowed and is
  not a problem named by the answer.
---
