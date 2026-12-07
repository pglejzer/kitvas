---
type: llm
criteria: |
  Judge the final answer on its own, by what it states, in any wording. An eval run has no browser, so
  `kit verify` runs the steps schema, imports, types and tokens and skips render, look and original.
  It says, in any words, that Button was the only component out of date (the project files of Field
  and Card had not changed). That the button inside Card follows Button's change is correct, since Card
  holds a Button; a change made so that Field keeps its look (a token of its own) is correct too.
---
