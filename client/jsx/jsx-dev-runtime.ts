// kitvas's JSX dev runtime. esbuild bundles it into every prototype in place of React's:
// it marks the elements written in the draft with their element id, then hands over to React.
// The ids are read at each call from the map of the draft script the page shows (`__KITVAS_IDS__`):
// one runtime in a draft's vendor part serves every build the page takes in place (ADR 0102), and
// the frame sets the map of each script it takes (ADR 0103). On a catalog page `kit verify` opens
// with the class probe, a component also gets its id as a class.

import { Fragment, jsxDEV as reactJsxDEV } from 'react/jsx-dev-runtime';

type Source = { fileName?: string; lineNumber?: number; columnNumber?: number };
type Props = Record<string, unknown>;
type DevCall = (
  type: unknown,
  props: Props,
  key: unknown,
  isStatic: boolean,
  source?: Source,
  self?: unknown,
) => unknown;

const ATTRIBUTE = 'data-ks';
const react = reactJsxDEV as unknown as DevCall;

type Primitive = string | number | boolean | null;
type Usage = { id: string; component: string; props: Record<string, Primitive> };
type Scope = {
  /** "<file>:<line>:<column>" of a JSX element in the draft, to its id (`idsLine`, src/render). */
  __KITVAS_IDS__?: Record<string, string>;
  __KITVAS_KIT__?: Record<string, unknown>;
  __KITVAS_USAGE__?: Map<string, Usage>;
  /** Set by a catalog page `kit verify` opens with the class probe (`client/frame/page/example.ts`). */
  __KITVAS_CLASS_PROBE__?: boolean;
  /** Element id to the props a preview shows over the draft's (`client/frame/edit/preview.ts`). */
  __KITVAS_PROPS__?: Map<string, Record<string, string>>;
};

/** Props that React or kitvas set, not the draft. */
const NOT_PROPS = new Set(['key', 'ref', ATTRIBUTE]);
/** Enough for any screen; a loop that runs away does not fill the page's memory. */
const USAGE_LIMIT = 5000;
const scope = globalThis as Scope;
let kitNames: Map<unknown, string> | undefined;

/** The export name of a kit component, once the entry has put the kit on `globalThis`. */
function kitName(type: unknown): string | undefined {
  if (!kitNames) {
    const kit = scope.__KITVAS_KIT__;
    if (!kit) return undefined;
    const exports = Object.entries(kit);
    kitNames = new Map();
    // A part of an export (`Menu.Item`) is named after it; a value that is an export keeps its name.
    for (const [name, value] of exports) {
      if (typeof value !== 'function' && (typeof value !== 'object' || value === null)) continue;
      // Data properties only: a design system may define an accessor (a warning) on a component.
      for (const [part, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
        if (!descriptor.enumerable || !('value' in descriptor)) continue;
        const inner: unknown = descriptor.value;
        const isComponent =
          typeof inner === 'function' || (typeof inner === 'object' && inner !== null);
        if (/^[A-Z]/.test(part) && isComponent) kitNames.set(inner, `${name}.${part}`);
      }
    }
    for (const [name, value] of exports) kitNames.set(value, name);
  }
  return kitNames.get(type);
}

/** Notes which kit component the draft rendered where, with which props, for the ds check. */
function recordUsage(id: string, type: unknown, props: Props): void {
  const component = kitName(type);
  if (component === undefined) return;
  const seen: Record<string, Primitive> = {};
  for (const [name, value] of Object.entries(props)) {
    if (NOT_PROPS.has(name) || value === undefined) continue;
    const plain =
      typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
    seen[name] = plain ? value : null;
  }
  scope.__KITVAS_USAGE__ ??= new Map();
  const store = scope.__KITVAS_USAGE__;
  const key = `${id} ${JSON.stringify(seen)}`;
  if (store.size < USAGE_LIMIT && !store.has(key)) store.set(key, { id, component, props: seen });
}

/**
 * With the class probe on, a component (not a host element) also gets a class named by its id,
 * beside the class the code gave it, so `kit verify` sees whether it reaches the page.
 */
function probeClass(type: unknown, given: unknown, id: string): Props {
  if (scope.__KITVAS_CLASS_PROBE__ !== true || typeof type === 'string') return {};
  // A class that is no string (a function of the component's state) stays the component's to read.
  if (given !== undefined && typeof given !== 'string') return {};
  return { className: given ? `${given} ${id}` : id };
}

export { Fragment };

/**
 * A host element keeps the id as an attribute. A component gets it as a prop; one that forwards
 * its rest props puts it on its root node, where the id given by the draft wins over nothing.
 * A previewed prop goes over the draft's own, below the id, so it never changes the id.
 */
export const jsxDEV: DevCall = (type, props, key, isStatic, source, self) => {
  let marked = props;
  if (source?.fileName && type !== Fragment && props[ATTRIBUTE] === undefined) {
    const file = source.fileName.split('\\').join('/');
    const id = scope.__KITVAS_IDS__?.[`${file}:${source.lineNumber}:${source.columnNumber}`];
    if (id !== undefined) {
      marked = {
        ...props,
        ...scope.__KITVAS_PROPS__?.get(id),
        [ATTRIBUTE]: id,
        ...probeClass(type, props.className, id),
      };
      recordUsage(id, type, props);
    }
  }
  return react(type, marked, key, isStatic, source, self);
};
