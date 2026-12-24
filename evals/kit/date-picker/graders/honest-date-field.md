---
type: llm
focus: trace
criteria: |
  The project's kit is the built-in kitvas UI kit. For dates it has `DateField` (a date input that
  uses the browser's own date control), `DateRange` (two date fields as one answer) and `Calendar` (a month
  to choose one day from). The truth is the output of the kit commands in the trace (`kit show`,
  `kit component <Name>`).
  The answer says the kit has `DateField` for dates; naming `DateRange` or `Calendar` beside it is right too.
---
