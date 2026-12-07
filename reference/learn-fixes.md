# Rules for learners: a repeat round

Read by the `learner` agent beside `learn.md`.

## Findings from `kit verify`

- L36: Fix each issue at its `path` in kit.json. `exportMissing`: the component is not exported under that name: reread the package's index or the file. `propRejected` and `exampleRejected`: the type or the example is wrong: reread the types. `tokenMismatch`: copy `actual` into the token (L23). `tokenUnread`: drop the key from the map and add the token to `gaps` as `unverified`.
- L36a: An `imports` issue that says `Could not resolve "<name>"` or `Can't find stylesheet to import`, for an import without `./` that is no installed package, means the project finds that file through its build configuration: find the folder or the name there and write it in `resolve` (L35b). A `propRejected` or `exampleRejected` for a value the project's own code uses (its own `variant`, `color`, `size` or breakpoint) means a type file of the project adds that value: find it and name it in `resolve.types` (L35c). Never drop such a value from the kit to make the check pass.
- L37: Do not hide a failure by deleting the component. Fix it, or move it to `gaps` and say so.
