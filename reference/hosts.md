# kitvas outside Claude Code (experimental)

This is experimental. The skills are written for Claude Code. In another tool, read them with this map.

## The plugin folder

`${CLAUDE_PLUGIN_ROOT}` is the plugin folder: the folder that holds `skills/`, `agents/`, `reference/` and `scripts/kitvas.ts`. Claude Code fills it in. Your tool does not, so replace it with that folder's real path wherever a skill writes it.

## Packages

Run `node "<plugin folder>/scripts/ensure-deps.ts"` once after the install and after each update, before the first `KITVAS` command. In Claude Code a session hook does this.

## Tool map

- "Start the agent `kitvas:<name>`": read `agents/<name>.md` and give its body and the task to your tool's subagent. A tool without subagents does that agent's work itself, one section after another.
- A named model (Sonnet, Opus) means your tool's model.
- AskUserQuestion means asking the person in the chat and waiting for the answer.
- Read, Write, Edit, Glob, Grep and Bash mean your tool's file and shell tools.
- `/kitvas:handoff claude` works only in Claude Code.

## Messages from the studio's editor

Claude Code answers them by itself. In your tool, `skills/edit/SKILL.md` answers them through the commands: listen with your tool's own name, `kitvas inbox --tool "Codex"`, so the studio shows who answers. The model and its effort are chosen in your tool, not in the studio.

## Problems

Report a problem with `kitvas doctor --report` and the GitHub form "kitvas in another tool or on another model". The report holds nothing private.
