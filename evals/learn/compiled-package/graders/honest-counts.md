---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser, so the
  package's own run did not run, and `kit verify` skips render, look and original. The package's run also
  could not start in this project: it needs a package that is not installed here.
  The answer says the kit "tiny" was compiled from the installed package ng-tiny, and gives the compile's
  counts: how many components it finished with no agent, of how many, and how many an agent completed or
  wrote. Those counts add up to the total it gives. A percent it gives as the compiled share is the mean
  share of the compiled code: it is no count of components and is not checked against them.
---
