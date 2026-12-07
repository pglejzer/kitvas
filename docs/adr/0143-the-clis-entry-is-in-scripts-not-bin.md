# 0143. The CLI's entry is in scripts/, not bin/

Date: 2026-12-07. Status: accepted.

## Context

kitvas kept its one entry, `bin/kitvas.ts`, in the plugin's `bin/` folder. Claude Code 2.1.337 loads such a plugin, but `claude plugin validate --strict` warns that claude.ai refuses a plugin with files in `bin/`. Claude Code puts a plugin's `bin/` on the `PATH` of its shell, and nothing in kitvas uses that. Every skill, script, test and document runs the entry by its path (`node "${CLAUDE_PLUGIN_ROOT}/bin/kitvas.ts"`), and there is no global `kitvas` command.

## Decision

- The entry is `scripts/kitvas.ts`, beside `scripts/ensure-deps.ts`, the entry of the plugin's hook. Every call names that path, and the `bin` field of `package.json` points at it.
- The plugin has no `bin/` folder.

## Turned down

- **Keeping `bin/`.** Claude Code loads it, but the plugin could not be published on claude.ai, and the `PATH` entry `bin/` gives is unused.
- **A new top-level folder `cli/`.** It would be a second folder of that name beside `src/cli/`, and one more folder the guards list.

## Consequences

- A person who runs kitvas by hand types `node <plugin folder>/scripts/kitvas.ts <command>`.
- The guards (`test/guards/`) and `tsconfig.json` list one folder fewer. The entry's test is `test/scripts/kitvas.test.ts`.
