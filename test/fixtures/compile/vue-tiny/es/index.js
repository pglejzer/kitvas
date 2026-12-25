import { provideNotices, tinyNotify } from './notify.js';

export * from './components/index.js';
export { tinyNotify, useTinyNotices } from './notify.js';

/** What an application installs: the theme every badge reads, and what a person calls. */
export function createWidgets(options = {}) {
  return {
    install(app) {
      app.provide('tiny-theme', options.theme ?? 'light');
      provideNotices(app);
      app.config.globalProperties.$tinyNotify = tinyNotify;
    },
  };
}
