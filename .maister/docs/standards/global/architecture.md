## Architecture

### Ports and Adapters, Modules Through `index.ts`

Each module under `src/` keeps pure rules in `domain/`, use cases in `app/` and I/O in `adapters/`, and other modules reach it only through its `index.ts`. Effects (the file system, the bundler, the browser) come in as typed ports (`Deps`, `Fs`, `Probes`). Only `src/main.ts` imports adapters and wires them; `console` and `process.exit` stay there and in workers. `test/guards/architecture.test.ts` enforces the imports.

```ts
export type BuildDeps = DraftDeps & { render(): RenderTools };
```

### File and Folder Size

A code file has at most 500 lines and a test file at most 800. A folder holds at most 20 code files directly: before the 21st, split it into subfolders named for what their files do, never one catch-all folder, and let the tests mirror the split. `test/guards/file-size.test.ts` enforces all three.
