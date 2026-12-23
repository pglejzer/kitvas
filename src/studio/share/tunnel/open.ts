// The tunnel: a program of Cloudflare on this machine that gives the door a name on the internet.

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { KitvasError } from '../../../shared/index.ts';
import type { ToolView } from '../../../shared/values/share.ts';

export type Tunnel = {
  /** `quiet-lake-1234.trycloudflare.com`: new for each tunnel. */
  name: string;
  /** Settles when the program is gone, whoever ended it. */
  ended: Promise<void>;
  close(): Promise<void>;
};

/** What the studio is handed (`StudioDeps.tunnel`): the real one from `src/main.ts`. */
export type TunnelTool = {
  look(): Promise<ToolView>;
  /** A tunnel to `port` of 127.0.0.1 that answers a guest by the time it is given. */
  open(port: number): Promise<Tunnel>;
};

export type OpenInput = {
  /** The program, with what stands before its own arguments. */
  command: [string, ...string[]];
  port: number;
  dataDir: string;
  env: NodeJS.ProcessEnv;
  /** Settles when a guest can reach `name`; gives up when `signal` aborts. */
  ready(name: string, signal: AbortSignal): Promise<void>;
  limitMs: number;
};

const HOLDER = join(import.meta.dirname, 'holder.ts');
const NAME = /https:\/\/([a-z0-9-]+\.trycloudflare\.com)/;
const CONNECTED = 'Registered tunnel connection';
/** Settings a person made for tunnels of their own. */
const THEIRS = /^(TUNNEL_|NO_AUTOUPDATE$)/i;

export async function openTunnel(input: OpenInput): Promise<Tunnel> {
  // An empty file of its own: the program would else read the person's settings.
  const settings = join(input.dataDir, 'studio', 'cloudflared.yml');
  mkdirSync(dirname(settings), { recursive: true });
  writeFileSync(settings, '');
  const args = [
    'tunnel',
    '--config',
    settings,
    '--no-autoupdate',
    '--metrics',
    '127.0.0.1:0',
    '--url',
    `http://127.0.0.1:${input.port}`,
  ];
  const holder = spawn(process.execPath, [HOLDER, ...input.command, ...args], {
    cwd: input.dataDir,
    env: Object.fromEntries(Object.entries(input.env).filter(([key]) => !THEIRS.test(key))),
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  // A holder that cannot start (its Node is gone) must not end the studio; `close` follows.
  holder.on('error', () => {});
  // A holder that is gone already may refuse the end of its input.
  holder.stdin.on('error', () => {});
  const ended = new Promise<void>((resolve) => holder.once('close', () => resolve()));
  const close = (): Promise<void> => {
    holder.stdin.end();
    return ended;
  };

  // The program's words are read and dropped: only the name and the connection are taken.
  const told = new Promise<string>((resolve) => {
    let name: string | undefined;
    let connected = false;
    const hear = (line: string): void => {
      name ??= NAME.exec(line)?.[1];
      connected ||= line.includes(CONNECTED);
      if (name !== undefined && connected) resolve(name);
    };
    for (const stream of [holder.stdout, holder.stderr]) {
      createInterface({ input: stream }).on('line', hear);
    }
  });

  const given = new AbortController();
  let limit: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    limit = setTimeout(reject, input.limitMs);
    void ended.then(reject);
  });
  try {
    const name = await Promise.race([
      told.then(async (found) => {
        await input.ready(found, given.signal);
        return found;
      }),
      late,
    ]);
    return { name, ended, close };
  } catch {
    await close();
    throw new KitvasError('SHARE_TUNNEL_FAILED', { seconds: Math.ceil(input.limitMs / 1000) });
  } finally {
    clearTimeout(limit);
    given.abort();
  }
}
