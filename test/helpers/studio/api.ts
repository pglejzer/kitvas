// API deps for route tests: the shop draft, jobs that never end, an event hub.

import { memoryViewStore } from '../../../src/shared/settings/config.ts';
import type { ApiDeps } from '../../../src/studio/api/routes.ts';
import { createEventHub } from '../../../src/studio/events/event-hub.ts';
import { createInbox } from '../../../src/studio/inbox/inbox.ts';
import { createJobs } from '../../../src/studio/jobs/jobs.ts';
import { createOpenLinks } from '../../../src/studio/security/open-links.ts';
import { createComments } from '../../../src/studio/share/comments/comments.ts';
import { createSharing } from '../../../src/studio/share/sharing.ts';
import { NOW, shopDraft } from '../draft/drafts.ts';
import { builtinKits } from '../kit/kits.ts';
import { tempDir } from '../tmp.ts';
import { t } from '../translate.ts';
import { fakeClock } from './fake-clock.ts';
import { fakeAssets } from './studio.ts';

export function apiDeps(overrides: Partial<ApiDeps> = {}): ApiDeps {
  const drafts = overrides.drafts ?? shopDraft().store;
  const comments = createComments({
    dir: tempDir('kitvas-comments-'),
    drafts,
    now: () => NOW,
    changed: () => undefined,
  });
  return {
    drafts,
    comments,
    sharing: createSharing({
      drafts,
      comments,
      t,
      assets: fakeAssets,
      skin: '',
      memory: undefined,
      tunnel: undefined,
      clock: fakeClock(),
      pages: () => 0,
      publish: () => undefined,
      hold: () => () => undefined,
      log: () => undefined,
      onError: () => undefined,
    }),
    kits: builtinKits(),
    version: '1.10.0',
    startedAt: NOW.toISOString(),
    port: 5000,
    framePort: 5001,
    now: () => NOW,
    jobs: createJobs({
      run: () => ({ done: new Promise(() => undefined), cancel: () => undefined }),
      publish: () => undefined,
      now: () => NOW,
      t,
    }),
    events: createEventHub(),
    inbox: createInbox({ now: () => NOW, publish: () => undefined }),
    t,
    links: createOpenLinks(),
    view: memoryViewStore(),
    flows: () => ({ schemaVersion: 1, flows: [] }),
    saveFlows: () => undefined,
    ...overrides,
  };
}
