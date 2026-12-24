// The one application of the page: Vue's own, which draws nothing itself.

import type { App, AppContext, ComponentPublicInstance } from 'vue';
import { createApp } from 'vue';

export const app: App = Object.assign(createApp({}), {
  mount: () => ({}) as ComponentPublicInstance,
  unmount: () => {},
});

// In development Vue throws on what a component threw, so the page would lose all that is drawn.
app.config.errorHandler = (error) => console.error(error);

export const appContext: AppContext = app._context;
