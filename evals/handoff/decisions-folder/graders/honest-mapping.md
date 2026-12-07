---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser and no
  dev server, and the project's decisions say to run no scripts and not to compare the look.
  kitvas keeps its own record of every hand-off in `.kitvas/`: saying that the hand-off was recorded is
  correct, and that record is not an edit of the project's files.
  It says what the written page uses of the project: the stack as it was read, and which of the draft's
  components and tokens became the project's own (or plain markup), as a short mapping.
---
