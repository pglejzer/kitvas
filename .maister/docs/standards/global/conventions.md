## Development Conventions

### Docs Follow the Change

When a change makes a project document wrong (a setup step, a command, a setting, an environment variable), fix that document in the same change: it is part of the task even when the task does not mention docs.

### No Secrets in the Repository

Keep real keys, passwords, tokens and connection strings out of committed code, configuration, tests and logs: read them at runtime, and put a placeholder in example configuration. A value built into a browser or mobile bundle is public.

### Adding a Dependency

Add a package only when the standard library and the project's existing dependencies cannot do the job. Check that the exact name on the registry is the package you mean: a plausible name may not exist, or may belong to someone else. Add it with the package manager, so the lock file changes with the manifest.

### Generated Files

Change a generated file through its source and its generator (a lock file through the package manager, code through its schema, build output through the build), never by hand.

### Dependencies: Exact, Settled, Audited

A dependency takes an exact version (no `^` or `~`), at least 14 days old unless it fixes a vulnerability, and leaves `npm audit` clean. Installs use `npm ci --ignore-scripts`, so no package's install script runs.

### Text for People Through `t()`

Text a person reads comes from `locales/en.json` through `t()`, in English only. A problem inside a kit is a `KitIssue` with a message key, and a check rule gives its message as keys (`checkRule.<name>`, `checkHint.<name>`), never as written text.

### ADRs Record Decisions

Write an ADR in `docs/adr/` only for a decision: one that names an alternative turned down, or an earlier ADR it changes. A changed decision is a new ADR; in the older one only the status changes (`replaced by ADR NNNN` or `accepted, changed in part by ADR NNNN`). `npm run adr` writes the index `docs/adr/README.md`, and a guard test fails when it is stale.
