// The one application of the page: Vue's own, which draws nothing itself.

import type { App, AppContext, ComponentPublicInstance } from 'vue';
import { createApp } from 'vue';

export const app: App = Object.assign(createApp({}), {
  mount: () => ({}) as ComponentPublicInstance,
  unmount: () => {},
});

export const appContext: AppContext = app._context;
