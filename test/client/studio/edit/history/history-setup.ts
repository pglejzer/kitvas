import type { EditStudioBody } from '../../../../../client/channel/edit-protocol.ts';
import type { Answer } from '../../../../../client/studio/edit/api.ts';
import type { Bridge } from '../../../../../client/studio/edit/bridge.ts';
import {
  createHistory,
  type HistoryIo,
} from '../../../../../client/studio/edit/history/history.ts';
import { createStore, type Gesture } from '../../../../../client/studio/edit/store.ts';
import type { EditOp, SimpleOp } from '../../../../../src/edit/index.ts';
import type { EditOutcome, EditRequest } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import type { SetLinkRequest } from '../../../../../src/studio/api/flows/flow-schemas.ts';

export const id = 'sections/Pricing:section/Stack/Card.2';
export const CARD = 'sections/Pricing:section/Stack/Card';
export const TSX = 'src/tsx/sections/Pricing.tsx';
export const SCSS = 'src/scss/sections/pricing.scss';

type SetStyle = Extract<EditOp, { op: 'setStyle' }>;
type Applied = Extract<EditOutcome, { outcome: 'applied' }>;

export const gap = (value: string, before: string | null, newRule = false): SetStyle => ({
  op: 'setStyle',
  id,
  className: 'card',
  property: 'gap',
  value: { raw: value },
  before: before === null ? null : { raw: before },
  newRule,
});
export const gesture = (op: EditOp, label = 'Set gap'): Gesture => ({ ops: [op], label });
export const variant = (element: string): SimpleOp => ({
  op: 'setProp',
  id: element,
  name: 'variant',
  value: { kind: 'string', value: 'outline' },
  before: { kind: 'string', value: 'solid' },
  after: null,
});
/** A server-made inverse: what undo of a structural step sends. */
export const hunk = (find: string, replace: string): EditOp => ({
  op: 'patch',
  file: TSX,
  hunks: [{ find, replace }],
});
export const move: EditOp = { op: 'moveElement', id, anchor: CARD, place: 'before' };
/** What moving the second card before the first does to the two ids. */
export const swap = { [CARD]: id, [id]: CARD };

export const applied = (
  started = false,
  extra: Partial<Omit<Applied, 'outcome'>> = {},
): Answer<EditOutcome> => ({
  ok: true,
  status: 200,
  body: {
    outcome: 'applied',
    version: 2,
    started,
    etags: { [SCSS]: '"new"' },
    merged: false,
    inverse: [],
    renames: {},
    created: [],
    dropped: [],
    ...extra,
  },
});
export const conflictAnswer = (reason: 'changed' | 'gone' = 'changed'): Answer<EditOutcome> => ({
  ok: true,
  status: 200,
  body: {
    outcome: 'conflict',
    version: 2,
    index: 0,
    reason,
    file: TSX,
    text: 'x',
    etag: '"theirs"',
  },
});

export function setup(answers: Answer<EditOutcome>[], state?: HistoryIo['state']) {
  const store = createStore('demo');
  store.set({
    edit: {
      slug: 'demo',
      version: 1,
      session: null,
      format: 'scss',
      etags: {},
      things: [],
      tokens: [],
    },
    etags: { [SCSS]: '"old"', [TSX]: '"old-tsx"' },
  });
  const requests: EditRequest[] = [];
  /** What the links route was sent. */
  const links: SetLinkRequest[] = [];
  /** What the studio was told of each message: its id, and keep. */
  const decisions: [string, boolean][] = [];
  const sent: EditStudioBody[] = [];
  let clock = 1_000;
  const io: HistoryIo = {
    post: async (_slug, request) => {
      requests.push(request);
      const next = answers.shift();
      return next ?? { ok: false, status: 0, code: null };
    },
    now: () => clock,
    link: async (_slug, body) => {
      links.push(body);
      return { ok: true, status: 200, body: { before: null, links: [] } };
    },
    decide: async (message, keep) => {
      decisions.push([message, keep]);
      return 'done';
    },
    ...(state ? { state } : {}),
  };
  const stub = {} as unknown as HTMLElement;
  const flashed: string[][] = [];
  const bridge = {
    send: (body: EditStudioBody) => sent.push(body),
    flash: (ids: readonly string[]) => flashed.push([...ids]),
  } as unknown as Bridge;
  const history = createHistory({ slug: 'demo', main: stub, panel: stub, store, bridge }, io);
  const tick = (ms: number) => (clock += ms);
  return { store, history, requests, links, decisions, sent, flashed, tick };
}
