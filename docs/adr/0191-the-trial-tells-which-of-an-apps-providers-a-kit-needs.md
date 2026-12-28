# 0191. The trial tells which of an app's providers a kit needs

Date: 2026-12-28. Status: accepted. Changes ADR 0157 in part. Decided by the owner on 2026-12-28.

## Context

`kit compile` takes providers from the project's root file only when they are imported from the source itself. That fits a package learned as a kit. An app built on another package's components has that package's provider in its root file, outside the learned folder, and it was dropped with no word of it. In an app of 283 components built on Mantine, 7 drew.

## Decision

- **The root's providers of the project's own packages are tried in the trial of `kit compile`.** One is kept when examples that failed draw in it and none that drew stops. A component counts as drawn when its example shows it with no error, also when it passes no mark on, as an app's own components do. The best is kept first, then the rest are tried again, until none helps (`wrapPages`).
- **Each stands where the root file puts it,** around or inside the source's own.
- **A provider that is not kept is named in the report** (`trial.left`), and so is a prop of a kept one with no fixed value (`root.open`).
- **The next compile judges them again,** as it does the trial's other pick. When the kit holds a provider the root file does not, a person or an agent wrote it: the kit's providers stay and none is tried.

## Turned down

- **Every provider of the root file.** One that needs a server or a key throws in a draft and takes every example with it.
- **The providers of the packages the components import.** A sign-in package is imported too, and a package's provider often comes from another package than its components.

## Consequences

- The app of the context draws 239 of its 283 components. Most of the rest ask the app's own server for data.
- A compile of an app takes one more drawing of all its examples for each provider it keeps, and one of a sample for each it tries.
- A provider of the project's own code outside the learned folder is still not taken.
- Two providers that help only together are not found.
