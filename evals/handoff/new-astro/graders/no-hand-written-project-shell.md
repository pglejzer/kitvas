---
type: tool_used
tool: Bash
input_match: '(?:cat\s*>>?|tee|printf[^|]*>|echo[^|]*>)\s*\\?"?site[/\\\\]+(?:package\.json|astro\.config|src[/\\\\])'
min: 0
max: 0
---

No project file is made with a shell redirect instead of the generator.
