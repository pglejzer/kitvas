// The CLI's side of sharing: whether a draft is shared, and ending it. Nothing here starts one.

import { KitvasError, type Zod } from '../../shared/index.ts';
import type { SharingView } from '../../shared/values/share.ts';
import { SharingViewSchema, StoppedSchema } from '../api/share/share-schemas.ts';
import type { RequestClientDeps } from '../requests/request-client.ts';
import { runningState } from '../run/lifecycle.ts';
import { callStudio } from '../run/studio-client.ts';

/** Ending a sharing waits for the tunnel's program to be gone. */
const CALL_TIMEOUT_MS = 20_000;

/** `none` is the answer with no studio running: then nothing is shared. */
async function ask<T>(
  deps: RequestClientDeps,
  method: 'GET' | 'DELETE',
  schema: Zod.ZodType<T>,
  none: T,
): Promise<T> {
  const state = await runningState(deps.lifecycle);
  if (!state) return none;
  const call = {
    method,
    path: '/api/v1/share',
    timeoutMs: CALL_TIMEOUT_MS,
    ...(method === 'DELETE' ? { body: {} } : {}),
  };
  const answer = await (deps.call ?? callStudio)(state, call);
  const parsed = schema.safeParse(answer.body);
  if (answer.status !== 200 || !parsed.success) {
    const detail = `the studio answered ${answer.status} to ${method} ${call.path}`;
    throw new KitvasError('INTERNAL', { detail });
  }
  return parsed.data;
}

export const sharingNow = (deps: RequestClientDeps): Promise<SharingView> =>
  ask<SharingView>(deps, 'GET', SharingViewSchema, { on: false });

export const stopSharing = (deps: RequestClientDeps): Promise<{ stopped: boolean }> =>
  ask(deps, 'DELETE', StoppedSchema, { stopped: false });
