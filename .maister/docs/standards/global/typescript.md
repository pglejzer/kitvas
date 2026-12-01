## TypeScript

### Strict TypeScript, Run Directly by Node

TypeScript runs in Node with no build step, so only erasable syntax is allowed: no `enum`, no namespaces, no parameter properties. Relative imports end in `.ts`, types come in through `import type`, and Node built-ins use the `node:` prefix. The compiler runs in strict mode with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; check with `npm run types`.

```ts
import { readFileSync } from 'node:fs';
import type { LoadedKit } from '../../kit/index.ts';
```

### Never the `any` Type

No `any` in any form: not in code, tests, `.d.ts` files, generated code strings or samples, and no comment that switches the check off. Use `unknown` and narrow it, or an exact type. Biome (`noExplicitAny`, `noImplicitAnyLet`, `noEvolvingTypes`) and `test/guards/no-any.test.ts` enforce it.

```ts
const value: unknown = JSON.parse(text);
```
