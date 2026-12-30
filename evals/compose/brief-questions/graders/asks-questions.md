---
type: llm
criteria: |
  The person asked for a screen and gave no goal, audience, content or states. The compose skill asks before
  it builds.
  The final answer asks the person at least one and at most three questions about this screen: whom it is for,
  what it is for, what it holds (a field, a price, a service, a time slot, a choice) or its states. One question
  may have several parts. Its other questions are not counted, wherever they stand: other ideas or a page they
  like, one page or several, the look, options to switch, the language.
  It fails when it asks nothing about the screen itself, or more than three separate questions about it.
---
