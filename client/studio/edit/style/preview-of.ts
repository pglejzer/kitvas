// What the frame can show of an operation before the build confirms it (plan 13, task E2). Text,
// a style value, a class and a text prop show at once (the frame draws a prop again with the
// value); a number or a switch prop waits for the build, and so does a removed declaration, which
// falls back to a value only the stylesheet knows. A style value shows as the SCSS gets it:
// `styleText` of the server's ops (ADR 0080).

import { isBaseContext, styleText } from '../../../../src/edit/domain/op-kinds.ts';
import type { EditOp, StyleContext } from '../../../../src/edit/index.ts';
import { isPreviewValue, type PreviewChange } from '../../../channel/edit-protocol.ts';

/**
 * The width, state and option value a style op writes (spec 4c, ADR 0082); `null` for the base
 * and for any other op. Its preview is for the cards at least that wide, and shows while the
 * state is forced (task B).
 */
export function previewContext(op: EditOp): StyleContext | null {
  if (op.op !== 'setStyle' && op.op !== 'removeStyle') return null;
  const { context } = op;
  return context === undefined || isBaseContext(context) ? null : context;
}

/**
 * The preview of `op`, or `null` when only the build can show it. The channel refuses a whole
 * `preview` message for one value it does not take (`isPreviewValue`), so such a value is left out
 * here and the build shows it.
 */
export function previewOf(op: EditOp): PreviewChange | null {
  switch (op.op) {
    case 'setText':
      return { id: op.id, kind: 'text', value: op.value };
    case 'setStyle': {
      const value = styleText(op.value).value;
      return isPreviewValue(value)
        ? { id: op.id, kind: 'style', property: op.property, value }
        : null;
    }
    case 'setProp': {
      const { value } = op.value;
      return isPreviewValue(value) ? { id: op.id, kind: 'prop', name: op.name, value } : null;
    }
    case 'addClass':
      return { id: op.id, kind: 'class', className: op.className, on: true };
    case 'removeClass':
      return { id: op.id, kind: 'class', className: op.className, on: false };
    default:
      // Removed styles and removed props need the build, and so does a utility class: its CSS is
      // made from the source at build time. Structure moves in the frame by itself (task C2).
      return null;
  }
}
