// The first module of a draft's vendor part (ADR 0103). React Refresh hooks into React's devtools
// hook before react-dom starts, which reads that hook once, when it loads; the vendor part then
// hands these three functions on as `__KITVAS_VENDOR__.refresh`. The draft part's modules register
// their components with `register` and `setSignature` (`src/render/domain/refresh.ts`), and the
// frame draws a refresh with `performReactRefresh` (`refresh.ts`).

import {
  injectIntoGlobalHook,
  performReactRefresh,
  register,
  setSignature,
} from 'react-refresh/runtime';

injectIntoGlobalHook(globalThis);

export { performReactRefresh, register, setSignature };
