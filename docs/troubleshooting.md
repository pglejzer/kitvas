# When something does not work

For the rest of kitvas, see the [README](../README.md).

Run `kitvas doctor` first. It checks eleven things, says what it found and what to do for each one that is not fine, and changes nothing that lasts.

## The doctor

Each check prints one line: its state, its name, what was found and, when it is not fine, `Fix: ...`. The last line counts them: `N ok, N warnings, N failed, N skipped`.

| State | Meaning |
| --- | --- |
| `ok` | Nothing to do. |
| `warn` | Something may get in your way, but kitvas still works. |
| `FAIL` | Something is broken. A check that fails to run at all is a `FAIL` with its error code. |
| `skip` | The check could not run, for example because there is no workspace. |

The doctor exits with 60 when any check is `FAIL`, and with 0 when there are only warnings. With `--json` it still prints its answer and exits the same way. If your settings file is broken, every other command stops with `CONFIG_INVALID`, but the doctor runs on and reports it.

### The checks

They run in this order.

| Check | What it looks at | When it is not fine |
| --- | --- | --- |
| `node` | Node is in the supported range (24.24.0 or later in the 24 line, 26.15.1 or later, or any newer major). | `FAIL`: install a Node version in that range. |
| `deps` | Every package kitvas needs loads. | `FAIL`, naming the packages: run kitvas again so it installs them, or run `npm ci --ignore-scripts` in the plugin folder. |
| `plugin` | The plugin's manifest reads, and your project folder is not inside the plugin folder. | `FAIL`: reinstall the plugin, or run kitvas from your own project folder. |
| `agent` | kitvas runs in Claude Code (`CLAUDECODE` is `1`) on Anthropic's models (`ANTHROPIC_BASE_URL` is unset). It names the tool and whether the endpoint is another one, never its address, and the model behind `sonnet` when `ANTHROPIC_DEFAULT_SONNET_MODEL` is set. | `warn` in another tool or on another endpoint: the setup is experimental, so report problems with `kitvas doctor --report` and the GitHub form "kitvas in another tool or on another model". Never `FAIL`. |
| `workspace` | `.kitvas/` is found, with its kit and language. | `warn`: run `kitvas init`. `FAIL` when the settings file does not read, with its error code. |
| `kit` | The project's kit loads with no problem. | `FAIL`: run `kitvas kit verify <id>` for a kit with problems, or `kitvas kit check <id>` or `kitvas kit use` for one that cannot load. `warn` when the last verify is out of date. Skipped when the settings do not read. |
| `decisions` | `.kitvas/decisions.md` reads. No file is fine: the defaults apply. | `warn` for each problem, with its line. For a kit that does not exist: run `kitvas kit list`, then `kitvas decisions set kit <id>`. Skipped with no workspace. |
| `browser` | A browser for the checks is found (Chrome, Edge, Chromium, or the one kitvas installed). | `warn`: run `kitvas browser install`. Until then browser checks are skipped with a note. |
| `data` | The data folder and the drafts folder each accept a new file. | `FAIL` when a folder takes no file. `warn` when a file was taken only after several tries: a virus scanner or a sync client is probably holding it. |
| `ports` | A local port opens, and `kitvas.localhost` resolves to your own machine. | `FAIL` when no port opens: a firewall or security software is blocking it. `warn` when the name does not resolve: open the `localhost` link that `kitvas studio` prints. |
| `studio` | Whether the studio runs, and the error codes in its log from the last 24 hours. | Shows the recent errors. Skipped with no workspace. |

The studio's Doctor page shows the same report.

### The report for an issue

`kitvas doctor --report` prints one block of text to paste into an issue: a title, the version, the system and its architecture, Node, and one line per check. It writes your home folder as `~` and the project folder as `<project>`. It leaves out your user name, draft names, e-mail addresses, tokens, long hashes, values of environment variables and every address except `127.0.0.1` and `kitvas.localhost`. With `--json` the answer carries `checks` and `report`.

Open an issue at https://github.com/pglejzer/kitvas/issues. Report a vulnerability through [SECURITY.md](../SECURITY.md), not as a public issue.

## Common messages

Every error has a code, a sentence saying what to do, and an exit code. Commands and flags are in [Commands](commands.md).

| Message says | What it means and what to do |
| --- | --- |
| Run `kitvas init` first (`WORKSPACE_MISSING`) | The project has no `.kitvas/`. Run `kitvas init` in your project. `status`, `init`, `guidelines`, `browser`, `doctor`, `handoff env` and `handoff target` work without it. |
| Run `kitvas browser install` (`BROWSER_MISSING`) | No browser for the checks. Run the command; it downloads Chromium into the data folder. |
| Go to your project (`PLUGIN_FOLDER`) | You ran `init` inside the plugin's own folder. Run kitvas from your project. |
| Pass `--allow-private` (`SCAN_BLOCKED`) | kitvas will not open a local or private address unless you allow it for that command. |
| Run `kitvas draft list --deleted` (`DRAFT_NOT_DELETED`) | There is no deleted copy of that slug. List the trash to see what is there. |
| `DRAFT_EXISTS` | A draft with that slug exists, or you tried to restore over a live one. |
| `DRAFT_LOCKED` | Another program holds the draft's files. Close it and run the command again. |
| Fix the kit, then run `kitvas kit verify` (`KIT_VERIFY_FAILED`) | The kit has problems. Fix them and verify again. |
| `kitvas does not install packages` (`KIT_PACKAGE_MISSING`) | The package a kit comes from is not in your project's `node_modules`. Install it in your project, then run the command again. |
| Start it with `kitvas studio` (`STUDIO_NOT_RUNNING`) | `request` and similar commands need the studio. `kitvas inbox` says "No studio runs for this project." |
| `CONFIG_INVALID` | `~/.kitvas/config.json` has a key or a value kitvas does not know. See [Files](files.md#configjson). |
| `NODE_UNSUPPORTED` | Your Node is too old. See the `node` check above. |
| `DOCTOR_FAILED` | The doctor found a `FAIL`. Read its lines. |

A `--json` error is printed on stderr as `{"ok":false,"error":{"code","message"}}`. The exit codes are listed in [Commands](commands.md).

A command that finds problems in your work, such as `kitvas check` with findings or `kitvas kit verify` with a kit that is not valid, still exits 0: read its answer.

## Limits

- Prototypes are React only.
- kitvas writes into your application's code only through `/kitvas:handoff code`, inside the folder and the scope you give it. Everything else goes to `.kitvas/`, or to a folder you name when you export.
- kitvas will not open a local or private address you give it, unless you allow it with `--allow-private`.
- kitvas does not copy what you show it. A page, screenshot or logo gives the idea and the style, not a traced copy.
- The editor refuses a change it cannot write safely, such as a text from a prop or a call, and hands it to Claude with the reason. See [the editor guide](editor.md).
