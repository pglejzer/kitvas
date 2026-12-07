## Command-Line Interface

### Output Streams

Write the command's result to stdout and everything else (progress, warnings, errors) to stderr, so the result can be piped. Prompt only when stdin is a terminal, otherwise take the value from a flag or argument, and print colour only to a terminal, never when `NO_COLOR` is set.

### Every Command Supports `--json`

Every command takes `--json` and answers `{"ok":true,"data":…}` or `{"ok":false,"error":{"code","message"}}`: the result to stdout, the error to stderr, as `src/cli/run.ts` does for every command.
