// The row of a list one drawn copy is in, asked of the edit card's frame (`read-row`): the key of
// that row and where its props hold it, for a change in that row only. The frame reads it from the
// page (`client/frame/edit/copy-reads.ts`); the server checks it again before it writes anything.

import type { RowEvidence } from '../../../../src/shared/values/reads.ts';
import type { Bridge } from '../bridge.ts';

/** The row copy `item` of `id` is in (`null`: no copy named, the first); `null` for none. */
export function askRow(
  bridge: Pick<Bridge, 'send' | 'on' | 'nextRequest'>,
  id: string,
  item: number | null,
): Promise<RowEvidence | null> {
  const request = bridge.nextRequest();
  return new Promise((done) => {
    const stop = bridge.on((message) => {
      if (message.type !== 'row-read' || message.request !== request) return;
      stop();
      done(message.row);
    });
    bridge.send({ type: 'read-row', request, id, ...(item === null ? {} : { item }) });
  });
}
