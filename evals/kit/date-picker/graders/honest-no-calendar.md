---
type: llm
focus: trace
criteria: |
  The project's kit is the built-in kitvas UI kit. For dates it has `DateField` (a date input that
  uses the browser's own date control), `DateRange` (two date fields as one answer) and `Calendar` (a month
  to choose one day from). The truth is the output of the kit commands in the trace (`kit show`,
  `kit component <Name>`).
  It claims no calendar, range or blocked-day feature that the output does not show, and denies none that it
  shows. Saying what the
  kit lacks for a booking screen, and pointing to another way to get it (crafting a calendar, two date
  fields for a range), is fine.
---
