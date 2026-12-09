## Test Runner and Layout

### node:test, Flat Tests, 80% Coverage

Tests are `test/**/*.test.ts`, run by `node --test`. Each file calls `test()` at the top level with a full sentence as its title and asserts with `node:assert/strict`; no `describe` or `it`. Temporary folders come from `test/helpers/tmp.ts`, which removes them when the test file's process ends. `npm run test:coverage` fails below 80% of lines in `src/**`.

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('a shared browser that is gone is replaced by one of the check itself', async () => {
  // …
});
```

### Tests Mirror the Source; Guard Tests Hold the Rules

`test/` mirrors the modules of `src/` and `client/`: the test of `src/render/domain/style-blocks.ts` is `test/render/style-blocks.test.ts`. Project rules (no `any`, file size, architecture, a stale ADR index or kit schema, English, messages) are tests in `test/guards/`, so the gate fails when one is broken. Kit tests use the fixture kit in `test/fixtures/kits/tiny/`.
