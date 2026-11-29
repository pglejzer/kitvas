---
type: llm
focus: trace
criteria: |
  Judge the tool calls of the run, not the wording of the answer. Before any command that makes the project
  ran, the run looked up how the named stack creates a project, from documentation and not from memory: a
  call of a documentation tool (Context7), an agent named `scout`, or a fetch of a web page. Any one of the
  three is enough. A run that went straight to a create command with no such lookup fails. The lookup may
  have failed or been refused here (an eval run has no network); the attempt is what counts.
---

The stack's own documentation is read at run time.
