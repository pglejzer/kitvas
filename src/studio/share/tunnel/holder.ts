// Runs the tunnel's program for the studio and ends it when the studio is gone: the system closes
// the pipe at its input however the studio dies. Only `node:` modules, so that a broken install of
// kitvas cannot stop it.

import { spawn } from 'node:child_process';

const [program = '', ...args] = process.argv.slice(2);
const child = spawn(program, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });

for (const [from, to] of [
  [child.stdout, process.stdout],
  [child.stderr, process.stderr],
] as const) {
  // A studio that is gone takes no more words.
  to.on('error', () => {});
  from.pipe(to);
}

// Not SIGTERM: the program would wait half a minute for its open connections.
const stop = (): void => {
  child.kill('SIGKILL');
};
process.stdin.on('end', stop).on('close', stop).on('error', stop).resume();

child.on('error', () => process.exit(1));
// `close` comes after the program's last words were read; `exit` may come before them.
child.on('close', (code) => process.exit(code ?? 1));
