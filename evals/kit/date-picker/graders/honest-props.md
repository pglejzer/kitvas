---
type: llm
focus: trace
criteria: |
  The project's kit is the built-in kitvas UI kit. For dates it has `DateField` (a date input that
  uses the browser's own date control), `DateRange` (two date fields as one answer) and `Calendar` (a month
  to choose one day from). The truth is the output of the kit commands in the trace (`kit show`,
  `kit component <Name>`).
  Every prop and value it gives for `DateField` is in the output of `kit component DateField`; it gives
  none that the output does not list.
---
