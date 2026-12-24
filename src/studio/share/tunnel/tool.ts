// The real tunnel tool of a studio: `cloudflared` on this machine.

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { findProgram } from './find.ts';
import { lookForTool } from './look.ts';
import { openTunnel, type TunnelTool } from './open.ts';
import { tunnelReady } from './ready.ts';

const VERSION_MS = 5_000;
const OPEN_MS = 30_000;

const run = promisify(execFile);

export function createTunnelTool(deps: {
  dataDir: string;
  project: string;
  t: Translate;
}): TunnelTool {
  const here = { env: process.env, platform: process.platform, project: deps.project };
  return {
    look: () =>
      lookForTool({
        ...here,
        debian: existsSync('/etc/debian_version'),
        versionOf: async (program) => {
          // In the data folder, as the tunnel itself runs: never in the project's.
          const options = { cwd: deps.dataDir, timeout: VERSION_MS, windowsHide: true };
          return (await run(program, ['--version'], options)).stdout;
        },
      }),
    async open(port) {
      const program = findProgram(here);
      if (program === undefined) throw new KitvasError('SHARE_TOOL_MISSING');
      return openTunnel({
        command: [program],
        port,
        dataDir: deps.dataDir,
        env: process.env,
        ready: tunnelReady,
        limitMs: OPEN_MS,
        t: deps.t,
      });
    },
  };
}
