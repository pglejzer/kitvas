// What the page tells the studio about a message whose change it shows: Keep or Undo, and what it
// measured after the change.

import type { ChangeFinding } from '../../../../../src/studio/api/requests/change-schemas.ts';
import { call } from '../../../api/request.ts';

/** `stale`: a changed place was edited since, so nothing was put back. */
export type Decided = 'done' | 'stale' | 'failed';

/** The address of one thing of a message, whatever its draft. */
export const messagePath = (id: string, what: 'decide' | 'measured' | 'activity'): string =>
  `/api/v1/requests/${encodeURIComponent(id)}/${what}`;

export async function decide(id: string, keep: boolean): Promise<Decided> {
  const answer = await call('POST', messagePath(id, 'decide'), { keep });
  if (answer.ok) return 'done';
  return answer.code === 'REQUEST_UNDO_STALE' ? 'stale' : 'failed';
}

export async function sendMeasured(id: string, findings: ChangeFinding[]): Promise<void> {
  await call('POST', messagePath(id, 'measured'), { findings });
}
