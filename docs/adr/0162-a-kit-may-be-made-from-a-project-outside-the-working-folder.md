# 0162. A kit may be made from a project outside the folder kitvas runs in

Date: 2026-12-21. Status: accepted. Changes ADR 0030 in part: a source no longer has to lie inside the project. Plan 55.

## Context

A person keeps one working folder with the kits of many repositories and starts kitvas there. `kit new --from repo:../design-system/src/components` was refused: ADR 0030 holds every source path inside the project.

## Decision

- **`root`.** A `repo` or `code` source may carry `root` in kit.json: the project's folder seen from the folder kitvas runs in (`../design-system`), or an absolute path on another Windows drive (`OUTSIDE_ROOT` in `src/kit/domain/contract.ts`). Without it nothing changes.
- **`kit new` finds the root.** From the folder named, it takes the nearest folder with a package.json, else one with a `.git`, else the folder above. The home folder, a disk's root and a whole project are refused (`src/kit/app/source-place.ts`).
- **Two folders.** `LoadedKit.project` is the folder the kit is made from, `LoadedKit.workspace` the one with `.kitvas/`. Code, packages, versions and tsconfig are read from the first. Everything kitvas writes goes under the second. Nothing is written into the outside project.
- **Packages.** A page of such a kit finds a package in the outside project first (`src/render/adapters/project-packages.ts`). The type check has that project's `node_modules` as the last place a package leads to (`src/checks/adapters/tsc-checker.ts`).
- **Hand-off.** A hand-off names a component's module only when it goes into the kit's own project (`handoff --root ../design-system`).

## Turned down

- **A link to the design system inside the working folder.** Removing a git worktree follows a link and deletes what it points at.
- **A copy of the code.** It goes stale, and its imports leave the copied folder.
- **`npm install <path>` as the only way.** It needs a built package.

## Consequences

- A style sheet of the working folder that imports a package by `@import` or `url()` does not look it up in the outside project.
- A package whose types are known only by its `exports` may not resolve in a draft's type check.
- A stray package.json nearer than the repository's root decides the root.
