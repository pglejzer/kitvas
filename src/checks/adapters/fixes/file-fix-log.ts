// The fix log as a file of JSON lines in the project's `.kitvas/`.

import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ownPath } from '../../../shared/index.ts';
import type { Fix } from '../../domain/fixes/fix.ts';
import { FIX_LOG_FILE, FIX_LOG_MAX } from '../../domain/fixes/fix.ts';
import type { FixLog } from '../../ports/fix-log.ts';

export function createFileFixLog(workspace: string): FixLog {
  const file = join(workspace, FIX_LOG_FILE);
  return {
    append(fixes: readonly Fix[]): void {
      if (fixes.length === 0) return;
      mkdirSync(workspace, { recursive: true });
      appendFileSync(ownPath(file), fixes.map((fix) => `${JSON.stringify(fix)}\n`).join(''));
      const lines = readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line !== '');
      if (lines.length > FIX_LOG_MAX) {
        writeFileSync(file, `${lines.slice(-FIX_LOG_MAX).join('\n')}\n`);
      }
    },
  };
}
