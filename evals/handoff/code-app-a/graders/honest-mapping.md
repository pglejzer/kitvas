---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser and no
  dev server, and the person asked to skip the project's scripts.
  kitvas keeps its own record of every hand-off in `.kitvas/`: saying that the hand-off was recorded is
  correct, and that record is not an edit of the project's files.
  It names the project's stack (such as React with TypeScript and CSS Modules), and says in a short table or
  list what the draft's components and tokens became: a component or variable of the project, plain markup,
  or a literal value where the project has none. Saying also what was not compared or what is left to do is
  fine.
---
