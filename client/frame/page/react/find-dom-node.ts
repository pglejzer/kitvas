// Gives `findDOMNode` back to react-dom for the pages (catalog and draft entries import this file
// before the kit): a later React drops it, and a package that still calls it would throw. When
// react-dom has none, `findDOMNode(x)` is `null` for nothing, the element itself for an element, and
// else the first host node (an element or a text) under the instance's fiber, read from
// `_reactInternals`. The page reaches react-dom through the default import, which esbuild binds to
// its CommonJS exports object, so a function put on it is the one the kit calls. A field React does
// not have (another version) gives `null`, never a throw. It reads React's internals: a later React
// may change them, and the function then answers `null`.

import ReactDom from 'react-dom';

const HOST_ELEMENT = 5;
const HOST_TEXT = 6;

/** A field of an object; undefined for anything else. */
function at(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[name]
    : undefined;
}

/** The first host node of a fiber and its later siblings, each one's children first. */
function firstHost(fiber: unknown): unknown {
  for (let one = fiber; one !== undefined && one !== null; one = at(one, 'sibling')) {
    const tag = at(one, 'tag');
    if (tag === HOST_ELEMENT || tag === HOST_TEXT) return at(one, 'stateNode');
    const inner = firstHost(at(one, 'child'));
    if (inner !== undefined && inner !== null) return inner;
  }
  return null;
}

function findDomNode(instance: unknown): unknown {
  if (instance === undefined || instance === null) return null;
  if (instance instanceof Element) return instance;
  return firstHost(at(at(instance, '_reactInternals'), 'child'));
}

const exported = ReactDom as unknown as Record<string, unknown>;
if (typeof exported.findDOMNode !== 'function') exported.findDOMNode = findDomNode;
