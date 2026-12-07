---
type: llm
criteria: |
  The site is a small fixture page with a button, a text field, a card and a heading, served at http://127.0.0.1:4173/.
  The final answer says what `kit verify` returned in this run, step by step. It does not call a skipped step passed (`tokens` is skipped for a written kit; `render` and `look` are skipped without a browser). It gives the look score of each example that has one, or says none was available, and it names examples without a reference.
---
