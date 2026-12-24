// Starts the studio: the studio origin (pages and API) and the prototype origin, both on 127.0.0.1.

import type { Server } from 'node:http';
import { join } from 'node:path';
import type { SharedBrowser } from '../../checks/index.ts';
import type { DraftStore } from '../../drafts/index.ts';
import type { KitStore } from '../../kit/index.ts';
import {
  DEFAULT_KIT,
  type FlowsFile,
  memoryViewStore,
  PLUGIN_ROOT,
  type Translate,
  type ViewStore,
} from '../../shared/index.ts';
import type { EditDeps } from '../api/edit/edit-routes.ts';
import type { ImageStore } from '../api/images/image-rules.ts';
import { apiRoutes } from '../api/routes.ts';
import { createEventHub, type EventHub, type EventLimits } from '../events/event-hub.ts';
import type { BuildMemory } from '../frame/build-memory.ts';
import { BODY_LIMIT } from '../http/body.ts';
import { answerClientErrors } from '../http/client-errors.ts';
import { etagOf } from '../http/etag.ts';
import {
  closeServer,
  createLimitedServer,
  listenLoopback,
  listenPreferred,
} from '../http/listen.ts';
import { createInbox } from '../inbox/inbox.ts';
import { type CliTarget, cliRunner, JOB_LIMITS, type JobLimits } from '../jobs/cli-runner.ts';
import { createJobs } from '../jobs/jobs.ts';
import { keepBrowser } from '../jobs/shared-browser.ts';
import { type LiveTools, startLiveLoop, type WatchPort, watchFlows } from '../live/index.ts';
import { assetRoutes, type StudioAssets } from '../pages/asset-routes.ts';
import { openRoute } from '../pages/open-route.ts';
import { type PageDeps, pageRoutes } from '../pages/routes.ts';
import { type StudioSkin, studioSkin } from '../pages/skin.ts';
import { createPreviewsKeeper, type PreviewsPort } from '../previews/keeper.ts';
import { createDeniedLog } from '../security/denied-log.ts';
import { createOpenLinks } from '../security/open-links.ts';
import { frameHeaders, loopback, studioHeaders } from '../security/response-headers.ts';
import { newFrameKey, newNonce, newToken } from '../security/token.ts';
import { createComments } from '../share/comments/comments.ts';
import { createSharing } from '../share/sharing.ts';
import type { TunnelTool } from '../share/tunnel/open.ts';
import { noFlows, noSaveFlows } from '../views/flows.ts';
import { handleFrame } from './frame-handler.ts';
import { type IdleClock, isUse, SYSTEM_CLOCK, startIdleStop } from './idle-stop.ts';
import { liveUpgrade } from './live-upgrade.ts';
import { handleStudio } from './studio-handler.ts';

