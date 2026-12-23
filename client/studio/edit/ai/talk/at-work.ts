// The message an AI tool has at work: one it took, or one that waits while a tool listens, which
// takes it in a moment. While there is one the editor holds still. The one place that says so. Pure.

import type { RequestView } from '../../../../../src/studio/api/requests/request-schemas.ts';
import type { EditorState } from '../../store.ts';

export type Work = Pick<EditorState, 'requests' | 'listening'>;

export function messageAtWork({ requests, listening }: Work): RequestView | null {
  const heard = listening.state !== 'off';
  const working = (one: RequestView): boolean =>
    one.ai !== null && (one.status === 'taken' || (one.status === 'waiting' && heard));
  return requests.find(working) ?? null;
}
