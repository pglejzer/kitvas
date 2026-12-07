## CLI Commands

### One File per Command, in the Folder of What It Acts On

A command is a file under `src/cli/commands/<draft|kit|handoff|studio|project>/`, built with `defineCommand`, exported from `src/cli/index.ts` and listed in `src/main.ts`, with its messages in `locales/en.json`. A folder's shared helpers sit beside its commands.

```ts
import { type Command, defineCommand } from '../../registry.ts';
```
