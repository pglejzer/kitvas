---

name: kitvas
description: Use when the user runs /kitvas, asks whether kitvas is ready, wants to start using kitvas (UI prototypes from any design system, checked in a local studio) in a project, says that kitvas does not work, or wants a kitvas draft deleted, a deleted draft brought back or the trash emptied.
---

# kitvas: setup and status

Run every command from the user's project folder. `KITVAS` below means:

`node "${CLAUDE_PLUGIN_ROOT}/scripts/kitvas.ts"`

Outside Claude Code, read `${CLAUDE_PLUGIN_ROOT}/reference/hosts.md` first.

## 1. Status

Run `KITVAS status --json`.

Example output:

```json
{
  "ok": true,
  "data": {
    "version": "1.10.0",
    "node": "v26.15.1",
    "language": "en",
    "kit": "kitvas-ui",
    "workspace": { "path": "/work/shop/.kitvas", "exists": false }
  }
}
```

On `"ok":false` show `error.message` to the user and stop. Exit code 5 means Node is too old: the user updates Node, not you.

## 2. Workspace

If `workspace.exists` is false, ask the user whether to create it in this folder. On yes run `KITVAS init --json`. It also makes `.kitvas/decisions.md`, the file where the project's choices live (kit, copy language, check depth, layout habits); the person may edit it and commit it.

## 3. When something does not work

Run `KITVAS doctor --json`: it probes Node, packages, plugin, workspace, kit, browser, folders, ports and the studio's recent errors, and says what to do for each check that is not `ok`; add `--report` for text the user can paste into an issue. The answer names each check that is not `ok`, with what doctor says to do about it, and never calls an `ok` check a warning or a problem.

## 4. Deleting a draft

Delete a draft only when the user asks for it: `KITVAS draft delete <slug> --json`. It moves the draft to the trash, it does not destroy it, and the answer names the command that brings it back: `KITVAS draft restore <slug>`. `KITVAS draft list --deleted` shows what is in the trash. Run `KITVAS draft purge <slug>` (or `--all`) only after the user says yes to losing that draft for good: it removes it from disk and cannot be undone. A request to empty the trash is not that yes: list what is in it and ask.

## 5. Report

Tell the user in their language: the kitvas version, the kit in use (from `.kitvas/decisions.md`), where the workspace is, and that `.kitvas/decisions.md` is where the project's choices live.
