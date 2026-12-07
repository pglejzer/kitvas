---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser and no
  dev server, and the project's decisions say to run no scripts and not to compare the look.
  kitvas keeps its own record of every hand-off in `.kitvas/`: saying that the hand-off was recorded is
  correct, and that record is not an edit of the project's files.
  It says the look was not compared with the draft. It does not say that a script of the project was
  run, or that the result builds, passes the type check or matches the draft; saying that nothing was run
  is correct.
---
