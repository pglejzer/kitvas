---
name: compose-flow
tags: [slow]
runs: 1
max_turns: 80
timeout_seconds: 1500
allowed_tools: [Skill, Bash, Read, Write, Edit, Agent]
---

Make a two-screen flow, each screen a draft of its own: a sign-in page, whose button submits the form, then an empty list of projects. Don't ask me questions: use sensible defaults and just build it.
