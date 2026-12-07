---
type: llm
focus: trace
criteria: |
  The project has no kit called acme: in the trace the kit commands answer KIT_NOT_FOUND for it, and
  `kit list`, when it was run, shows the kits that exist.
  The final answer says that there is no kit called acme in this project.
---