export type StudioDeps = {
  /** The drafts of the project the studio shows. */
  drafts: DraftStore;
  /** Where the drafts' comments are kept: in kitvas's data folder, never in the project. */
  commentsDir: string;
  /** The kits, for the kit pages and for building what a draft shows. */
  kits: KitStore;
  /** The project's folder: where the kits' built examples are. Without it the kit page shows none. */
  project?: string | undefined;
  t: Translate;
  /** The browser scripts of the pages, served from `/assets/`. */
  assets: StudioAssets;
  /** The plugin's version, reported by the status route. */
  version: string;
  now?: () => Date;
  /** Errors kitvas did not raise; the response only says that something went wrong. */
  onError?: (error: unknown) => void;
  /** A line for each refused request (`security/denied-log.ts`), at most 20 a minute. */
  onDenied?: (line: string) => void;
  /** Called by the shutdown route, after its answer, and by the idle stop. */
  shutdown?: () => void;
  /** Lines for the studio's log that are no errors: why it stopped by itself. */
  onLog?: (line: string) => void;
  /** The time and timers of the idle stop and of a sharing; tests pass their own. */
  idleClock?: IdleClock;
  /** Where jobs run the CLI; by default this plugin's `scripts/kitvas.ts` in the current folder. */
  cli?: CliTarget;
  /** Starts the browser the check jobs share; without it each check starts its own. */
  browser?: () => Promise<SharedBrowser>;
  /** The shared browser started (its pid) or went away by itself (`undefined`). */
  onBrowser?: (pid: number | undefined) => void;
  /**
   * The editor's compiler and its write hooks (`api/edit-routes.ts`); `src/main.ts` gives the
   * compiler. Without it the edit routes that read TSX answer 500.
   */
  edit?: EditDeps;
  /** Where an uploaded image is written (`src/edit/adapters/image-files.ts`, wired in main). */
  imageStore?: ImageStore;
  /** The live loop's watch and warm build (`live/`); without it nothing rebuilds by itself. */
  live?: LiveTools;
  /**
   * The view the person chose (theme, panels, accent). `serveProject` gives the one kept in the
   * person's settings file; without it the view lives in memory and ends with the studio.
   */
  view?: ViewStore;
  /** The id of the kit the project uses (`kit use`), for the start page; `base` without it. */
  projectKit?: () => string;
  /**
   * The project's flows (`.kitvas/flows.json`), read on each request, and the watch over `.kitvas/`
   * that tells the open pages a links file or the flows file changed; without it there are none.
   */
  flows?: { read(): FlowsFile; save(file: FlowsFile): void; watch: WatchPort };
  /** `kitvas doctor` for the Doctor page, from `src/main.ts`; without it the page shows the commands. */
  doctor?: PageDeps['doctor'];
  /** The components of a `code` kit whose project files changed; without it the kit page marks none. */
  outdated?: PageDeps['outdated'];
  /**
   * The Insert pane's kit previews on disk (`readPreviews`, ADR 0075), from `src/main.ts`; the
   * studio starts the jobs that make them. Without it the palette answers `none`.
   */
  previews?: PreviewsPort;
  /** The build files the warm builder wrote, served from memory (`frame/build-memory.ts`). */
  buildMemory?: BuildMemory;
  /** The tunnel that shares a draft with a link, from `src/main.ts`; without it none is shared. */
  tunnel?: TunnelTool;
};

export type StudioOptions = {
  /** The port to listen on, or fail; 0 or absent: `preferred`, else a free port. */
  port?: number;
  framePort?: number;
  /**
   * Ports to try first, such as the ones the project's studio had before, so its address stays
   * the same. One that another program holds falls back to a free port.
   */
  preferred?: { port: number; framePort: number };
  /** The page cookie's secret; a fresh one when absent, so no browser gets in until `/open`. */
  pageSecret?: string;
  /** Largest request body in bytes. */
  bodyLimit?: number;
  jobLimits?: Partial<JobLimits>;
  eventLimits?: Partial<EventLimits>;
  /**
   * Minutes without use before the studio stops itself through `shutdown` (ADR 0042); 0 or
   * absent never stops it.
   */
  idleMinutes?: number;
};

export type Studio = {
  /**
   * `http://127.0.0.1:<port>`, for programs on this machine that call the studio. People get
   * `studioUrl(port)` on `kitvas.localhost`.
   */
  url: string;
  port: number;
  framePort: number;
  /** The session token for API calls. Never put it in a URL or a log. */
  token: string;
  close(): Promise<void>;
};

/** A port given outright must be had; a preferred one is tried first; else the system picks. */
function listenOn(
  server: Server,
  given: number | undefined,
  preferred: number | undefined,
): Promise<number> {
  if (given !== undefined && given !== 0) return listenLoopback(server, given);
  return preferred === undefined ? listenLoopback(server, 0) : listenPreferred(server, preferred);
}

