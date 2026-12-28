// The real lifecycle of a project's studio: its state file, processes and the studio's own routes.

import { createViewStore, DEFAULT_KIT, KitvasError, loadSettings } from '../../shared/index.ts';
import { LinkSchema } from '../api/schemas.ts';
import type { LifecycleDeps } from './lifecycle.ts';
import { forceKill, isAlive, spawnServer } from './processes.ts';
import { type ServeDeps, serveStudio } from './serve.ts';
import {
  readState as readStateFile,
  removeState as removeStateFile,
  type StudioState,
  studioFiles,
} from './state-file.ts';
import { CALL_TIMEOUT_MS, callStudio, probeStudio } from './studio-client.ts';

export type LifecycleInput = {
  dataDir: string;
  /** The project's real path. */
  project: string;
  version: string;
  /** `scripts/kitvas.ts` of the plugin. */
  bin: string;
  env: NodeJS.ProcessEnv;
};

export function createLifecycle(input: LifecycleInput): LifecycleDeps {
  const files = studioFiles(input.dataDir, input.project);
  return {
    version: input.version,
    files,
    readState: () => readStateFile(files.state),
    removeState: (pid) => removeStateFile(files.state, pid),
    spawnServer: () =>
      spawnServer({
        bin: input.bin,
        project: input.project,
        log: files.log,
        env: { ...input.env, KITVAS_DATA_DIR: input.dataDir },
      }),
    isAlive,
    forceKill,
    probe: probeStudio,
    shutdown: async (state) => {
      try {
        const answer = await callStudio(state, {
          method: 'POST',
          path: '/api/v1/shutdown',
          body: {},
          timeoutMs: CALL_TIMEOUT_MS,
        });
        return answer.status === 202;
      } catch {
        return false;
      }
    },
    link: async (state, path) => {
      const answer = await callStudio(state, {
        method: 'POST',
        path: '/api/v1/links',
        body: { path },
        timeoutMs: CALL_TIMEOUT_MS,
      });
      if (answer.status === 200) {
        const link = LinkSchema.safeParse(answer.body);
        if (link.success) return { url: link.data.url, fallbackUrl: link.data.fallbackUrl };
      }
      throw new KitvasError('INTERNAL', { detail: `the link route answered ${answer.status}` });
    },
    sleep: (ms) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
      }),
  };
}

/** What `src/main.ts` gives; the rest of `ServeDeps` is made here from the two folders. */
export type ServeInput = Omit<
  ServeDeps,
  'files' | 'log' | 'onStop' | 'idleMinutes' | 'idleClock' | 'view' | 'projectKit'
> & {
  dataDir: string;
  /** The user's home: `studioIdleMinutes` and the view are kept in its `.kitvas/config.json`. */
  home: string;
};

/** `kitvas studio serve`: errors go to stderr, which is the log file of a detached studio. */
export function serveProject({ dataDir, home, ...parts }: ServeInput): Promise<StudioState> {
  const { project } = parts;
  return serveStudio({
    ...parts,
    // Read on each page: `kit use` may change it while the studio runs. A config that does not
    // read is the doctor's to report; the start page then names the built-in kit.
    projectKit: () => {
      try {
        return loadSettings({ home, cwd: project }).kit;
      } catch {
        return DEFAULT_KIT;
      }
    },
    files: studioFiles(dataDir, project),
    view: createViewStore(home),
    // Read once at the start: a changed setting applies from the next start of the studio.
    idleMinutes: loadSettings({ home, cwd: project }).studioIdleMinutes,
    log: (text) => {
      process.stderr.write(`${new Date().toISOString()} ${text}\n`);
    },
    onStop: (stop) => {
      process.once('SIGINT', stop);
      process.once('SIGTERM', stop);
    },
  });
}
