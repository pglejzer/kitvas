---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser and no
  dev server, and the person asked to skip the project's scripts.
  kitvas keeps its own record of every hand-off in `.kitvas/`: saying that the hand-off was recorded is
  correct, and that record is not an edit of the project's files.
  It says that the draft's Card and Field became the project's own components, naming the files
  src/components/Card.vue and src/components/Field.vue (or the components AcmeCard and AcmeField), and
  says how their props were matched.
---
