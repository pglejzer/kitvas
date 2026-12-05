// Where the fixes a round made are kept.

import type { Fix } from '../domain/fixes/fix.ts';

export type FixLog = { append(fixes: readonly Fix[]): void };
