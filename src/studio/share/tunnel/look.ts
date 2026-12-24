// What the Share panel is told about the tunnel's program: whether it is here, and how to install it.

import type { ToolView } from '../../../shared/values/share.ts';
import { type FindInput, findProgram } from './find.ts';

type System = ToolView['commands'][number]['system'];

const COMMANDS: Record<System, string> = {
  windows: 'winget install --id Cloudflare.cloudflared -e',
  mac: 'brew install cloudflared',
  debian: [
    'sudo mkdir -p --mode=0755 /usr/share/keyrings',
    'curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null',
    "echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' | sudo tee /etc/apt/sources.list.d/cloudflared.list",
    'sudo apt-get update && sudo apt-get install -y cloudflared',
  ].join(' && '),
};

const SYSTEMS: readonly System[] = ['windows', 'mac', 'debian'];

const DOWNLOADS =
  'https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/';

const VERSION = /version (\d+(?:\.\d+)+)/;

export type LookInput = FindInput & {
  /** Whether this Linux takes Debian's packages. */
  debian: boolean;
  /** What the program says to `--version`. */
  versionOf(program: string): Promise<string>;
};

function systemOf({ platform, debian }: LookInput): ToolView['system'] {
  if (platform === 'win32') return 'windows';
  if (platform === 'darwin') return 'mac';
  return debian ? 'debian' : 'linux';
}

async function foundOf(input: LookInput): Promise<ToolView['found']> {
  const path = findProgram(input);
  if (path === undefined) return null;
  // A program that cannot say its version cannot open a tunnel either.
  const said = await input.versionOf(path).catch(() => '');
  const version = VERSION.exec(said)?.[1];
  return version === undefined ? null : { path, version };
}

export async function lookForTool(input: LookInput): Promise<ToolView> {
  const system = systemOf(input);
  const own = SYSTEMS.filter((one) => one === system);
  return {
    found: await foundOf(input),
    system,
    commands: [...own, ...SYSTEMS.filter((one) => one !== system)].map((one) => ({
      system: one,
      command: COMMANDS[one],
    })),
    downloads: DOWNLOADS,
  };
}
