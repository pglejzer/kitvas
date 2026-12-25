import { afterEach, beforeEach } from 'node:test';
import type { CarryPhase } from '../../../../../client/channel/structure-protocol.ts';
import type { BoardView } from '../../../../../client/studio/board/board.ts';
import {
  type CarryMessage,
  type LabelCarry,
  mountCarry,
} from '../../../../../client/studio/board/carry/carry.ts';
import type { BoardCarry, CarryPart } from '../../../../../client/studio/board/carry/part.ts';
import type { Spare } from '../../../../../client/studio/board/carry/spare.ts';
import type { Point, Size } from '../../../../../client/studio/canvas/zoom.ts';
import type { Home } from '../../../../../client/studio/edit/board/across.ts';
import type { EditorContext } from '../../../../../client/studio/edit/context.ts';
import type { EditorState } from '../../../../../client/studio/edit/store.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type { EditOutcome } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import type {
  Structure,
  StructureEntry,
} from '../../../../../src/studio/api/edit/structure-schemas.ts';

/** An element that keeps its style and its children: the spare's picture, a figure, an image. */
export class Picture {
  className = '';
  alt = '';
  src = '';
  readonly style: Record<string, string> = {};
  readonly children: Picture[] = [];
  parent: Picture | null = null;
  append(child: Picture): void {
    child.parent = this;
    this.children.push(child);
  }
  remove(): void {
    const at = this.parent?.children.indexOf(this) ?? -1;
    if (at >= 0) this.parent?.children.splice(at, 1);
    this.parent = null;
  }
}

const saved = {
  window: globalThis.window,
  document: globalThis.document,
  requestAnimationFrame: globalThis.requestAnimationFrame,
  cancelAnimationFrame: globalThis.cancelAnimationFrame,
};
let frames: (() => void)[] = [];

/** Stubs the page's globals around every test of the file that calls it at its top level. */
export function stubPage(): void {
  beforeEach(() => {
    frames = [];
    Object.assign(globalThis, {
      window: new EventTarget(),
      document: { createElement: () => new Picture(), getElementById: () => null },
      requestAnimationFrame: (run: () => void) => frames.push(run),
      cancelAnimationFrame: () => undefined,
    });
  });
  afterEach(() => {
    Object.assign(globalThis, saved);
  });
}

/** Runs the frames asked for so far. */
export function nextFrame(): void {
  const due = frames;
  frames = [];
  for (const run of due) run();
}

/** Lets every promise that is due settle. */
export const settled = (): Promise<void> => new Promise((done) => setImmediate(done));

type Heard = unknown[];

// The things a carry makes.

export const P = 'sections/Hero:Stack';
export const entry = (id: string): StructureEntry => ({
  id,
  file: 'src/tsx/sections/Hero.tsx',
  line: 4,
  column: 7,
  tag: 'div',
  parent: P,
  hash: 'a'.repeat(16),
  text: null,
  props: [],
  component: 'Text',
  movable: null,
  accepts: true,
  mixed: false,
  interactive: false,
  root: null,
});
export const A = `${P}/Text.2`;
export const B = `${P}/Text.3`;
export const structure: Structure = {
  version: 2,
  folder: '/d/hero/v2',
  etags: {},
  elements: [entry(`${P}/Text`), entry(A), entry(B), entry(`${P}/Text.4`)],
  sections: [],
};
// The owner's nav (FX4): Customers, Plans and Reports are the rows of a `.map` whose `li` holds
// only the link; a plan's card holds its heading beside the list of its features.
export const ROW = 'sections/Nav:nav/ul/li';
export const LINK = `${ROW}/Link`;
const PLAN = `${P}/Card`;
export const HEADING = `${PLAN}/Heading`;
export const rows: Structure = {
  ...structure,
  elements: [
    // `row` as the structure map says it (`rowAt`): the row and its only child leave as an entry.
    { ...entry(ROW), parent: 'sections/Nav:nav/ul', lists: [ROW], item: true, row: true },
    { ...entry(LINK), parent: ROW, lists: [ROW], component: 'Link', row: true },
    { ...entry(PLAN), lists: [PLAN], item: true, row: true },
    { ...entry(HEADING), parent: PLAN, lists: [PLAN], component: 'Heading' },
    { ...entry(`${PLAN}/ul`), parent: PLAN, lists: [PLAN] },
  ],
};

// The page's side.

type Posted = Record<string, unknown>;

