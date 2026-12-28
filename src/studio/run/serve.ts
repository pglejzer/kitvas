// `kitvas studio serve`: runs the studio until it is told to stop, and owns its state file meanwhile.

import { join } from 'node:path';
import { PLUGIN_ROOT } from '../../shared/index.ts';
import { type StudioDeps, startStudio } from '../server/start-studio.ts';
import { readPorts, writePorts } from './ports-file.ts';
import { pageSecretOf } from './secret-file.ts';
import {
  claimState,
  readState,
  removeState,
  type StudioFiles,
  type StudioState,
  writeState,
} from './state-file.ts';
import { probeStudio } from './studio-client.ts';

/** The studio's own parts, but for those `serveStudio` makes, and what the process needs. */
export type ServeDeps = Omit<
  StudioDeps,
  | 'project'
  | 'commentsDir'
  | 'now'
  | 'onError'
  | 'onDenied'
  | 'onLog'
  | 'shutdown'
  | 'cli'
  | 'onBrowser'
> & {
  /** The project's real path, written into the state file. */
  project: string;
  /**
   * The project's studio files: the state it writes, the ports and the page secret it keeps, and the
   * folder of the drafts' comments.
   */
  files: Pick<StudioFiles, 'state' | 'ports' | 'secret' | 'comments'>;
  /** Errors kitvas did not raise; a detached studio writes them into its log. */
  log(text: string): void;
  /** Gets the function that stops the studio, for signals. */
  onStop?: (stop: () => void) => void;
  /** Minutes without use before the studio stops by itself (ADR 0042); 0 or absent: never. */
  idleMinutes?: number;
};

/**
 * Makes `state` the project's studio (ADR 0188). Answers the state of the one that is it already;
 * the file of a studio that is gone is replaced.
 */
async function takeProject(file: string, state: StudioState): Promise<StudioState | undefined> {
  while (!claimState(file, state)) {
    const held = readState(file);
    if (held && (await probeStudio(held))) return held;
    // Only the file that was read: another studio may have taken the project meanwhile.
    removeState(file, held?.pid);
  }
  return undefined;
}

/**
 * Runs until the shutdown route, the idle stop or the stop function ends it; resolves with the
 * state it ran with. Ends by itself at the start when the project has a studio already.
 */
export async function serveStudio(deps: ServeDeps): Promise<StudioState> {
  const { files, log, onStop, idleMinutes, ...parts } = deps;
  const { project, version, t } = parts;
  let stop: () => void = () => undefined;
  const stopped = new Promise<void>((resolve) => {
    stop = resolve;
  });
  let state: StudioState | undefined;
  const saved = readPorts(files.ports);
  const studio = await startStudio(
    {
      ...parts,
      commentsDir: files.comments,
      onError: (error) =>
        log(error instanceof Error ? (error.stack ?? error.message) : String(error)),
      onDenied: log,
      onLog: log,
      // The shutdown route and the idle stop end the studio the same way: through `stopped`.
      shutdown: () => stop(),
      cli: { bin: join(PLUGIN_ROOT, 'scripts', 'kitvas.ts'), cwd: project, env: process.env },
      // The browser's pid goes into the state file: `kitvas studio stop` ends one that lingers.
      onBrowser: (browserPid) => {
        if (!state) return;
        writeState(files.state, browserPid === undefined ? state : { ...state, browserPid });
      },
    },
    {
      pageSecret: pageSecretOf(files.secret),
      ...(saved ? { preferred: saved } : {}),
      ...(idleMinutes === undefined ? {} : { idleMinutes }),
    },
  );
  const own: StudioState = {
    schemaVersion: 1,
    pid: process.pid,
    port: studio.port,
    framePort: studio.framePort,
    token: studio.token,
    version,
    project,
    startedAt: new Date().toISOString(),
  };
  const other = await takeProject(files.state, own);
  if (other) {
    log(t('studio.log.taken', { pid: other.pid }));
    await studio.close();
    return own;
  }
  state = own;
  // Only the first start writes the ports. A later one that had to take others leaves the file
  // alone: it names the address the person bookmarked, which works again once the port is free.
  if (!saved) writePorts(files.ports, { port: studio.port, framePort: studio.framePort });
  onStop?.(() => stop());
  try {
    await stopped;
  } finally {
    removeState(files.state, process.pid);
    await studio.close();
  }
  return state;
}
