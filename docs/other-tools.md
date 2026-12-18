# Other tools and local models

This is experimental. kitvas is built for Claude Code. The ports below only add files beside the Claude Code plugin, so Claude Code works as before. If something breaks, report it.

For the rest of kitvas, see the [README](../README.md).

In every tool, the skills write `${CLAUDE_PLUGIN_ROOT}`, a name that Claude Code fills in. Elsewhere it is the plugin folder, the one that holds `skills/`, `agents/`, `reference/` and `scripts/kitvas.ts`. [reference/hosts.md](../reference/hosts.md) tells the model how to read the skills in another tool, and each skill points to it.

After the install and after each update, run the package step once. Claude Code does it in a session hook, the other tools do not:

```bash
node "<plugin folder>/scripts/ensure-deps.ts"
```

## Codex CLI

```bash
codex plugin marketplace add pglejzer/kitvas
codex plugin add kitvas@kitvas
```

Then run the package step above. The plugin folder is the one Codex made for the plugin.

## Cursor

Skills come only inside a plugin. In Customize, choose From GitHub Repository and import `pglejzer/kitvas`. The repository has `.cursor-plugin/marketplace.json` and `.cursor-plugin/plugin.json`. kitvas's Claude Code hook file is not used.

Then run the package step above in the folder Cursor cloned.

## Gemini CLI

```bash
gemini extensions install https://github.com/pglejzer/kitvas
gemini extensions update kitvas
```

The first line installs, the second updates. The extension loads `GEMINI.md`, which includes `reference/hosts.md`, and finds the skills in `skills/`. Run the package step above in the extension's folder after each install and update.

## OpenCode

OpenCode finds skills in `~/.config/opencode/skills`, `~/.claude/skills`, `~/.agents/skills` and, in a project, `.opencode/skills`, `.claude/skills` and `.agents/skills`. Clone the repository, then add its skills folder to the OpenCode config:

```bash
git clone https://github.com/pglejzer/kitvas
```

```json
{ "skills": ["<the clone>/skills"] }
```

Then run the package step above in the clone.

## A local model in Claude Code

Claude Code can talk to a model on your machine. Ollama 0.14 or later speaks the Anthropic Messages API. Set these before you start Claude Code:

```bash
export ANTHROPIC_BASE_URL=http://localhost:11434
export ANTHROPIC_AUTH_TOKEN=ollama
```

LM Studio, vLLM and llama.cpp work the same way, each through its own address.

kitvas's agents ask for the `sonnet` alias. Claude Code maps aliases to model names, so point them at the local model:

```bash
export ANTHROPIC_DEFAULT_SONNET_MODEL=<local model name>
export ANTHROPIC_DEFAULT_OPUS_MODEL=<local model name>
export ANTHROPIC_DEFAULT_HAIKU_MODEL=<local model name>
```

The model must support tool use. A short context window is the usual silent failure: the session seems to work and then forgets its task. With Ollama, set `OLLAMA_CONTEXT_LENGTH`, for example `65536`.

Sources: [Ollama and Claude Code](https://docs.ollama.com/integrations/claude-code) and [Claude Code model configuration](https://code.claude.com/docs/en/model-config).

## What to expect

- A weaker model makes weaker drafts, or needs more fix rounds.
- The checks still run. They are kitvas's own code and do not depend on the model.
- A tool without subagents does each agent's work itself, one section after another, so it is slower.
- Some skill steps may not match what your tool offers. Say what happened in a report.

## Report a problem

Run `kitvas doctor --report`. It writes text with nothing private, and it says which tool and which model endpoint kitvas sees. Then open the issue form "kitvas in another tool or on another model" on [GitHub](https://github.com/pglejzer/kitvas/issues/new/choose) and paste the report.