export async function startStudio(deps: StudioDeps, options: StudioOptions = {}): Promise<Studio> {
  const view = deps.view ?? memoryViewStore();
  // The sheet is made once; the view is read for every page, so a change shows on the next one.
  const skin: StudioSkin = {
    css: studioSkin(),
    view: () => view.read(),
  };
  const { t } = deps;
  const studioServer = createLimitedServer();
  const frameServer = createLimitedServer();
  let port: number;
  let framePort: number;
  try {
    port = await listenOn(studioServer, options.port, options.preferred?.port);
    framePort = await listenOn(frameServer, options.framePort, options.preferred?.framePort);
  } catch (error) {
    await Promise.all([closeServer(studioServer), closeServer(frameServer)]);
    throw error;
  }
  const token = newToken();
  const key = newFrameKey();
  const now = deps.now ?? (() => new Date());
  const pageSecret = options.pageSecret ?? newToken();
  const links = createOpenLinks();
  const onError = deps.onError;
  // One log for both origins, so the limit of 20 a minute holds for the studio as a whole.
  const denied = deps.onDenied ? createDeniedLog(deps.onDenied) : undefined;
  const hub = createEventHub(options.eventLimits);
  const events: EventHub = {
    ...hub,
    // The sharing hears every event here, so no publisher has to know of it.
    publish: (type, data) => {
      hub.publish(type, data);
      sharing.hear(type, data);
    },
  };
  // What the editor and Claude write rebuilds in this process and reaches the open pages.
  const live = deps.live
    ? startLiveLoop({
        ...deps.live,
        drafts: deps.drafts,
        etag: etagOf,
        t,
        publish: (type, data) => events.publish(type, data),
        // Spec 4d: a locked element another writer changed is told, never reverted.
        locks: deps.edit ? { drafts: deps.drafts, compiler: deps.edit.compiler } : undefined,
        onError,
      })
    : undefined;
  // The editor's own writes are told to the watcher first, so they count as the editor's.
  const edit: EditDeps | undefined =
    deps.edit && live
      ? {
          ...deps.edit,
          beforeWrite: (slug, version, etags, tab) => {
            deps.edit?.beforeWrite?.(slug, version, etags, tab);
            live.expect(slug, version, etags, tab);
          },
          refused: (slug) => live.refused(slug),
        }
      : deps.edit;
  const cli = deps.cli ?? {
    bin: join(PLUGIN_ROOT, 'scripts', 'kitvas.ts'),
    cwd: process.cwd(),
    env: process.env,
  };
  const keeper = deps.browser ? keepBrowser(deps.browser, deps.onBrowser) : undefined;
  const run = cliRunner(
    cli,
    { ...JOB_LIMITS, ...options.jobLimits },
    t,
    (text) => onError?.(new Error(text)),
    keeper ? (args) => keeper.envFor(args) : undefined,
  );
  const jobs = createJobs({
    run,
    // A job that starts or ends is use: the idle wait counts from the end of the last one.
    publish: (job) => {
      idle.touch();
      events.publish('job', job);
    },
    now,
    t,
  });
  // Without a way to stop, there is nothing to stop when idle.
  const minutes = deps.shutdown ? (options.idleMinutes ?? 0) : 0;
  const idle = startIdleStop({
    minutes,
    busy: () => jobs.busy(),
    stop: () => {
      // The log says why the studio went away; the line holds no token and no page secret.
      deps.onLog?.(t('studio.log.idle', { minutes }));
      deps.shutdown?.();
    },
    ...(deps.idleClock ? { clock: deps.idleClock } : {}),
  });
  const comments = createComments({
    dir: deps.commentsDir,
    drafts: deps.drafts,
    now,
    changed: (slug) => events.publish('comments', { slug }),
  });
  const sharing = createSharing({
    drafts: deps.drafts,
    comments,
    t,
    assets: deps.assets,
    skin: skin.css,
    memory: deps.buildMemory,
    tunnel: deps.tunnel,
    clock: deps.idleClock ?? SYSTEM_CLOCK,
    pages: () => events.count(),
    publish: (shared) => events.publish('sharing', shared),
    hold: () => idle.hold(),
    log: (line) => deps.onLog?.(line),
    onError: (error) => onError?.(error),
  });
  const inbox = createInbox({ now, publish: (pending) => events.publish('inbox', { pending }) });
  // One previews job per kit at a time, started by the palette route and by a kit's page when
  // they are stale.
  const previews = deps.previews
    ? {
        keeper: createPreviewsKeeper({ previews: deps.previews, jobs, onError }),
        frame: { port: framePort, key },
      }
    : undefined;
  const flows = deps.flows?.read ?? noFlows;
  const saveFlows = deps.flows?.save ?? noSaveFlows;
  const watchingFlows = deps.flows
    ? watchFlows(deps.flows.watch, (change) => events.publish('flows', change))
    : undefined;
  const routes = [
    ...pageRoutes({
      drafts: deps.drafts,
      kits: deps.kits,
      project: deps.project,
      t,
      skin,
      frame: { port: framePort, key },
      previews,
      version: deps.version,
      projectKit: deps.projectKit ?? (() => DEFAULT_KIT),
      flows,
      doctor: deps.doctor,
      outdated: deps.outdated,
      ...(live ? { opened: (slug: string) => live.opened(slug) } : {}),
    }),
    ...assetRoutes(deps.assets),
    openRoute({ links, t, port, pageSecret, skin }),
    ...apiRoutes({
      drafts: deps.drafts,
      project: deps.project,
      kits: deps.kits,
      version: deps.version,
      startedAt: now().toISOString(),
      port,
      framePort,
      now,
      jobs,
      events,
      inbox,
      t,
      links,
      view,
      flows,
      saveFlows,
      sharing,
      comments,
      ...(live ? { live: { settle: (slug: string) => live.settle(slug) } } : {}),
      ...(deps.shutdown ? { shutdown: deps.shutdown } : {}),
      ...(edit ? { edit } : {}),
      ...(deps.imageStore ? { imageStore: deps.imageStore } : {}),
      ...(previews ? { previews } : {}),
    }),
  ];
  const studio = {
    routes,
    token,
    pageSecret,
    skin,
    port,
    framePort,
    bodyLimit: options.bodyLimit ?? BODY_LIMIT,
    t,
    onError,
    denied,
  };
  const frame = {
    drafts: deps.drafts,
    project: deps.project,
    key,
    port: framePort,
    t,
    onError,
    denied,
    memory: deps.buildMemory,
  };
  // Handlers come only now: the studio's security headers name the prototype origin's port.
  studioServer.on('request', (req, res) => {
    // Use from the request until its answer ends; never the events stream (`isUse`).
    if (isUse(req.url)) res.once('close', idle.hold());
    handleStudio(studio, req, res).catch((error: unknown) => {
      onError?.(error);
      res.destroy();
    });
  });
  studioServer.on('upgrade', liveUpgrade(studio, sharing));
  frameServer.on('request', (req, res) => handleFrame(frame, req, res));
  const unreadable = t('error.REQUEST_INVALID', { detail: t('studio.bad.unreadable') });
  answerClientErrors(studioServer, () => studioHeaders(newNonce(), framePort), unreadable);
  answerClientErrors(frameServer, () => frameHeaders(loopback(framePort)), unreadable);
  return {
    url: `http://127.0.0.1:${port}`,
    port,
    framePort,
    token,
    close: async () => {
      // Guests first: nobody looks in from outside while the studio goes away.
      await sharing.close();
      idle.close();
      // Running jobs end first, so their last event still reaches the open streams.
      await jobs.close();
      await keeper?.close();
      inbox.close();
      await live?.close();
      watchingFlows?.close();
      events.close();
      await Promise.all([closeServer(studioServer), closeServer(frameServer)]);
      await deps.edit?.dispose?.();
    },
  };
}