/** A card's or a thing's frame on the page at zoom 1, 400 px wide and 800 tall. */
export function card(
  name: string,
  left: number,
  top = 0,
): { frame: Frame; posted: Posted[]; marks: Set<string> } {
  const posted: Posted[] = [];
  const marks = new Set<string>();
  const element = {
    width: '400',
    clientLeft: 0,
    clientTop: 0,
    getBoundingClientRect: () => ({
      left,
      top,
      right: left + 400,
      bottom: top + 800,
      width: 400,
      height: 800,
    }),
    contentWindow: { postMessage: (message: Posted) => posted.push(message) },
    toggleAttribute: (mark: string) => marks.add(mark),
    removeAttribute: (mark: string) => marks.delete(mark),
    blur: () => marks.add('blurred'),
  };
  const frame: Frame = {
    role: 'current',
    channel: name.repeat(20),
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  return { frame, posted, marks };
}

export const kinds = (posted: Posted[]): unknown[] =>
  posted.map((one) => (one.type === 'drag' ? [one.phase, one.x, one.y] : [one.type, one.how]));

/** A message of `from`'s frame, as the page's window hears it. */
export const said = (from: Frame, data: Posted): Event =>
  Object.assign(new Event('message'), {
    origin: 'null',
    source: from.element.contentWindow,
    data: { kitvas: 1, channel: from.channel, ...data },
  });

/**
 * The page: card a (the edit card and the lead) at 0, card b at 600, the frame of the thing Card1
 * below them, whose figure is 100 px wide at (450, 900), with its `home`, and the thing Card2 right
 * of card b, its figure 100 by 50 at (1200, 0). The board's requests answer `outcome`.
 */
export function page(
  state: Partial<EditorState> = {},
  outcome: string | ((ops: EditOp[]) => string) = 'applied',
  home?: Home,
) {
  const a = card('a', 0);
  const b = card('b', 600);
  const t = card('t', 450, 880);
  const u = card('u', 1200);
  const heard: Heard[] = [];
  const lays: [EditOp[], string][] = [];
  // `size`: what the spare answers, `null` while it still loads the build.
  const spare = {
    shown: [] as [number, string[], number | undefined][],
    loads: 0,
    hides: 0,
    size: { width: 120, height: 40 } as Size | null,
  };
  /** Each element the carry asked a frame where it is: the frame's channel, the id, the copy. */
  const located: [string, string, number | undefined][] = [];
  let now = {
    on: true,
    zoom: 1,
    builds: 0,
    structure,
    tree: [],
    ...state,
  } as unknown as EditorState;
  const listeners = new Set<(next: EditorState, previous: EditorState) => void>();
  const store = {
    get: () => now,
    set(patch: Partial<EditorState>) {
      const previous = now;
      now = { ...now, ...patch };
      for (const listener of listeners) listener(now, previous);
    },
    subscribe(listener: (next: EditorState, previous: EditorState) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const edit: Posted[] = [];
  const bridge = {
    frame: a.frame,
    frames: () => [a.frame, b.frame, t.frame, u.frame],
    send: (body: Posted) => edit.push(body),
  };
  const ctx = { slug: 'hero', store, bridge } as unknown as EditorContext;
  const thing = {
    thing: { name: 'Card1', x: 450, y: 900, box: 100, card: 390, ...(home ? { home } : {}) },
    frame: t.frame,
    figure: {
      getBoundingClientRect: () => ({ left: 450, top: 900, right: 550, bottom: 950, width: 100 }),
    },
  };
  const other = {
    thing: { name: 'Card2', x: 1200, y: 0, box: 100, card: 390 },
    frame: u.frame,
    figure: {
      getBoundingClientRect: () => ({ left: 1200, top: 0, right: 1300, bottom: 50, width: 100 }),
    },
  };
  const releases: string[] = [];
  let labels: LabelCarry | null = null;
  const view = {
    things: () => [thing, other],
    byFrame: (one: Frame) => (one === t.frame ? thing : one === u.frame ? other : undefined),
    lead: a.frame,
    placeAt: (at: Point) => at,
    frameOf: (name: string) => (name === 'Card1' ? t.frame : undefined),
    carryLabels(next: LabelCarry) {
      labels = next;
    },
    carry(part: CarryPart): BoardCarry {
      heard.push(['carry', 'name' in part ? part.name : part.box]);
      return {
        move: (dx, dy, _keys, board) => heard.push(['move', dx, dy, board]),
        drop(dx, dy) {
          heard.push(['drop', dx, dy]);
          return { x: 500, y: 300 };
        },
        end: () => heard.push(['end']),
      };
    },
    hold(name: string) {
      heard.push(['hold', name]);
      return () => releases.push(name);
    },
  } as unknown as BoardView;
  const fake: Spare = {
    picture: new Picture() as unknown as HTMLElement,
    load: () => {
      spare.loads += 1;
    },
    show: (width, ids, item) => {
      spare.shown.push([width, [...ids], item]);
      return Promise.resolve(spare.size);
    },
    hide: () => {
      spare.hides += 1;
    },
  };
  const carry = mountCarry({
    ctx,
    view,
    canvas: {
      locate(frame, id, item) {
        located.push([frame.channel, id, item]);
        return Promise.resolve({ x: 10, y: 20, width: 120, height: 40, room: 120 });
      },
    },
    spare: fake,
    editing: {
      lay(ops, label) {
        lays.push([ops, label]);
        const answer = typeof outcome === 'string' ? outcome : outcome(ops);
        return Promise.resolve({ outcome: answer } as unknown as EditOutcome);
      },
    },
  });
  /** A drag of a thing's label pressed at `from`, as the board starts it. */
  const label = (name: string, from: Point) => labels?.(name, from) ?? null;
  return { a, b, t, u, carry, heard, lays, spare, located, edit, releases, store, label, ctx };
}

export const carryOf = (from: Frame, phase: CarryPhase, x: number, y: number): CarryMessage => ({
  kitvas: 1,
  channel: from.channel,
  type: 'carry',
  phase,
  source: { kind: 'move', ids: [A] },
  x,
  y,
  buttons: phase === 'end' ? 0 : 1,
  alt: false,
});

export function pointer(type: string, x: number, y: number, buttons = 1, altKey = false): Event {
  return Object.assign(new Event(type, { cancelable: true }), {
    buttons,
    clientX: x,
    clientY: y,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey,
  });
}
