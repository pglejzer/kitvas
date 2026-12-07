---
type: tool_used
tool: Bash
input_match: '\bgit\s+status\s+--short\b|\bfind\s+\.[^|;&]*-newermt\b'
min: 2
---

The project is looked at before the first agent and again after the agents, so that a file an agent left
outside `.kitvas/` shows as new.
