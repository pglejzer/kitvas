// What esbuild imports from the bare JSX source when a `key` follows a spread
// (`<li {...rest} key={id}>`): it falls back to React's `createElement`. Such an element goes
// through no `jsxDEV` call, so it carries no element id.

export { createElement } from 'react';
