// The hover preview of Properties: the ops under the pointer or the focus, shown in the cards
// before anything is written. It takes back only what it put up itself (KB-374): a written edit
// takes the shown change over, and it stays until the build replaces it.

import type { EditOp } from '../../../../../src/edit/index.ts';
import { MAX_PREVIEW, type PreviewChange } from '../../../../channel/edit-protocol.ts';
import type { Bridge } from '../../bridge.ts';
import type { Store } from '../../store.ts';
import { previewContext, previewOf } from '../../style/preview-of.ts';

/**
 * The preview of `ops` in the cards; `item` is the copy a list scope names. `null`, and ops that
 * show nothing (the value in force, one too long to send), take the last preview back.
 */
export function hoverPreview(
  bridge: Pick<Bridge, 'send' | 'sendPreview'>,
  store: Store,
): (ops: readonly EditOp[] | null, item?: number) => void {
  /** The preview in the cards now is this one's. */
  let shown = false;
  store.subscribe((state, previous) => {
    if (state.busy && !previous.busy) shown = false;
  });
  const takeBack = (): void => {
    if (!shown) return;
    shown = false;
    bridge.send({ type: 'unpreview' });
  };
  return (ops, item) => {
    if (ops === null) {
      takeBack();
      return;
    }
    if (store.get().busy) return;
    const changes: PreviewChange[] = ops
      .flatMap((op) => {
        const change = previewOf(op);
        // `item` is a field of `PreviewChange` once the channel has it (plan 18e, task 5).
        return change ? [{ ...change, ...(item === undefined ? {} : { item }) }] : [];
      })
      .slice(0, MAX_PREVIEW);
    if (changes.length === 0) {
      takeBack();
      return;
    }
    shown = true;
    const width = ops.map(previewContext).find((one) => one !== null)?.width ?? null;
    if (bridge.sendPreview) bridge.sendPreview(changes, width);
    else bridge.send({ type: 'preview', changes });
  };
}
