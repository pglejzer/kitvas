// The holder of the tunnel's program: it ends the program however the studio dies. Real processes.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PLUGIN_ROOT } from '../../../../src/shared/env/paths.ts';
import { isAlive } from '../../../../src/studio/run/processes.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { until } from '../../../helpers/wait.ts';

const HOLDER = join(PLUGIN_ROOT, 'src', 'studio', 'share', 'tunnel', 'holder.ts');

test('the tunnel dies with the studio', async (t) => {
  const dir = tempDir();
  const pidFile = join(dir, 'pid');
  const program = join(dir, 'program.mjs');
  writeFileSync(
    program,
    `import { writeFileSync } from 'node:fs';
writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
setInterval(() => {}, 1000);
`,
  );
  const parent = join(dir, 'parent.mjs');
  writeFileSync(
    parent,
    `import { spawn } from 'node:child_process';
spawn(process.execPath, [${JSON.stringify(HOLDER)}, process.execPath, ${JSON.stringify(program)}], {
  stdio: ['pipe', 'pipe', 'pipe'],
});
setInterval(() => {}, 1000);
`,
  );
  const studio = spawn(process.execPath, [parent], { stdio: 'ignore' });
  let pid = 0;
  t.after(() => {
    studio.kill('SIGKILL');
    if (pid !== 0 && isAlive(pid)) process.kill(pid, 'SIGKILL');
  });
  // `||`: the file may be there a moment before its number.
  pid = await until(
    () => (existsSync(pidFile) && Number(readFileSync(pidFile, 'utf8'))) || undefined,
    15_000,
  );
  assert.equal(isAlive(pid), true);
  studio.kill('SIGKILL');
  await until(() => !isAlive(pid), 5_000);
});
