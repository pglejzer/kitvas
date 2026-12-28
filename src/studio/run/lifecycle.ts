// The CLI's use cases for a project's studio: make sure one runs, say whether one does, stop it.

import { KitvasError } from '../../shared/index.ts';
import { studioUrl } from '../security/host-names.ts';
import type { StudioFiles, StudioState } from './state-file.ts';

/** How long `kitvas studio` waits for a new studio to write its file and answer. */
export const START_TIMEOUT_MS = 15_000;
/** How long a studio gets to stop through its route before it is ended by force. */
export const STOP_TIMEOUT_MS = 5_000;
const POLL_MS = 100;

export type LifecycleDeps = {
  /** The plugin's version; a studio of another version is replaced. */
  version: string;
  files: Pick<StudioFiles, 'state' | 'log' | 'comments'>;
  readState(): StudioState | undefined;
  /** Removes the state file while it names `pid`; without `pid`, always. */
  removeState(pid?: number): void;
  /** Starts a detached `kitvas studio serve`; returns its pid. */
  spawnServer(): number;
  isAlive(pid: number): boolean;
  forceKill(pid: number): void;
  /**
   * The status route. `answered`: it answered as kitvas with this token; `false`: its port took
   * the call and said nothing in time, while its process lives. `undefined`: nothing of kitvas is
   * there.
   */
  probe(state: StudioState): Promise<{ answered: boolean } | undefined>;
  /** The shutdown route; true when the studio accepted. */
  shutdown(state: StudioState): Promise<boolean>;
  /** The link route: a one-time link to `path`, a studio page. */
  link(state: StudioState, path: string): Promise<StudioLink>;
  sleep(ms: number): Promise<void>;
};

/** One one-time code on two addresses; it works once, on either. */
export type StudioLink = {
  /** On `kitvas.localhost`. */
  url: string;
  /** On `localhost`, for a browser that does not resolve `kitvas.localhost`. */
  fallbackUrl: string;
};

/** `url` is the address people open: `http://kitvas.localhost:<port>`. */
export type StudioView = { pid: number; port: number; version: string; url: string };

const viewOf = (state: StudioState): StudioView => ({
  pid: state.pid,
  port: state.port,
  version: state.version,
  url: studioUrl(state.port),
});

async function waitFor<T>(
  deps: LifecycleDeps,
  timeoutMs: number,
  check: () => Promise<T | undefined> | T | undefined,
): Promise<T | undefined> {
  for (let waited = 0; waited <= timeoutMs; waited += POLL_MS) {
    const value = await check();
    if (value !== undefined) return value;
    await deps.sleep(POLL_MS);
  }
  return undefined;
}

type Running = { state: StudioState; answered: boolean };

/** The studio that runs for this project. The file of one that is gone is removed. */
async function findStudio(deps: LifecycleDeps): Promise<Running | undefined> {
  const state = deps.readState();
  if (!state) return undefined;
  const found = await deps.probe(state);
  if (found) return { state, answered: found.answered };
  // Its process is left alone: with nobody at its port the pid may be another program's by now.
  deps.removeState(state.pid);
  return undefined;
}

/** Stops a studio that runs: its own route first, by force once the wait is over. */
async function stopRunning(deps: LifecycleDeps, { state, answered }: Running): Promise<void> {
  // After a crash the pid may be another program's: by force goes only what answered as kitvas,
  // to the probe or to the request to stop.
  const known = (await deps.shutdown(state)) || answered;
  const gone = await waitFor(deps, STOP_TIMEOUT_MS, () =>
    deps.isAlive(state.pid) ? undefined : true,
  );
  // The state file stays, so the next call finds the studio again.
  if (!gone && !known) throw new KitvasError('STUDIO_NOT_STOPPED', { pid: state.pid });
  if (!gone) deps.forceKill(state.pid);
  // A browser its studio did not end goes too; the pid is as fresh as the studio's answer.
  if (known && state.browserPid !== undefined && deps.isAlive(state.browserPid)) {
    deps.forceKill(state.browserPid);
  }
  deps.removeState(state.pid);
}

export async function ensureStudio(
  deps: LifecycleDeps,
): Promise<StudioView & { started: boolean }> {
  const running = await findStudio(deps);
  if (running && running.state.version === deps.version) {
    return { ...viewOf(running.state), started: false };
  }
  if (running) await stopRunning(deps, running);
  const pid = deps.spawnServer();
  const state = await waitFor(deps, START_TIMEOUT_MS, async () => {
    const current = deps.readState();
    // Another command may have started one at the same moment: only one of the two keeps the file.
    if (current?.version !== deps.version) return undefined;
    return (await deps.probe(current)) ? current : undefined;
  });
  if (!state) {
    // This process was started just now, so it is ours to end.
    if (deps.isAlive(pid)) deps.forceKill(pid);
    throw new KitvasError('STUDIO_START_FAILED', { log: deps.files.log });
  }
  return { ...viewOf(state), started: state.pid === pid };
}

export async function studioStatus(deps: LifecycleDeps): Promise<StudioView | undefined> {
  const running = await findStudio(deps);
  return running ? viewOf(running.state) : undefined;
}

/** The state of this project's studio, when one answers. */
export async function runningState(deps: LifecycleDeps): Promise<StudioState | undefined> {
  const found = await studioStatus(deps);
  if (!found) return undefined;
  const state = deps.readState();
  return state?.pid === found.pid ? state : undefined;
}

export async function stopStudio(deps: LifecycleDeps): Promise<StudioView | undefined> {
  const running = await findStudio(deps);
  if (!running) return undefined;
  await stopRunning(deps, running);
  return viewOf(running.state);
}

/** A one-time link to `path` in this project's studio, which must answer. */
export async function openLink(deps: LifecycleDeps, path: string): Promise<StudioLink> {
  const running = await findStudio(deps);
  if (!running) throw new KitvasError('STUDIO_START_FAILED', { log: deps.files.log });
  return deps.link(running.state, path);
}
